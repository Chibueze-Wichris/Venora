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

from .config import load_settings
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

        db_error = None
        try:
            await fetchval("select 1")
            database = "ok"
        except Exception as exc:  # noqa: BLE001 - health must report, not raise
            database = f"unavailable: {type(exc).__name__}"
            # The exception text is what distinguishes a wrong password from a
            # blocked port from a bad host. Without it a 503 in a browser is
            # indistinguishable guesswork. asyncpg messages never echo the
            # password, but the string is still trimmed as a precaution.
            db_error = str(exc).strip()[:300]
        # Deployed-but-dev-auth is the one state that silently disables
        # authentication, so it is reported as a failure here rather than being
        # hidden behind "status: ok".
        deployed = bool(os.getenv("VERCEL") or os.getenv("AWS_LAMBDA_FUNCTION_NAME"))
        suspicious_dev = deployed and settings.is_dev_auth
        return {
            "status": "ok" if database == "ok" and not suspicious_dev else "degraded",
            "database": database,
            "database_error": db_error,
            # Which variable the URL came from, and the host it points at — both
            # decide whether the function is even looking at the right database.
            "database_url_source": settings.database_url_source,
            "database_host": settings.database_host,
            "auth_mode": "dev" if settings.is_dev_auth else "jwt",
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
