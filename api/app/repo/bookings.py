"""Bookings: buyer requests, venue confirms, admin records commission.

The state machine in ``domain.ladder`` decides what is legal; this module makes
the writes and refuses to skip a rung.
"""

from __future__ import annotations

from datetime import date

from ..db import fetch, transaction
from ..domain.dates import iso_timestamp
from ..domain.ladder import can_transition_booking, effective_enquiry_status
from ..domain.quotes import deposit_pence


COMMISSION_PERCENT = 10


async def _reference(conn) -> str:
    year = date.today().year
    n = await conn.fetchval("select count(*) + 1 from venora.bookings")
    return f"VEN-{year}-{int(n):04d}"


async def create_booking(
    *,
    quote_id: str,
    business_id: str,
    payment_method: str,
    po_number: str | None,
    attendees: int | None,
    dietary: str | None,
    on_the_day_contact: str | None,
) -> dict:
    async with transaction() as conn:
        quote = await conn.fetchrow(
            """
            select p.id, p.status, p.valid_until, p.deposit_percent, p.vat_inclusive,
                   p.enquiry_id, p.space_id,
                   -- The venue on the deal is the one the enquiry was sent to.
                   -- A proposal's own venue_id is a copy; the enquiry is the
                   -- record of who was actually asked, so it wins.
                   e.venue_id, e.request_id,
                   er.business_id, er.event_date, er.headcount
              from venora.proposals p
              join venora.enquiries e on e.id = p.enquiry_id
              join venora.event_requests er on er.id = e.request_id
             where p.id = $1
            """,
            quote_id,
        )
        if quote is None:
            raise LookupError("quote_not_found")
        if str(quote["business_id"]) != business_id:
            raise PermissionError("not_yours")
        if quote["status"] != "sent":
            raise ValueError("not_quoted")
        if quote["valid_until"] < date.today():
            raise ValueError("expired")
        if quote["event_date"] and quote["event_date"] < date.today():
            raise ValueError("date_passed")

        items = await conn.fetch(
            "select category, quantity, unit_price_pence from venora.proposal_items where proposal_id = $1",
            quote_id,
        )
        total = sum(
            int(i["quantity"]) * int(i["unit_price_pence"])
            for i in items
            if i["category"] != "discount"
        ) - sum(
            abs(int(i["quantity"]) * int(i["unit_price_pence"]))
            for i in items
            if i["category"] == "discount"
        )
        total = max(total, 0)
        # Stored deposit follows the domain rule (rounded down), never the UI's.
        deposit = deposit_pence(total, int(quote["deposit_percent"]))

        existing = await conn.fetchval("select id from venora.bookings where proposal_id = $1", quote_id)
        if existing:
            raise ValueError("already_booked")

        reference = await _reference(conn)
        booking_id = await conn.fetchval(
            """
            insert into venora.bookings (reference, proposal_id, request_id, business_id, venue_id,
                                  status, total_pence, deposit_pence, payment_method, po_number,
                                  attendees, dietary, on_the_day_contact)
            values ($1, $2, $3, $4, $5, 'requested', $6, $7, $8, $9, $10, $11, $12)
            returning id
            """,
            reference, quote_id, quote["request_id"], business_id, quote["venue_id"],
            total, deposit, payment_method, po_number, attendees, dietary, on_the_day_contact,
        )

        await conn.execute(
            "update venora.proposals set status = 'accepted' where id = $1", quote_id
        )
        await conn.execute(
            "update venora.enquiries set status = 'withdrawn' where request_id = $1 and id <> $2 and status in ('sent','viewed','quoted')",
            quote["request_id"], quote["enquiry_id"],
        )
        await conn.execute(
            "update venora.proposals set status = 'declined' where enquiry_id in (select id from venora.enquiries where request_id = $1) and id <> $2 and status = 'sent'",
            quote["request_id"], quote_id,
        )
        await conn.execute(
            "update venora.event_requests set status = 'booked', updated_at = now() where id = $1",
            quote["request_id"],
        )
        await conn.execute(
            """
            insert into venora.payments (booking_id, kind, amount_pence, status, due_on)
            values ($1, 'deposit', $2, $3, current_date + 7)
            """,
            booking_id,
            deposit,
            "paid" if payment_method == "card" else "invoiced",
        )
        await conn.execute(
            """
            insert into venora.commission_records (booking_id, rate_percent, amount_pence, status)
            values ($1, $2, $3, 'pending')
            """,
            booking_id,
            COMMISSION_PERCENT,
            round(total * COMMISSION_PERCENT / 100),
        )
        await conn.execute(
            """
            insert into venora.audit_logs (entity, entity_id, action, detail)
            values ('booking', $1, 'booking_requested',
                    jsonb_build_object('business_id', $2::text, 'reference', $3::text))
            """,
            booking_id,
            business_id,
            reference,
        )
        return await _booking_row(conn, booking_id)


