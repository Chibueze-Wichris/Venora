"""Admin Ops: the verification gate and the commission ledger."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from ..auth import Principal
from ..errors import ApiError, forbidden
from ..repo import admin as admin_repo
from ..schemas import AdminOut, VerifyOut
from .session import current_principal


router = APIRouter(prefix="/admin", tags=["admin"])


async def require_admin(principal: Principal = Depends(current_principal)) -> Principal:
    if principal.role_hint != "admin":
        raise forbidden("Admin access only.")
    return principal


@router.get("", response_model=AdminOut)
async def overview(_: Principal = Depends(require_admin)) -> dict:
    data = await admin_repo.overview()
    data.pop("_revenue", None)
    return data


@router.post("/venues/{venue_id}/verify", response_model=VerifyOut)
async def verify(venue_id: str, _: Principal = Depends(require_admin)) -> dict:
    try:
        return await admin_repo.set_verification(venue_id, verify=True)
    except LookupError:
        raise ApiError(404, "not_found", "Venue not found.") from None
    except ValueError as exc:
        missing = str(exc).split(":", 1)[1] if ":" in str(exc) else ""
        raise ApiError(
            409,
            "checklist_incomplete",
            "Verification needs all five checks: " + missing.replace(",", ", ").replace("_", " "),
        ) from None


@router.post("/venues/{venue_id}/unverify", response_model=VerifyOut)
async def unverify(venue_id: str, _: Principal = Depends(require_admin)) -> dict:
    try:
        return await admin_repo.set_verification(venue_id, verify=False)
    except LookupError:
        raise ApiError(404, "not_found", "Venue not found.") from None


@router.post("/venues/{venue_id}/checks/{check_key}")
async def tick_check(venue_id: str, check_key: str, passed: bool = True, _: Principal = Depends(require_admin)) -> dict:
    try:
        return await admin_repo.tick_check(venue_id, check_key, passed)
    except ValueError:
        raise ApiError(422, "unknown_check", "That checklist item does not exist.") from None
