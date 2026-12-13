"""Briefs, enquiries and the buyer's view of their pipeline."""

from __future__ import annotations

from datetime import date

from ..db import execute, fetch, fetchrow, transaction
from ..domain.dates import format_date_long, iso_timestamp
from .quotes import actionable_quote_filter


def _fields_from_row(row) -> dict:
    return {
        "event_type": row["event_type"],
        "headcount": row["headcount"],
        "layout": row["layout"],
        "budget_pence": row["budget_pence"],
        "start_time": row["start_time"].strftime("%H:%M") if row["start_time"] else None,
        "end_time": row["end_time"].strftime("%H:%M") if row["end_time"] else None,
        "catering": row["catering"],
        "av": list(row["av"] or []),
        "breakout_rooms": row["breakout_rooms"] or 0,
        "accessibility_required": row["accessibility_required"],
        "event_date": row["event_date"],
        "inferred": list(row["inferred_fields"] or []),
    }


async def business_for(email: str) -> dict | None:
    """Profile + business for the signed-in person. Creates the profile on first sight."""
    row = await fetchrow(
        """
        select p.id, p.email, p.full_name, p.role, p.business_id, b.name as business_name,
               p.booking_frequency, p.event_interests, p.auth_user_id
          from venora.profiles p left join venora.businesses b on b.id = p.business_id
         where lower(p.email) = lower($1)
        """,
        email,
    )
    if row:
        return {
            "profile_id": str(row["id"]),
            "auth_user_id": str(row["auth_user_id"]) if row["auth_user_id"] else None,
            "email": row["email"],
            "full_name": row["full_name"],
            "role": row["role"],
            "business_id": str(row["business_id"]) if row["business_id"] else None,
            "business_name": row["business_name"],
            "booking_frequency": row["booking_frequency"],
            "interests": list(row["event_interests"] or []),
        }
    return None


async def ensure_profile(
    email: str, full_name: str, *, role: str = "buyer", auth_user_id: str | None = None
) -> dict:
    """The caller's profile, created if this is their first visit.

    In JWT mode the profile normally already exists: migration 0003 installs a
    trigger on ``auth.users`` that creates it at signup, so this is a safety net
    rather than the main path. In dev mode there is no auth user at all, and
    this is the only thing that creates one.

    ``auth_user_id`` is set when known so the row is linked to ``auth.users``
    immediately instead of waiting for the backfill.
    """
    existing = await business_for(email)
    if existing:
        # Adopt the auth link if the profile predates it (seeded rows, or a
        # user created while the trigger was missing).
        if auth_user_id and not existing.get("auth_user_id"):
            await execute(
                """
                update venora.profiles set auth_user_id = $2
                 where lower(email) = lower($1) and auth_user_id is null
                """,
                email.lower(),
                auth_user_id,
            )
        return existing
    await execute(
        """
        insert into venora.profiles (email, full_name, role, auth_user_id)
        values ($1, $2, $3, $4)
        on conflict (lower(email)) do update
           set auth_user_id = coalesce(venora.profiles.auth_user_id, excluded.auth_user_id)
        """,
        email.lower(),
        full_name,
        role,
        auth_user_id,
    )
    created = await business_for(email)
    assert created is not None
    return created


async def save_onboarding(
    *,
    email: str,
    company_name: str,
    industry: str | None,
    team_size: str | None,
    booking_frequency: str | None,
    interests: list[str],
) -> dict:
    profile = await ensure_profile(email, email.split("@")[0].title())
    async with transaction() as conn:
        business_id = profile["business_id"]
        if business_id is None:
            business_id = await conn.fetchval(
                """
                insert into venora.businesses (name, industry, team_size, billing_email)
                values ($1, $2, $3, $4) returning id
                """,
                company_name,
                industry,
                team_size,
                email,
            )
        else:
            await conn.execute(
                "update venora.businesses set name = $2, industry = coalesce($3, industry), team_size = coalesce($4, team_size) where id = $1",
                business_id,
                company_name,
                industry,
                team_size,
            )
        await conn.execute(
            """
            update venora.profiles
               set business_id = $2,
                   booking_frequency = coalesce($3, booking_frequency),
                   event_interests = $4
             where lower(email) = lower($1)
            """,
            email,
            business_id,
            booking_frequency,
            interests,
        )
    refreshed = await business_for(email)
    assert refreshed is not None
    return refreshed


