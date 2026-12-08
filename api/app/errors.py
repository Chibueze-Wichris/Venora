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
