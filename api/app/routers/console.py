"""Venue OS: the venue's inbox, quote builder and bookings."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from ..auth import Principal
from ..domain.quotes import QuoteError, QuoteLine, calculate_totals
from ..errors import ApiError, forbidden, not_found
from ..repo import quotes as quote_repo
from ..repo import venue_ops
from ..repo.bookings import venue_bookings
from ..schemas import (
    BookingListOut,
    NudgeOut,
    QuoteUpsertIn,
    VenueEnquiryDetail,
    VenueInboxOut,
    VenueSpacesOut,
)
from .session import current_principal


router = APIRouter(prefix="/console", tags=["venue-os"])


async def _venue_or_403(principal: Principal) -> dict:
    venue = await venue_ops.member_venue(principal.email)
    if venue is None:
        raise forbidden("This account is not a member of a venue.")
    return venue


@router.get("/inbox", response_model=VenueInboxOut)
async def inbox(principal: Principal = Depends(current_principal)) -> dict:
    venue = await _venue_or_403(principal)
    data = await venue_ops.inbox(venue["id"])
    data["venue_name"] = venue["name"]
    return data


@router.get("/enquiries/{enquiry_id}", response_model=VenueEnquiryDetail)
async def enquiry(enquiry_id: str, principal: Principal = Depends(current_principal)) -> dict:
    venue = await _venue_or_403(principal)
    detail = await venue_ops.enquiry_detail(enquiry_id, venue["id"])
    if detail is None:
        raise not_found("Enquiry")
    return detail


@router.put("/enquiries/{enquiry_id}/quote")
async def upsert_quote(
    enquiry_id: str,
    payload: QuoteUpsertIn,
    principal: Principal = Depends(current_principal),
) -> dict:
    venue = await _venue_or_403(principal)
    detail = await venue_ops.enquiry_detail(enquiry_id, venue["id"])
    if detail is None:
        raise not_found("Enquiry")
    if detail["enquiry"]["status"] in ("withdrawn", "declined", "expired"):
        raise ApiError(409, "enquiry_closed", "This enquiry is closed; a quote cannot be sent.")

    lines = [line.model_dump() for line in payload.lines]
    # The same arithmetic the buyer will see, run before the write.
    try:
        calculate_totals(
            [
                QuoteLine(
                    category=line["category"],
                    description=line["description"],
                    quantity=line["quantity"],
                    unit_price_pence=line["unit_price_pence"],
                )
                for line in lines
            ],
            vat_inclusive=payload.vat_inclusive,
        )
    except QuoteError as exc:
        raise ApiError(422, exc.code, str(exc)) from None

    proposal_id = await quote_repo.upsert_quote(
        enquiry_id=enquiry_id,
        venue_id=venue["id"],
        space_id=detail["enquiry"].get("space_id") or _first_space(detail),
        lines=lines,
        vat_inclusive=payload.vat_inclusive,
        valid_until=payload.valid_until,
        deposit_percent=payload.deposit_percent,
        cancellation_terms=payload.cancellation_terms,
        notes=payload.notes,
        send=payload.send,
    )
    refresh = await venue_ops.enquiry_detail(enquiry_id, venue["id"])
    return {"proposal_id": proposal_id, "sent": payload.send, "detail": refresh}


def _first_space(detail: dict) -> str | None:
    spaces = detail.get("spaces") or []
    return spaces[0]["id"] if spaces else None


@router.post("/enquiries/{enquiry_id}/nudge", response_model=NudgeOut)
async def nudge(enquiry_id: str, principal: Principal = Depends(current_principal)) -> dict:
    venue = await _venue_or_403(principal)
    from ..db import fetchval
    from ..domain.dates import iso_timestamp

    nudged = await fetchval(
        "update venora.enquiries set nudged_at = now() where id = $1 and venue_id = $2 returning nudged_at",
        enquiry_id,
        venue["id"],
    )
    if nudged is None:
        raise not_found("Enquiry")
    return {"enquiry_id": enquiry_id, "nudged_at": iso_timestamp(nudged)}


@router.get("/spaces", response_model=VenueSpacesOut)
async def spaces(principal: Principal = Depends(current_principal)) -> dict:
    venue = await _venue_or_403(principal)
    return {
        "venue_id": str(venue["id"]),
        "venue_name": venue["name"],
        "spaces": await venue_ops.spaces_for(venue["id"]),
    }


@router.get("/bookings", response_model=BookingListOut)
async def list_bookings(principal: Principal = Depends(current_principal)) -> dict:
    venue = await _venue_or_403(principal)
    return {"bookings": await venue_bookings(venue["id"])}