async def venues_for_member(email: str) -> list[str]:
    rows = await fetch(
        """
        select vm.venue_id from venora.venue_members vm
          join venora.profiles p on p.id = vm.profile_id
         where lower(p.email) = lower($1)
        """,
        email,
    )
    return [str(r["venue_id"]) for r in rows]


async def create_brief(
    *,
    profile: dict,
    title: str,
    fields: dict,
    brief_text: str,
    venue_ids: list[str],
) -> str:
    if not profile.get("business_id"):
        raise ValueError("onboarding_required")

    async with transaction() as conn:
        # One brief per business per event date, so a double-click cannot spam venues.
        if fields.get("event_date"):
            existing = await conn.fetchval(
                """
                select id from venora.event_requests
                 where business_id = $1 and event_date = $2 and status <> 'lost'
                 limit 1
                """,
                profile["business_id"],
                fields["event_date"],
            )
            if existing:
                request_id = str(existing)
                await conn.execute(
                    """
                    update venora.event_requests set title = $2, brief_text = $3, layout = $4,
                           headcount = $5, budget_pence = $6, catering = $7, av = $8,
                           breakout_rooms = $9, accessibility_required = $10,
                           inferred_fields = $11, updated_at = now()
                     where id = $1
                    """,
                    request_id, title, brief_text, fields.get("layout"),
                    fields.get("headcount"), fields.get("budget_pence"),
                    fields.get("catering"), fields.get("av") or [],
                    fields.get("breakout_rooms") or 0,
                    fields.get("accessibility_required") or False,
                    fields.get("inferred") or [],
                )
            else:
                request_id = await _insert_brief(conn, profile, title, fields, brief_text)
        else:
            request_id = await _insert_brief(conn, profile, title, fields, brief_text)

        for venue_id in dict.fromkeys(venue_ids):
            await conn.execute(
                """
                insert into venora.enquiries (request_id, venue_id, status)
                values ($1, $2, 'sent')
                on conflict (request_id, venue_id) do nothing
                """,
                request_id,
                venue_id,
            )
        await conn.execute(
            "update venora.event_requests set status = 'sent', updated_at = now() where id = $1",
            request_id,
        )
        await conn.execute(
            """
            insert into venora.audit_logs (entity, entity_id, action, detail)
            values ('event_request', $1, 'brief_sent', jsonb_build_object('venues', $2::int))
            """,
            request_id,
            len(venue_ids),
        )
        return request_id


async def _insert_brief(conn, profile: dict, title: str, fields: dict, brief_text: str) -> str:
    return str(
        await conn.fetchval(
            """
            insert into venora.event_requests (business_id, created_by, title, brief_text, status,
                                        event_type, layout, headcount, budget_pence, event_date,
                                        start_time, end_time, catering, av, breakout_rooms,
                                        accessibility_required, inferred_fields)
            values ($1, $2, $3, $4, 'draft', $5, $6, $7, $8, $9,
                    $10::time, $11::time, $12, $13, $14, $15, $16)
            returning id
            """,
            profile["business_id"], profile["profile_id"], title, brief_text,
            fields.get("event_type"), fields.get("layout"), fields.get("headcount"),
            fields.get("budget_pence"), fields.get("event_date"),
            fields.get("start_time"), fields.get("end_time"), fields.get("catering"),
            fields.get("av") or [], fields.get("breakout_rooms") or 0,
            fields.get("accessibility_required") or False, fields.get("inferred") or [],
        )
    )


async def list_briefs(business_id: str) -> list[dict]:
    rows = await fetch(
        f"""
        select er.*,
               count(e.id) as enquiry_count,
               (
                   select count(*)
                     from venora.proposals p
                     join venora.enquiries qe on qe.id = p.enquiry_id
                    where qe.request_id = er.id
                      and {actionable_quote_filter()}
               ) as quoted_count
          from venora.event_requests er
          left join venora.enquiries e on e.request_id = er.id
         where er.business_id = $1
         group by er.id
         order by er.updated_at desc
        """,
        business_id,
    )
    return [
        {
            "id": str(row["id"]),
            "title": row["title"],
            "status": row["status"],
            "fields": _fields_from_row(row),
            "created_at": iso_timestamp(row["created_at"]),
            "enquiry_count": row["enquiry_count"],
            "quoted_count": row["quoted_count"],
        }
        for row in rows
    ]


