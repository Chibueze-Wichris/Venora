"""Public venue directory. Read-only, no auth: these pages are the shop window."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Query

from ..errors import not_found
from ..repo import venues as repo
from ..schemas import AvailabilityOut, VenueDetail, VenueListOut


router = APIRouter(prefix="/venues", tags=["venues"])


@router.get("", response_model=VenueListOut)
async def list_venues(
    layout: str | None = Query(default=None),
    min_capacity: int | None = Query(default=None, ge=1, le=1000),
    budget_pence: int | None = Query(default=None, ge=0),
    area: str | None = Query(default=None, max_length=60),
) -> dict:
    rows = await repo.list_venues(
        area=area, layout=layout, min_capacity=min_capacity, budget_pence=budget_pence
    )
    return {"venues": rows, "total": len(rows)}


@router.get("/{venue_id}", response_model=VenueDetail)
async def get_venue(venue_id: str) -> dict:
    venue = await repo.get_venue(venue_id)
    if venue is None:
        raise not_found("Venue")
    return venue


@router.get("/{venue_id}/spaces/{space_id}/availability", response_model=AvailabilityOut)
async def availability(venue_id: str, space_id: str, month: str = Query(pattern=r"^\d{4}-\d{2}$")) -> dict:
    year, month_number = (int(part) for part in month.split("-"))
    start = date(year, month_number, 1)
    next_month = date(year + (month_number == 12), month_number % 12 + 1, 1)
    rows = await repo.availability(space_id, start, next_month)
    # Days without a row are simply not booked; the UI shows "Likely available".
    return {"space_id": space_id, "month": month, "days": rows}
