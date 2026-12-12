"""Venora API entrypoint.

One application, one contract, one origin. In production everything arrives
through the Next.js deployment, which owns ``/api/*`` (a Vercel Services rewrite
routes that prefix to this app), so the browser has a single origin and there is
no CORS surface.

The same application is built twice — bare paths and an ``/api``-prefixed copy —
because a platform rewrite forwards the public path rather than stripping it.
See ``api/api/index.py``.
"""

from __future__ import annotations

import os
from contextlib import asynccontextmanager

import asyncpg
from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware

from .config import jwt_secret_signs_anon_key, load_settings
from .db import close_pool
from .errors import database_error_handler, http_error_handler, validation_error_handler
from .routers import admin, bookings, briefs, console, dashboard, quotes, session, venues
from .schemas import ErrorResponse


DESCRIPTION = """
The Venora API. Leicester corporate event venue marketplace.

Money is integer pence, always. Totals are derived from line items and never
stored, so a quote cannot drift from its own arithmetic. Dates are ISO; the
client formats them. Errors are `{ "error": { "code", "message" } }`.
"""

ROUTERS = (
    session.router,
    venues.router,
    briefs.router,
    quotes.router,
    bookings.router,
    dashboard.router,
    console.router,
    admin.router,
)


def _refuse_dev_auth_in_production() -> None:
    settings = load_settings()
    deployed = bool(os.getenv("VERCEL") or os.getenv("AWS_LAMBDA_FUNCTION_NAME"))
    if deployed and settings.is_dev_auth:
        raise RuntimeError(
            "Refusing to start: VENORA_AUTH_MODE=dev on a deployed instance would let any "
            "caller choose their own identity. Set VENORA_AUTH_MODE=jwt."
        )
    if not settings.is_dev_auth and not settings.supabase_url:
        raise RuntimeError(
            "Refusing to start: JWT auth mode needs SUPABASE_URL to fetch the signing keys. "
            "Without it every request would 401 with a confusing 'session key not recognised'."
        )


@asynccontextmanager
async def lifespan(_: FastAPI):
    _refuse_dev_auth_in_production()
    yield
    await close_pool()


