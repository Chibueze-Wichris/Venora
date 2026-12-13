"""Quote reads and writes.

Totals are recalculated from the stored lines on every read. There is no total
column to keep in step, so a quote cannot drift, and a venue editing one line
can never leave a stale number on a buyer's screen.
"""

from __future__ import annotations

from datetime import date

from ..db import fetch, fetchrow, transaction
from ..domain.dates import format_date_long
from ..domain.quotes import (
    QuoteLine,
    QuoteTotals,
    calculate_totals,
    comparison_labels,
    deposit_pence,
)


_QUOTE_SELECT = """
  select p.id, p.enquiry_id, p.venue_id, p.space_id, p.status, p.vat_inclusive,
         p.valid_until, p.deposit_percent, p.cancellation_terms, p.notes, p.sent_at,
         v.name as venue_name, v.area as venue_area,
         s.name as space_name,
         e.request_id, er.title as request_title, er.event_date
    from venora.proposals p
    join venora.venues v on v.id = p.venue_id
    join venora.enquiries e on e.id = p.enquiry_id
    join venora.event_requests er on er.id = e.request_id
    left join venora.spaces s on s.id = p.space_id
"""


async def _lines_for(proposal_ids: list[str]) -> dict[str, list[dict]]:
    if not proposal_ids:
        return {}
    rows = await fetch(
        """
        select id, proposal_id, category, description, quantity, unit_price_pence, position, reviewed
          from venora.proposal_items
         where proposal_id = any($1::uuid[])
         order by proposal_id, position
        """,
        proposal_ids,
    )
    grouped: dict[str, list[dict]] = {}
    for row in rows:
        grouped.setdefault(str(row["proposal_id"]), []).append(
            {
                "id": str(row["id"]),
                "category": row["category"],
                "description": row["description"],
                "quantity": row["quantity"],
                "unit_price_pence": row["unit_price_pence"],
                "line_total_pence": row["quantity"] * row["unit_price_pence"],
                "reviewed": row["reviewed"],
            }
        )
    return grouped


def _totals(lines: list[dict], vat_inclusive: bool) -> QuoteTotals:
    return calculate_totals(
        [
            QuoteLine(
                category=line["category"],
                description=line["description"],
                quantity=line["quantity"],
                unit_price_pence=line["unit_price_pence"],
            )
            for line in lines
        ],
        vat_inclusive=vat_inclusive,
    )


# One definition of "a quote the buyer can act on", shared by the quotes page,
# the dashboard counter and the brief list. These had drifted apart: the page
# counted ('sent', 'accepted'), the dashboard counted only 'sent' *and* required
# the quote to still be in date, and the brief list counted enquiries rather
# than proposals. A booked brief therefore reported one quote in its list entry
# and zero on the dashboard, for the same quote.
ACTIONABLE_QUOTE_STATUSES = ("sent", "accepted")


def actionable_quote_filter(alias: str = "p") -> str:
    """SQL predicate for a quote the buyer can still act on. In date or accepted.

    An accepted quote is actionable even if its validity date has passed: it is
    the one the buyer chose, and hiding it would make a booked brief look empty.
    """
    return (
        f"{alias}.status in ('sent', 'accepted') "
        f"and ({alias}.status = 'accepted' or {alias}.valid_until >= current_date)"
    )


