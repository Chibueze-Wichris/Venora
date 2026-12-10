"""The venue's side: inbox, reply timers, quote drafting, confirmation."""

from __future__ import annotations

import json
from datetime import datetime, timedelta

from ..db import fetch, fetchrow
from ..domain.dates import iso_timestamp
from . import venues


_SLA_HOURS = 24


async def member_venue(email: str) -> dict | None:
    row = await fetchrow(
        """
        select v.id, v.name, v.area, v.response_hours_target
          from venora.venue_members vm
          join venora.profiles p on p.id = vm.profile_id
          join venora.venues v on v.id = vm.venue_id
         where lower(p.email) = lower($1)
         limit 1
        """,
        email,
    )
    if row is None:
        return None
    return {
        "id": str(row["id"]),
        "name": row["name"],
        "area": row["area"],
        "response_hours_target": row["response_hours_target"],
    }


async def inbox(venue_id: str) -> dict:
    rows = await fetch(
        """
        select e.id as enquiry_id, e.status, e.fit_score, e.created_at, e.nudged_at,
               er.id as request_id, er.title, er.headcount, er.layout, er.event_date,
               er.budget_pence, er.notes,
               b.name as business_name, p.full_name as buyer_name,
               pr.id as proposal_id, pr.status as proposal_status,
               bk.status as booking_status, bk.reference as booking_reference,
               coalesce((select sum(i.quantity * i.unit_price_pence) from venora.proposal_items i
                          where i.proposal_id = pr.id and i.category <> 'discount'), 0)
                 - coalesce((select sum(abs(i.quantity * i.unit_price_pence)) from venora.proposal_items i
                              where i.proposal_id = pr.id and i.category = 'discount'), 0)
                 as quote_total
          from venora.enquiries e
          join venora.event_requests er on er.id = e.request_id
          join venora.businesses b on b.id = er.business_id
          join venora.profiles p on p.id = er.created_by
          left join venora.proposals pr on pr.enquiry_id = e.id
          left join venora.bookings bk on bk.proposal_id = pr.id
         where e.venue_id = $1 and e.status not in ('withdrawn')
         order by e.created_at desc
        """,
        venue_id,
    )
    now = datetime.now()
    cards = []
    for row in rows:
        created = row["created_at"]
        age = (now - created.replace(tzinfo=None)) if created else timedelta(0)
        overdue = (
            row["status"] in ("sent", "viewed")
            and age > timedelta(hours=_SLA_HOURS)
        )
        reply_due = created + timedelta(hours=_SLA_HOURS) if row["status"] in ("sent", "viewed") else None
        cards.append(
            {
                "enquiry_id": str(row["enquiry_id"]),
                "request_id": str(row["request_id"]),
                "request_title": row["title"],
                "business_name": row["business_name"],
                "buyer_name": row["buyer_name"],
                "status": row["status"],
                "headcount": row["headcount"],
                "layout": row["layout"],
                "event_date": row["event_date"],
                "budget_pence": row["budget_pence"],
                "fit_score": row["fit_score"],
                "received_at": iso_timestamp(created),
                "reply_due_at": iso_timestamp(reply_due) if reply_due else None,
                "overdue": overdue,
                "has_quote": row["proposal_id"] is not None,
                "quote_total_pence": int(row["quote_total"]) if row["proposal_id"] else None,
                "booking_status": row["booking_status"],
                "booking_reference": row["booking_reference"],
                "notes": row["notes"],
            }
        )

    new_count = sum(1 for c in cards if c["status"] in ("sent", "viewed"))
    awaiting = sum(1 for c in cards if c["status"] == "quoted")
    confirmed = await fetchrow(
        """
        select count(*) as n, coalesce(sum(total_pence), 0) as revenue
          from venora.bookings where venue_id = $1 and status in ('confirmed', 'completed')
        """,
        venue_id,
    )
    quoted_total = sum(1 for c in cards if c["has_quote"])
    confirmed_n = int(confirmed["n"]) if confirmed else 0
    conversion = round(100 * confirmed_n / quoted_total) if quoted_total else 0
    return {
        "venue_id": venue_id,
        "venue_name": "",
        "new_count": new_count,
        "awaiting_reply": awaiting,
        "quotes_out": quoted_total,
        "confirmed": confirmed_n,
        "conversion_percent": conversion,
        "revenue_pence": int(confirmed["revenue"]) if confirmed else 0,
        "enquiries": cards,
    }