def build_app(prefix: str = "") -> FastAPI:
    """Build the API mounted at ``prefix``.

    Empty for local development and the tests; ``/api`` for the Vercel entry
    point, which receives the public path unchanged. Health and the root
    document are registered before the routers so their OpenAPI operation ids
    do not depend on mount order.
    """
    entry: dict = {"docs_url": f"{prefix}/docs", "openapi_url": f"{prefix}/openapi.json"}
    application = FastAPI(
        title="Venora API",
        version="0.1.0",
        description=DESCRIPTION,
        lifespan=lifespan,
        **entry,
    )

    application.add_exception_handler(HTTPException, http_error_handler)
    application.add_exception_handler(RequestValidationError, validation_error_handler)
    application.add_exception_handler(asyncpg.PostgresError, database_error_handler)
    application.add_exception_handler(OSError, database_error_handler)
    application.router.responses = {400: {"model": ErrorResponse}, 422: {"model": ErrorResponse}}

    settings = load_settings()
    if settings.cors_origins:
        # Only needed for local dev where Next may be opened from a preview host.
        # In production the browser calls the same origin, so this list stays empty.
        application.add_middleware(
            CORSMiddleware,
            allow_origins=list(settings.cors_origins),
            allow_credentials=True,
            allow_methods=["*"],
            allow_headers=["*"],
        )

    @application.get(
        f"{prefix}/health",
        tags=["meta"],
        operation_id=f"health{'_api' if prefix else ''}",
        responses={500: {"model": ErrorResponse}},
    )
    async def health() -> dict:
        from .db import fetchval

        # Read the environment now, not at import. The app is built once per
        # process, and these fields exist precisely to report what the running
        # function can see; a snapshot taken before the process started would
        # answer a different question than the one being asked.
        current = load_settings()
        db_error = None
        try:
            await fetchval("select 1")
            database = "ok"
        except Exception as exc:  # noqa: BLE001 - health must report, not raise
            # asyncpg wraps a refused/timed-out connection in InterfaceError
            # ("cannot connect to host") rather than letting the bare OSError
            # escape, so the type name alone reads as a driver bug. Report the
            # chain instead: it is the difference between "nothing is listening
            # on this port" and "the password was rejected".
            chain = [type(exc).__name__]
            cause = exc.__cause__ or exc.__context__
            while cause is not None and len(chain) < 3:
                chain.append(type(cause).__name__)
                cause = cause.__cause__ or cause.__context__
            database = "unavailable: " + " < ".join(chain)
            # The exception text is what distinguishes a wrong password from a
            # blocked port from a bad host. Without it a 503 in a browser is
            # indistinguishable guesswork. asyncpg messages never echo the
            # password, but the string is still trimmed as a precaution.
            db_error = str(exc).strip()[:300]
        # When the server rejected the credentials, say which fact about them is
        # most often the reason. Deliberately generic: it must not reveal
        # anything beyond the shape already reported above.
        # Strip whitespace before deciding: a value pasted from a dashboard copy
        # box routinely carries a trailing newline, and the hint should name
        # that as the cause rather than list it as one possibility among four.
        from .config import has_paste_damage

        password_rejected = bool(db_error and "password authentication failed" in db_error)
        damaged = has_paste_damage(os.getenv("SUPABASE_DB_URL") or "")
        placeholder_kept = any(
            (os.getenv(name) or "").find("[YOUR-PASSWORD]") >= 0
            for name in ("SUPABASE_DB_URL", "SUPABASE_DATABASE_URL", "DATABASE_URL")
        )
        # Checked before the password hypotheses: a bad scheme or an @ that got
        # encoded is a structural fault, and no password is even compared.
        secret_matches = jwt_secret_signs_anon_key(
            current.supabase_jwt_secret, os.getenv("NEXT_PUBLIC_SUPABASE_ANON_KEY")
        )
        if current.database_url_malformed:
            credential_hint = (
                "The connection string is only partly percent-encoded: the @ that separates "
                "the password from the host was encoded too, so the driver reads the host as "
                "part of the user name. Re-copy the string from Supabase; encode only "
                "characters inside the password, never the @ or the ://."
            )
        elif db_error and "scheme is expected" in db_error:
            credential_hint = (
                "The whole connection string was percent-encoded, so it has no postgresql:// "
                "scheme left in it. Paste it exactly as Supabase shows it and encode only "
                "characters inside the password."
            )
        elif damaged:
            credential_hint = (
                "The connection string contains whitespace or a newline, usually a trailing "
                "line break picked up when copying it. Re-save the value without it."
            )
        elif placeholder_kept:
            credential_hint = (
                "The connection string still contains the literal [YOUR-PASSWORD] placeholder. "
                "Replace it with the database password; Supabase never fills it in."
            )
        elif password_rejected:
            credential_hint = (
                "The server reached Postgres and rejected the password. Check, in order: the "
                "password was copied from Database Settings and not retyped; any of "
                "@ : / ? # & in it were percent-encoded; and the value matches the password "
                "most recently set, since a reset invalidates the old one everywhere."
            )
        elif secret_matches is False:
            credential_hint = (
                "SUPABASE_JWT_SECRET does not verify the project's anon key, so it is not "
                "this project's JWT secret. Sign-in will appear to succeed and every "
                "signed-in request will be rejected as an expired session. Copy it from "
                "Project Settings -> JWT Keys, and do not press Rotate or Migrate."
            )
        else:
            credential_hint = None
        # Deployed-but-dev-auth is the one state that silently disables
        # authentication, so it is reported as a failure here rather than being
        # hidden behind "status: ok".
        deployed = bool(os.getenv("VERCEL") or os.getenv("AWS_LAMBDA_FUNCTION_NAME"))
        suspicious_dev = deployed and current.is_dev_auth
        return {
            "status": "ok" if database == "ok" and not suspicious_dev else "degraded",
            "database": database,
            "database_error": db_error,
            # Which variable the URL came from, and the host it points at — both
            # decide whether the function is even looking at the right database.
            "database_url_source": current.database_url_source,
            "database_host": current.database_host,
            # The shape of the credentials, never the credentials. "password
            # authentication failed" is the same message for a wrong password,
            # a masked paste, a truncated value and an unencoded special
            # character; these three fields narrow it without printing a secret.
            "database_user": current.database_user,
            "database_password_length": current.database_password_length,
            "database_password_encoded": current.database_password_encoded,
            "database_password_decoded": current.database_password_decoded,
            "database_url_malformed": current.database_url_malformed,
            # A `sensitive` variable whose value was left blank arrives as "".
            # It is present in the dashboard, so it looks configured while
            # giving the API nothing — the same trap DEPLOYING.md documents for
            # the anon key. Report whether a usable secret is actually loaded,
            # never the secret itself.
            "jwt_secret_configured": bool(current.supabase_jwt_secret),
            # Configured is not the same as correct, and a wrong secret fails
            # silently: Supabase signs the user in, then every verified request
            # is rejected as an expired session. The anon key is a public JWT
            # signed with this same secret, so it can be used to check.
            "jwt_secret_matches_anon_key": jwt_secret_signs_anon_key(
                current.supabase_jwt_secret,
                os.getenv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
            ),
            # Which project this function actually belongs to. A second project
            # ("venora-api") exists on the same team with its own variables;
            # secrets added there are invisible here and nothing else says so.
            "project": os.getenv("VERCEL_PROJECT_NAME"),
            "auth_mode": "dev" if current.is_dev_auth else "jwt",
            "credential_hint": credential_hint,
            "deployed": deployed,
            "detail": (
                "VENORA_AUTH_MODE is dev on a deployed instance; every caller can "
                "choose their own identity."
                if suspicious_dev
                else None
            ),
        }

    @application.get(prefix or "/", include_in_schema=False)
    async def root() -> dict:
        return {"name": "Venora API", "docs": f"{prefix}/docs", "health": f"{prefix}/health"}

    # Every error the API can emit is documented, so the client's error branch
    # is typed rather than a guess at a shape.
    for router in ROUTERS:
        application.include_router(router, prefix=prefix)
    return application


app = build_app()