async def quotes_for_request(request_id: str) -> list[dict]:
    rows = await fetch(
        f"{_QUOTE_SELECT} where e.request_id = $1 and {actionable_quote_filter()} order by v.name",
        request_id,
    )
    if not rows:
        return []
    lines_by_quote = await _lines_for([str(r["id"]) for r in rows])
    totals_by_venue: dict[str, int] = {}
    computed: list[tuple[dict, QuoteTotals, list[dict]]] = []
    for row in rows:
        lines = lines_by_quote.get(str(row["id"]), [])
        if not lines:
            continue
        totals = _totals(lines, row["vat_inclusive"])
        totals_by_venue[str(row["venue_id"])] = totals.total_pence
        computed.append((dict(row), totals, lines))
    labels = comparison_labels(totals_by_venue)
    today = date.today()
    out = []
    for row, totals, lines in computed:
        out.append(
            {
                "id": str(row["id"]),
                "enquiry_id": str(row["enquiry_id"]),
                "venue_id": str(row["venue_id"]),
                "venue_name": row["venue_name"],
                "venue_area": row["venue_area"],
                "space_id": str(row["space_id"]) if row["space_id"] else None,
                "space_name": row["space_name"],
                "status": row["status"],
                "vat_inclusive": row["vat_inclusive"],
                "valid_until": row["valid_until"],
                "expired": row["valid_until"] < today,
                "deposit_percent": row["deposit_percent"],
                "deposit_pence": deposit_pence(totals.total_pence, row["deposit_percent"]),
                "cancellation_terms": row["cancellation_terms"],
                "notes": row["notes"],
                "lines": lines,
                "totals": totals.to_dict(),
                "label": labels.get(str(row["venue_id"])),
            }
        )
    out.sort(key=lambda q: q["totals"]["total_pence"])
    return out


async def get_quote(quote_id: str) -> dict | None:
    row = await fetchrow(f"{_QUOTE_SELECT} where p.id = $1", quote_id)
    if row is None:
        return None
    lines = (await _lines_for([quote_id])).get(quote_id, [])
    payload = dict(row)
    payload["lines"] = lines
    payload["totals"] = _totals(lines, row["vat_inclusive"]).to_dict() if lines else None
    payload["deposit_pence"] = (
        deposit_pence(payload["totals"]["total_pence"], row["deposit_percent"])
        if payload["totals"]
        else 0
    )
    payload["expired"] = row["valid_until"] < date.today()
    payload["valid_until_label"] = format_date_long(row["valid_until"])
    return payload


async def upsert_quote(
    *,
    enquiry_id: str,
    venue_id: str,
    space_id: str | None,
    lines: list[dict],
    vat_inclusive: bool,
    valid_until: date,
    deposit_percent: int,
    cancellation_terms: str | None,
    notes: str | None,
    send: bool,
) -> str:
    """Write lines in one transaction and return the proposal id."""
    async with transaction() as conn:
        existing = await conn.fetchval(
            "select id from venora.proposals where enquiry_id = $1", enquiry_id
        )
        if existing is None:
            proposal_id = await conn.fetchval(
                """
                insert into venora.proposals (enquiry_id, venue_id, space_id, status, vat_inclusive,
                                       valid_until, deposit_percent, cancellation_terms, notes, sent_at)
                values ($1, $2, $3, $4, $5, $6, $7, $8, $9, case when $10 then now() else null end)
                returning id
                """,
                enquiry_id, venue_id, space_id,
                "sent" if send else "draft",
                vat_inclusive, valid_until, deposit_percent,
                cancellation_terms, notes, send,
            )
        else:
            proposal_id = existing
            await conn.execute(
                """
                update venora.proposals
                   set space_id = $2, status = case when $3 then 'sent' else status end,
                       vat_inclusive = $4, valid_until = $5, deposit_percent = $6,
                       cancellation_terms = $7, notes = $8,
                       sent_at = case when $3 then now() else sent_at end
                 where id = $1
                """,
                proposal_id, space_id, send, vat_inclusive, valid_until,
                deposit_percent, cancellation_terms, notes,
            )
            await conn.execute("delete from venora.proposal_items where proposal_id = $1", proposal_id)

        for position, line in enumerate(lines, start=1):
            await conn.execute(
                """
                insert into venora.proposal_items (proposal_id, category, description, quantity,
                                            unit_price_pence, position, reviewed)
                values ($1, $2, $3, $4, $5, $6, true)
                """,
                proposal_id, line["category"], line["description"], line["quantity"],
                line["unit_price_pence"], position,
            )

        if send:
            await conn.execute(
                "update venora.enquiries set status = 'quoted', responded_at = now() where id = $1",
                enquiry_id,
            )
            await conn.execute(
                "update venora.event_requests set status = 'quotes_in', updated_at = now() where id = "
                "(select request_id from venora.enquiries where id = $1)",
                enquiry_id,
            )
        return str(proposal_id)
