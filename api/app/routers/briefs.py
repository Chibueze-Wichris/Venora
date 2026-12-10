"""Briefs: parse, match, send. The buyer's core loop."""

from __future__ import annotations

import re

from fastapi import APIRouter, Depends

from ..auth import Principal
from ..domain.brief_parser import parse_brief
from ..domain.dates import parse_relative_date
from ..domain.matching import BriefCriteria, match_venues
from ..errors import ApiError, bad_request, not_found
from ..repo import requests as request_repo
from ..repo import venues as venue_repo
from ..schemas import (
    BriefCreateIn,
    BriefDraftIn,
    BriefDraftOut,
    BriefListOut,
    MatchIn,
    MatchListOut,
)
from .session import current_principal


router = APIRouter(tags=["briefs"])


def _as_time(value: str | None):
    """'09:30' -> time(9, 30). None stays None."""
    if not value:
        return None
    from datetime import time

    hours, _, minutes = value.partition(":")
    return time(int(hours), int(minutes or 0))

# The nine fields the design's completeness badge counts.
REQUIRED_FIELDS = (
    "event_type",
    "headcount",
    "event_date",
    "layout",
    "start_time",
    "end_time",
    "catering",
    "budget_pence",
    "accessibility_required",
)

_LABELS = {
    "event_type": "Event type",
    "headcount": "Headcount",
    "event_date": "Event date",
    "layout": "Room layout",
    "start_time": "Start time",
    "end_time": "End time",
    "catering": "Catering",
    "budget_pence": "Budget",
    "accessibility_required": "Accessibility needs",
}


def _completeness(fields: dict) -> tuple[int, list[str]]:
    missing = []
    for key in REQUIRED_FIELDS:
        value = fields.get(key)
        # False is a real answer for accessibility ("none required"), not blank.
        if key == "accessibility_required":
            if value is None:
                missing.append(key)
            continue
        if value in (None, "", [], 0) and not (key == "breakout_rooms" and value == 0):
            missing.append(key)
    return round(100 * (len(REQUIRED_FIELDS) - len(missing)) / len(REQUIRED_FIELDS)), missing


@router.post("/briefs/parse", response_model=BriefDraftOut)
async def parse(payload: BriefDraftIn) -> dict:
    parsed = parse_brief(payload.text)
    fields = parsed.as_dict()
    from datetime import date

    fields["event_date"] = parse_relative_date(payload.text, date.today())
    # A date we read from prose is still a date the buyer wrote; nothing is invented.
    completeness, missing = _completeness(fields)
    return {
        "fields": fields,
        "completeness": completeness,
        "missing": [_LABELS[key] for key in missing],
        "total_fields": len(REQUIRED_FIELDS),
    }


@router.post("/briefs/match", response_model=MatchListOut)
async def match(payload: MatchIn) -> dict:
    criteria = BriefCriteria(
        headcount=payload.headcount,
        layout=payload.layout,
        budget_pence=payload.budget_pence,
        accessibility_required=bool(payload.accessibility_required),
        breakout_rooms=payload.breakout_rooms,
        catering_required=bool(re.search(r"lunch|dinner|catering|refreshment", payload.catering or "", re.I)),
        av_required=bool(payload.av),
    )
    venues = await venue_repo.candidates()
    relaxed = False
    matches = match_venues(venues, criteria)
    if not matches:
        # One honest relaxation: drop the room-shape constraint and say so.
        relaxed = True
        criteria = BriefCriteria(
            headcount=payload.headcount,
            layout="theatre" if payload.layout != "theatre" else "classroom",
            budget_pence=None,
            accessibility_required=False,
            breakout_rooms=0,
            catering_required=False,
            av_required=False,
        )
        matches = match_venues(venues, criteria)

    payload_out = []
    for item in matches:
        space = item.best_space.space
        rate = space.min_spend_pence or space.day_rate_pence
        payload_out.append(
            {
                "venue_id": item.venue.id,
                "name": item.venue.name,
                "kind": item.venue.kind,
                "area": item.venue.area,
                "verified": item.venue.verified,
                "score": item.score,
                "why": item.why,
                "best_space_id": item.best_space.space.id,
                "best_space_name": item.best_space.space.name,
                "capacity": item.best_space.capacity,
                "from_pence": rate,
                "warnings": list(item.best_space.warnings),
            }
        )
    return {"matches": payload_out, "relaxed": relaxed}


@router.post("/briefs", status_code=201)
async def create_brief(payload: BriefCreateIn, principal: Principal = Depends(current_principal)) -> dict:
    profile = await request_repo.ensure_profile(principal.email, principal.full_name)
    if not profile["business_id"]:
        raise ApiError(
            409,
            "onboarding_required",
            "Add your company details before sending a brief.",
        )
    fields = payload.fields.model_dump()
    # Postgres wants real date/time objects, not ISO strings. The wire keeps
    # strings (they travel well); the boundary converts once, here.
    fields["event_date"] = payload.fields.event_date
    fields["start_time"] = _as_time(payload.fields.start_time)
    fields["end_time"] = _as_time(payload.fields.end_time)

    unknown = set(payload.venue_ids) - {v["id"] for v in await venue_repo.list_venues()}
    if unknown:
        raise bad_request("unknown_venue", "One of those venues is no longer listed.")
    if not fields.get("event_date"):
        raise bad_request("event_date_required", "Choose an event date before sending.")
    if not fields.get("headcount"):
        raise bad_request("headcount_required", "Tell venues how many people are coming.")

    request_id = await request_repo.create_brief(
        profile=profile,
        title=payload.title,
        fields=fields,
        brief_text=payload.brief_text,
        venue_ids=payload.venue_ids,
    )
    return {"id": request_id, "status": "sent", "venues": len(payload.venue_ids)}


@router.get("/briefs", response_model=BriefListOut)
async def list_briefs(principal: Principal = Depends(current_principal)) -> dict:
    profile = await request_repo.business_for(principal.email)
    if profile is None or not profile["business_id"]:
        return {"briefs": []}
    return {"briefs": await request_repo.list_briefs(profile["business_id"])}


@router.get("/briefs/{request_id}/owner")
async def brief_owner(request_id: str, principal: Principal = Depends(current_principal)) -> dict:
    owner = await request_repo.brief_owner(request_id)
    if owner is None:
        raise not_found("Brief")
    return owner