async def _booking_row(conn, booking_id: str) -> dict:
    row = await conn.fetchrow(
        """
        select bk.*, v.name as venue_name, v.area as venue_area,
               er.title as request_title, er.event_date, coalesce(bk.attendees, er.headcount) as headcount
          from venora.bookings bk
          join venora.venues v on v.id = bk.venue_id
          join venora.event_requests er on er.id = bk.request_id
         where bk.id = $1
        """,
        booking_id,
    )
    return _to_booking(row)


def _to_booking(row) -> dict:
    return {
        "id": str(row["id"]),
        "reference": row["reference"],
        "status": row["status"],
        "total_pence": int(row["total_pence"]),
        "deposit_pence": int(row["deposit_pence"]),
        "payment_method": row["payment_method"],
        "venue_id": str(row["venue_id"]),
        "venue_name": row["venue_name"],
        "venue_area": row["venue_area"],
        "request_id": str(row["request_id"]),
        "request_title": row["request_title"],
        "event_date": row["event_date"],
        "headcount": row["headcount"],
        "po_number": row["po_number"],
        "dietary": row["dietary"],
        "on_the_day_contact": row["on_the_day_contact"],
        "created_at": iso_timestamp(row["created_at"]),
        "confirmed_at": iso_timestamp(row["confirmed_at"]) if row["confirmed_at"] else None,
    }


async def list_bookings(business_id: str) -> list[dict]:
    if not business_id:
        return []
    rows = await fetch(
        """
        select bk.*, v.name as venue_name, v.area as venue_area,
               er.title as request_title, er.event_date, coalesce(bk.attendees, er.headcount) as headcount
          from venora.bookings bk
          join venora.venues v on v.id = bk.venue_id
          join venora.event_requests er on er.id = bk.request_id
         where bk.business_id = $1
         order by bk.created_at desc
        """,
        business_id,
    )
    return [_to_booking(row) for row in rows]


async def venue_bookings(venue_id: str) -> list[dict]:
    rows = await fetch(
        """
        select bk.*, v.name as venue_name, v.area as venue_area,
               er.title as request_title, er.event_date, coalesce(bk.attendees, er.headcount) as headcount
          from venora.bookings bk
          join venora.venues v on v.id = bk.venue_id
          join venora.event_requests er on er.id = bk.request_id
         where bk.venue_id = $1
         order by bk.created_at desc
        """,
        venue_id,
    )
    return [_to_booking(row) for row in rows]


async def confirm_booking(booking_id: str, venue_id: str, *, accept: bool) -> dict:
    async with transaction() as conn:
        row = await conn.fetchrow("select id, venue_id, status from venora.bookings where id = $1", booking_id)
        if row is None:
            raise LookupError("booking_not_found")
        if str(row["venue_id"]) != venue_id:
            raise PermissionError("not_yours")
        target = "confirmed" if accept else "cancelled"
        # Two rungs on purpose: a venue first accepts the request, then confirms
        # the booking. From the venue's side that is one action, so the first
        # rung is walked here rather than skipped — if the transition table ever
        # changes, this code follows it instead of assuming.
        current = row["status"]
        if accept and current == "requested":
            if not can_transition_booking(current, "awaiting_confirmation"):
                raise ValueError("illegal_transition")
            await conn.execute(
                "update venora.bookings set status = 'awaiting_confirmation' where id = $1",
                booking_id,
            )
            current = "awaiting_confirmation"
        if not can_transition_booking(current, target):
            raise ValueError("illegal_transition")
        await conn.execute(
            """
            update venora.bookings
               set status = $2,
                   confirmed_at = case when $2 = 'confirmed' then now() else confirmed_at end,
                   cancelled_at = case when $2 = 'cancelled' then now() else cancelled_at end
             where id = $1
            """,
            booking_id,
            target,
        )
        if accept:
            # The venue's confirmation is also availability: the day is booked.
            await conn.execute(
                """
                insert into venora.availability (space_id, day, status, note)
                select s.id, er.event_date, 'booked', 'Confirmed booking'
                  from venora.bookings bk
                  join venora.proposals p on p.id = bk.proposal_id
                  join venora.event_requests er on er.id = bk.request_id
                  join venora.spaces s on s.venue_id = bk.venue_id
                 where bk.id = $1 and er.event_date is not null
                on conflict (space_id, day) do update set status = 'booked', note = 'Confirmed booking'
                """,
                booking_id,
            )
        await conn.execute(
            """
            insert into venora.audit_logs (entity, entity_id, action, detail)
            values ('booking', $1, $2, '{}'::jsonb)
            """,
            booking_id,
            "booking_confirmed" if accept else "booking_cancelled",
        )
        result = await _booking_row(conn, booking_id)
        result["_status"] = effective_enquiry_status("quoted", None, date.today())
        return result