async def enquiry_detail(enquiry_id: str, venue_id: str) -> dict | None:
    inbox_data = await inbox(venue_id)
    card = next((c for c in inbox_data["enquiries"] if c["enquiry_id"] == enquiry_id), None)
    if card is None:
        return None

    quote = await fetchrow(
        """
        select id, status, vat_inclusive, valid_until, deposit_percent, notes, cancellation_terms
          from venora.proposals where enquiry_id = $1
        """,
        enquiry_id,
    )
    quote_payload = None
    if quote:
        items = await fetch(
            """
            select id, category, description, quantity, unit_price_pence, position, reviewed
              from venora.proposal_items where proposal_id = $1 order by position
            """,
            quote["id"],
        )
        quote_payload = {
            "id": str(quote["id"]),
            "status": quote["status"],
            "vat_inclusive": quote["vat_inclusive"],
            "valid_until": quote["valid_until"],
            "deposit_percent": quote["deposit_percent"],
            "notes": quote["notes"],
            "cancellation_terms": quote["cancellation_terms"],
            "lines": [
                {
                    "id": str(item["id"]),
                    "category": item["category"],
                    "description": item["description"],
                    "quantity": item["quantity"],
                    "unit_price_pence": item["unit_price_pence"],
                    "line_total_pence": item["quantity"] * item["unit_price_pence"],
                    "reviewed": item["reviewed"],
                }
                for item in items
            ],
            "totals": _totals_from_items(items, quote["vat_inclusive"]),
        }

    spaces = await fetch(
        """
        select s.id, s.name, s.size_sqm, s.floor, s.step_free, s.breakout_rooms,
               s.hourly_pence, s.day_rate_pence, s.min_spend_pence,
               coalesce((select jsonb_object_agg(sl.layout, sl.capacity) from venora.space_layouts sl
                          where sl.space_id = s.id), '{}'::jsonb) as capacities,
               coalesce((select array_agg(sa.amenity_key) from venora.space_amenities sa
                          where sa.space_id = s.id), '{}') as amenities
          from venora.spaces s where s.venue_id = $1 order by s.name
        """,
        venue_id,
    )
    return {
        "enquiry": card,
        "quote": quote_payload,
        "spaces": [
            {
                "id": str(s["id"]),
                "name": s["name"],
                "size_sqm": s["size_sqm"],
                "floor": s["floor"],
                "step_free": s["step_free"],
                "breakout_rooms": s["breakout_rooms"],
                "capacities": json.loads(s["capacities"] or "{}"),
                "hourly_pence": s["hourly_pence"],
                "day_rate_pence": s["day_rate_pence"],
                "min_spend_pence": s["min_spend_pence"],
                "amenities": sorted(s["amenities"] or []),
            }
            for s in spaces
        ],
    }


def _totals_from_items(items, vat_inclusive: bool) -> dict:
    from ..domain.quotes import QuoteLine, calculate_totals

    totals = calculate_totals(
        [
            QuoteLine(
                category=i["category"],
                description=i["description"],
                quantity=i["quantity"],
                unit_price_pence=i["unit_price_pence"],
            )
            for i in items
        ],
        vat_inclusive=vat_inclusive,
    )
    return totals.to_dict()


async def mark_nudged(enquiry_id: str, venue_id: str) -> str | None:
    from ..db import execute

    result = await execute(
        "update venora.enquiries set nudged_at = now() where id = $1 and venue_id = $2 returning nudged_at",
        enquiry_id,
        venue_id,
    )
    return result


async def spaces_for(venue_id: str) -> list[dict]:
    """A venue's own rooms, with the capacities and rates it can sell.

    Delegates to the venues repo so the console and the public venue page can
    never disagree about a room's capacity or price.
    """
    result = await venues._spaces_for([venue_id])
    return result.get(venue_id, [])