async def brief_owner(request_id: str) -> dict | None:
    row = await fetchrow(
        """
        select er.id, er.business_id, er.title, er.event_date, er.headcount,
               b.name as business_name, p.full_name as buyer_name, p.email as buyer_email
          from venora.event_requests er
          join venora.businesses b on b.id = er.business_id
          join venora.profiles p on p.id = er.created_by
         where er.id = $1
        """,
        request_id,
    )
    if row is None:
        return None
    return {
        "id": str(row["id"]),
        "business_id": str(row["business_id"]),
        "business_name": row["business_name"],
        "buyer_name": row["buyer_name"],
        "buyer_email": row["buyer_email"],
        "title": row["title"],
        "event_date": row["event_date"],
        "headcount": row["headcount"],
    }


async def dashboard(business_id: str) -> dict:
    briefs = await list_briefs(business_id)
    pipeline = {"draft": 0, "sent": 0, "quotes_in": 0, "booked": 0}
    for brief in briefs:
        pipeline[brief["status"]] = pipeline.get(brief["status"], 0) + 1

    quotes_ready = await fetchrow(
        f"""
        select count(distinct p.id) as n
          from venora.proposals p
          join venora.enquiries e on e.id = p.enquiry_id
          join venora.event_requests er on er.id = e.request_id
         where er.business_id = $1 and {actionable_quote_filter()}
        """,
        business_id,
    )
    bookings = await fetch(
        """
        select bk.id, bk.reference, bk.status, bk.total_pence, bk.created_at, bk.confirmed_at,
               v.name as venue_name, v.area as venue_area, er.title, er.event_date, er.headcount
          from venora.bookings bk
          join venora.venues v on v.id = bk.venue_id
          join venora.event_requests er on er.id = bk.request_id
         where bk.business_id = $1
         order by er.event_date nulls last
        """,
        business_id,
    )
    upcoming = next((b for b in bookings if b["status"] in ("requested", "awaiting_confirmation", "confirmed")), None)
    committed = sum(
        int(b["total_pence"])
        for b in bookings
        if b["status"] in ("requested", "awaiting_confirmation", "confirmed")
    )
    activity_rows = await fetch(
        """
        select action, entity, created_at, detail
          from venora.audit_logs
         where entity_id in (select id from venora.event_requests where business_id = $1)
            or detail->>'business_id' = $1::text
         order by created_at desc
         limit 6
        """,
        business_id,
    )
    labels = {
        "brief_sent": "Brief sent to venues",
        "quote_sent": "A venue sent a quote",
        "booking_requested": "Booking requested",
        "booking_confirmed": "Booking confirmed by the venue",
        "quote_saved": "Quote updated",
        "venue_verified": "Venue verified",
    }
    return {
        "open_briefs": sum(1 for b in briefs if b["status"] in ("draft", "sent", "quotes_in")),
        "quotes_ready": int(quotes_ready["n"]) if quotes_ready else 0,
        "confirmed_bookings": sum(1 for b in bookings if b["status"] == "confirmed"),
        "committed_pence": committed,
        "pipeline": pipeline,
        "activity": [
            {
                "at": iso_timestamp(r["created_at"]),
                "text": labels.get(r["action"], r["action"].replace("_", " ").capitalize()),
                "kind": r["action"],
            }
            for r in activity_rows
        ],
        "next_booking": (
            {
                "id": str(upcoming["id"]),
                "reference": upcoming["reference"],
                "status": upcoming["status"],
                "total_pence": upcoming["total_pence"],
                "deposit_pence": 0,
                "payment_method": None,
                "venue_id": "",
                "venue_name": upcoming["venue_name"],
                "venue_area": upcoming["venue_area"],
                "request_id": "",
                "request_title": upcoming["title"],
                "event_date": upcoming["event_date"],
                "headcount": upcoming["headcount"],
                "created_at": iso_timestamp(upcoming["created_at"]),
                "confirmed_at": iso_timestamp(upcoming["confirmed_at"]) if upcoming["confirmed_at"] else None,
            }
            if upcoming
            else None
        ),
    }


def label_for_date(value: date | None) -> str | None:
    return format_date_long(value) if value else None
