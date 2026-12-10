"""Buyer dashboard: one call, everything the first screen needs."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from ..auth import Principal
from ..repo import requests as request_repo
from ..schemas import DashboardOut
from .session import current_principal


router = APIRouter(tags=["dashboard"])


@router.get("/dashboard", response_model=DashboardOut)
async def dashboard(principal: Principal = Depends(current_principal)) -> dict:
    profile = await request_repo.ensure_profile(principal.email, principal.full_name)
    if not profile["business_id"]:
        return {
            "business_name": "",
            "buyer_name": profile["full_name"],
            "open_briefs": 0,
            "quotes_ready": 0,
            "confirmed_bookings": 0,
            "committed_pence": 0,
            "next_booking": None,
            "pipeline": {"draft": 0, "sent": 0, "quotes_in": 0, "booked": 0},
            "activity": [],
        }
    data = await request_repo.dashboard(profile["business_id"])
    return {"business_name": profile["business_name"] or "", "buyer_name": profile["full_name"], **data}
