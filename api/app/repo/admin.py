"""Admin Ops: verification queue, ledger, and the ops numbers."""

from __future__ import annotations

from ..db import execute, fetch, fetchrow, transaction
from ..domain.dates import iso_timestamp


CHECKLIST = ("info_address", "photos", "capacities", "pricing_rules", "cancellation_terms")


async def overview() -> dict:
    week = await fetchrow(
        """
        select count(*) filter (where created_at > now() - interval '7 days') as briefs,
               count(*) filter (where status = 'quotes_in') as quotes_in
          from venora.event_requests
        """
    )
    confirmed = await fetchrow(
        "select count(*) as n, coalesce(sum(total_pence), 0) as revenue from venora.bookings where status in ('confirmed','completed')"
    )
    commission = await fetchrow(
        "select coalesce(sum(amount_pence), 0) as total from venora.commission_records where status in ('pending','invoiced','paid')"
    )

    venues = await fetch(
        """
        select v.id, v.name, v.area, v.verified, v.verified_at,
               (select count(*) from venora.venue_verification_checks c where c.venue_id = v.id and c.passed) as passed,
               (select coalesce(array_agg(c.check_key) filter (where c.passed), '{}')
                  from venora.venue_verification_checks c where c.venue_id = v.id) as passed_keys
          from venora.venues v
         order by v.verified asc, v.name asc
        """
    )
    queue = [
        {
            "venue_id": str(v["id"]),
            "venue_name": v["name"],
            "area": v["area"],
            "verified": v["verified"],
            "checks_passed": int(v["passed"]),
            "checks_total": len(CHECKLIST),
            "submitted_at": iso_timestamp(v["verified_at"]) if v["verified_at"] else None,
            "passed_checks": list(v["passed_keys"] or []),
        }
        for v in venues
        if not v["verified"]
    ]

    ledger = await fetch(
        """
        select bk.reference, bk.total_pence, cr.rate_percent, cr.amount_pence, cr.status,
               v.name as venue_name, bk.created_at
          from venora.commission_records cr
          join venora.bookings bk on bk.id = cr.booking_id
          join venora.venues v on v.id = bk.venue_id
         order by bk.created_at desc
         limit 20
        """
    )
    return {
        "briefs_this_week": int(week["briefs"]) if week else 0,
        "quotes_ready": int(week["quotes_in"]) if week else 0,
        "bookings_confirmed": int(confirmed["n"]) if confirmed else 0,
        "commission_pence": int(commission["total"]) if commission else 0,
        "verification_queue": queue,
        "ledger": [
            {
                "reference": row["reference"],
                "venue_name": row["venue_name"],
                "total_pence": int(row["total_pence"]),
                "rate_percent": row["rate_percent"],
                "amount_pence": int(row["amount_pence"]),
                "status": row["status"],
            }
            for row in ledger
        ],
        "_revenue": int(confirmed["revenue"]) if confirmed else 0,
    }


async def set_verification(venue_id: str, *, verify: bool) -> dict:
    """Verify or un-verify a venue. Verification requires the full checklist.

    This is the only place ``venues.verified`` changes, and the checklist is
    checked here rather than in the UI: a badge that says "Verified" is a claim
    about work that was done, so the gate belongs beside the database.
    """
    async with transaction() as conn:
        row = await conn.fetchrow("select id, name from venora.venues where id = $1", venue_id)
        if row is None:
            raise LookupError("venue_not_found")

        checks = await conn.fetch(
            "select check_key, passed from venora.venue_verification_checks where venue_id = $1",
            venue_id,
        )
        passed = {c["check_key"] for c in checks if c["passed"]}
        missing = [key for key in CHECKLIST if key not in passed]
        if verify and missing:
            raise ValueError("checklist_incomplete:" + ",".join(missing))

        await conn.execute(
            "update venora.venues set verified = $2, verified_at = case when $2 then now() else null end where id = $1",
            venue_id,
            verify,
        )
        await conn.execute(
            """
            insert into venora.audit_logs (entity, entity_id, action, detail)
            values ('venue', $1, $2, jsonb_build_object('verified', $3::boolean))
            """,
            venue_id,
            "venue_verified" if verify else "venue_unverified",
            verify,
        )
        verified_at = await conn.fetchval("select verified_at from venora.venues where id = $1", venue_id)
        return {
            "venue_id": str(venue_id),
            "verified": verify,
            "verified_at": iso_timestamp(verified_at) if verified_at else None,
        }


async def tick_check(venue_id: str, check_key: str, passed: bool) -> dict:
    if check_key not in CHECKLIST:
        raise ValueError("unknown_check")
    await execute(
        """
        insert into venora.venue_verification_checks (venue_id, check_key, passed, checked_at)
        values ($1, $2, $3, case when $3 then now() else null end)
        on conflict (venue_id, check_key)
        do update set passed = excluded.passed, checked_at = excluded.checked_at
        """,
        venue_id,
        check_key,
        passed,
    )
    return {"venue_id": venue_id, "check_key": check_key, "passed": passed}
