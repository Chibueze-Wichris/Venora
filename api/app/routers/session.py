"""Who am I, and finish onboarding."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from ..auth import Principal, principal_from_request
from ..config import load_settings
from ..repo import requests as request_repo
from ..schemas import OnboardingIn, SessionOut


router = APIRouter(tags=["session"])


async def current_principal(principal: Principal = Depends(principal_from_request)) -> Principal:
    return principal


@router.get("/session", response_model=SessionOut)
async def get_session(principal: Principal = Depends(current_principal)) -> dict:
    profile = await request_repo.ensure_profile(
        principal.email,
        principal.full_name,
        role=principal.role_hint,
        auth_user_id=principal.subject,
    )
    venue_ids = await request_repo.venues_for_member(principal.email)
    role = principal.role_hint
    if venue_ids and role == "buyer":
        role = "venue_manager"
    return {
        "user_id": profile["profile_id"],
        "email": profile["email"],
        "full_name": profile["full_name"],
        "role": role,
        "business_id": profile["business_id"],
        "business_name": profile["business_name"],
        "venue_ids": venue_ids,
        "auth_mode": "dev" if load_settings().is_dev_auth else "jwt",
    }


@router.post("/onboarding", response_model=SessionOut)
async def onboarding(
    payload: OnboardingIn, principal: Principal = Depends(current_principal)
) -> dict:
    await request_repo.save_onboarding(
        email=principal.email,
        company_name=payload.company_name,
        industry=payload.industry,
        team_size=payload.team_size,
        booking_frequency=payload.booking_frequency,
        interests=payload.interests,
    )
    return await get_session(principal)
