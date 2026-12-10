"""Venora API entrypoint.

One application, one contract, one origin. The Next.js app rewrites ``/api/*``
here, so the browser only ever talks to the web deployment; there is no CORS
surface in production and no second cookie domain.
"""

from __future__ import annotations

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware

from .config import load_settings
from .db import close_pool
from .errors import http_error_handler, validation_error_handler
from .routers import admin, bookings, briefs, console, dashboard, quotes, session, venues
from .schemas import ErrorResponse


DESCRIPTION = """
The Venora API. Leicester corporate event venue marketplace.

Money is integer pence, always. Totals are derived from line items and never
stored, so a quote cannot drift from its own arithmetic. Dates are ISO; the
client formats them. Errors are `{ "error": { "code", "message" } }`.
"""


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


app = FastAPI(
    title="Venora API",
    version="0.1.0",
    description=DESCRIPTION,
    lifespan=lifespan,
    docs_url="/docs",
    openapi_url="/openapi.json",
)

app.add_exception_handler(HTTPException, http_error_handler)
app.add_exception_handler(RequestValidationError, validation_error_handler)
app.router.responses = {400: {"model": ErrorResponse}, 422: {"model": ErrorResponse}}

_settings = load_settings()
if _settings.cors_origins:
    # Only needed for local dev where Next may be opened from a preview host.
    # In production the browser calls the same origin, so this list stays empty.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(_settings.cors_origins),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

# Every error the API can emit is documented, so the client's error branch is
# typed rather than a guess at a shape.
for router in (
    session.router,
    venues.router,
    briefs.router,
    quotes.router,
    bookings.router,
    dashboard.router,
    console.router,
    admin.router,
):
    app.include_router(router)


@app.get("/health", tags=["meta"], responses={500: {"model": ErrorResponse}})
async def health() -> dict:
    from .db import fetchval

    try:
        await fetchval("select 1")
        database = "ok"
    except Exception as exc:  # noqa: BLE001 - health must report, not raise
        database = f"unavailable: {type(exc).__name__}"
    return {
        "status": "ok" if database == "ok" else "degraded",
        "database": database,
        "auth_mode": "dev" if _settings.is_dev_auth else "jwt",
    }


@app.get("/", include_in_schema=False)
async def root() -> dict:
    return {"name": "Venora API", "docs": "/docs", "health": "/health"}
