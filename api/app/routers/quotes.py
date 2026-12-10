"""Quotes as the buyer sees them: compared, never ranked by a model."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from ..auth import Principal
from ..errors import forbidden, not_found
from ..repo import quotes as quote_repo
from ..repo import requests as request_repo
from ..schemas import QuoteListOut
from .session import current_principal


router = APIRouter(tags=["quotes"])


@router.get("/briefs/{request_id}/quotes", response_model=QuoteListOut)
async def quotes_for_brief(request_id: str, principal: Principal = Depends(current_principal)) -> dict:
    owner = await request_repo.brief_owner(request_id)
    if owner is None:
        raise not_found("Brief")
    profile = await request_repo.business_for(principal.email)
    if principal.role_hint != "admin" and (
        profile is None or profile["business_id"] != owner["business_id"]
    ):
        raise forbidden("This brief belongs to another organisation.")

    quotes = await quote_repo.quotes_for_request(request_id)
    return {
        "quotes": quotes,
        "request_title": owner["title"],
        "request_id": request_id,
        "event_date": owner["event_date"],
    }


@router.get("/quotes/{quote_id}")
async def get_quote(quote_id: str, principal: Principal = Depends(current_principal)) -> dict:
    quote = await quote_repo.get_quote(quote_id)
    if quote is None:
        raise not_found("Quote")
    owner = await request_repo.brief_owner(str(quote["request_id"]))
    profile = await request_repo.business_for(principal.email)
    if principal.role_hint != "admin" and (
        owner is None or profile is None or profile["business_id"] != owner["business_id"]
    ):
        raise forbidden("This quote belongs to another organisation.")
    return {
        "id": str(quote["id"]),
        "enquiry_id": str(quote["enquiry_id"]),
        "venue_id": str(quote["venue_id"]),
        "venue_name": quote["venue_name"],
        "venue_area": quote["venue_area"],
        "space_id": str(quote["space_id"]) if quote["space_id"] else None,
        "space_name": quote["space_name"],
        "status": quote["status"],
        "vat_inclusive": quote["vat_inclusive"],
        "valid_until": quote["valid_until"],
        "expired": quote["expired"],
        "deposit_percent": quote["deposit_percent"],
        "deposit_pence": quote["deposit_pence"],
        "cancellation_terms": quote["cancellation_terms"],
        "notes": quote["notes"],
        "lines": quote["lines"],
        "totals": quote["totals"],
        "label": None,
        "request_id": str(quote["request_id"]),
        "request_title": quote["request_title"],
        "event_date": quote["event_date"],
    }
