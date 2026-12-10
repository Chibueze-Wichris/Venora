"""The buyer's booking request, and the venue's confirmation of it."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from ..auth import Principal
from ..errors import ApiError, forbidden, not_found
from ..repo import bookings as booking_repo
from ..repo import requests as request_repo
from ..repo import venue_ops
from ..schemas import BookingCreateIn, BookingListOut, BookingOut
from .session import current_principal


router = APIRouter(tags=["bookings"])


@router.post("/bookings", response_model=BookingOut, status_code=201)
async def create_booking(
    payload: BookingCreateIn, principal: Principal = Depends(current_principal)
) -> dict:
    profile = await request_repo.business_for(principal.email)
    if profile is None or not profile["business_id"]:
        raise forbidden("Only buyers with a company profile can request a booking.")
    try:
        return await booking_repo.create_booking(
            quote_id=payload.quote_id,
            business_id=profile["business_id"],
            payment_method=payload.payment_method,
            po_number=payload.po_number,
            attendees=payload.attendees,
            dietary=payload.dietary,
            on_the_day_contact=payload.on_the_day_contact,
        )
    except LookupError:
        raise not_found("Quote") from None
    except PermissionError:
        raise forbidden("That quote belongs to another organisation.") from None
    except ValueError as exc:
        reason = str(exc)
        messages = {
            "not_quoted": ("quote_not_open", "This quote is no longer open. Ask the venue to resend it."),
            "expired": ("quote_expired", "This quote has expired. Ask the venue to refresh pricing."),
            "date_passed": ("date_passed", "This event date has already passed."),
            "already_booked": ("already_booked", "This quote has already been booked."),
        }
        code, message = messages.get(reason, ("booking_refused", "This booking cannot be requested."))
        raise ApiError(409, code, message) from None


@router.get("/bookings", response_model=BookingListOut)
async def list_bookings(principal: Principal = Depends(current_principal)) -> dict:
    profile = await request_repo.business_for(principal.email)
    if profile is None or not profile["business_id"]:
        return {"bookings": []}
    return {"bookings": await booking_repo.list_bookings(profile["business_id"])}


@router.post("/bookings/{booking_id}/confirm", response_model=BookingOut)
async def confirm(booking_id: str, principal: Principal = Depends(current_principal)) -> dict:
    venue = await venue_ops.member_venue(principal.email)
    if venue is None and principal.role_hint != "admin":
        raise forbidden("Only the venue can confirm a booking.")
    venue_id = venue["id"] if venue else None
    if venue_id is None:
        raise forbidden("Admin accounts cannot confirm on a venue's behalf.")
    try:
        result = await booking_repo.confirm_booking(booking_id, venue_id, accept=True)
    except LookupError:
        raise not_found("Booking") from None
    except PermissionError:
        raise forbidden("This booking belongs to another venue.") from None
    except ValueError:
        raise ApiError(409, "illegal_transition", "This booking cannot be confirmed from its current state.") from None
    result.pop("_status", None)
    return result


@router.post("/bookings/{booking_id}/cancel", response_model=BookingOut)
async def cancel(booking_id: str, principal: Principal = Depends(current_principal)) -> dict:
    venue = await venue_ops.member_venue(principal.email)
    if venue is None:
        raise forbidden("Only the venue can cancel on its side.")
    try:
        result = await booking_repo.confirm_booking(booking_id, venue["id"], accept=False)
    except LookupError:
        raise not_found("Booking") from None
    except PermissionError:
        raise forbidden("This booking belongs to another venue.") from None
    except ValueError:
        raise ApiError(409, "illegal_transition", "This booking cannot be cancelled from its current state.") from None
    result.pop("_status", None)
    return result
