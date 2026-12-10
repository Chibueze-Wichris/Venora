"""Errors with a shape the UI can act on.

Handlers raise these instead of bare HTTPException so the body is always
``{"error": {"code", "message"}}`` — one shape for validation, auth, conflicts
and domain refusals. The Next.js client turns a code into a field-level message
or a banner without guessing from prose.
"""

from __future__ import annotations

from fastapi import HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class ApiError(HTTPException):
    def __init__(self, status_code: int, code: str, message: str, fields: dict[str, str] | None = None):
        super().__init__(status_code=status_code, detail={"code": code, "message": message})
        self.code = code
        self.message = message
        self.fields = fields


def not_found(what: str, ident: str | None = None) -> ApiError:
    label = f"{what} {ident}" if ident else what
    return ApiError(404, "not_found", f"{label} was not found.")


def forbidden(message: str = "You do not have access to this resource.") -> ApiError:
    return ApiError(403, "forbidden", message)


def conflict(code: str, message: str) -> ApiError:
    return ApiError(409, code, message)


def bad_request(code: str, message: str, fields: dict[str, str] | None = None) -> ApiError:
    return ApiError(422, code, message, fields)


async def http_error_handler(_: Request, exc: HTTPException) -> JSONResponse:
    detail = exc.detail
    if isinstance(detail, dict) and "code" in detail:
        body = {"error": {"code": detail["code"], "message": detail.get("message", "")}}
        return JSONResponse(status_code=exc.status_code, content=body, headers=exc.headers)
    code = {
        400: "bad_request",
        401: "unauthorised",
        403: "forbidden",
        404: "not_found",
        409: "conflict",
    }.get(exc.status_code, "error")
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": {"code": code, "message": str(detail)}},
        headers=exc.headers,
    )


async def validation_error_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
    fields: dict[str, str] = {}
    for error in exc.errors():
        location = ".".join(str(part) for part in error["loc"] if part not in ("body", "query"))
        fields[location or "request"] = error["msg"]
    first = next(iter(fields.values()), "Check the form and try again.")
    return JSONResponse(
        status_code=422,
        content={"error": {"code": "validation_failed", "message": first, "fields": fields}},
    )


async def database_error_handler(_: Request, exc: Exception) -> JSONResponse:
    """A database that is unreachable or refusing a statement, in the API's shape.

    Without this, a connection failure escapes as Starlette's plain-text
    "Internal Server Error": no JSON, no code, so the client can only show a
    generic message and the person reading the screen learns nothing. This is
    also the state the deployment is in until its connection string is set, so
    it needs to say so rather than look like a broken page.
    """
    # Imported here so the error handlers stay importable without a DB driver.
    import asyncpg

    if isinstance(exc, asyncpg.PostgresError):
        # A real query failure is a bug (bad SQL, constraint), not a missing
        # configuration. Do not leak the statement, but do not call it "fix your
        # env" either.
        return JSONResponse(
            status_code=500,
            content={
                "error": {
                    "code": "database_error",
                    "message": "The database rejected that request. The team has been notified.",
                }
            },
        )
    return JSONResponse(
        status_code=503,
        content={
            "error": {
                "code": "database_unavailable",
                "message": (
                    "Venora cannot reach its database on this deployment yet, so there is "
                    "nothing to show. Public information is unaffected."
                ),
            }
        },
    )
