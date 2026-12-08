"""Venue and space reads. All SQL lives here; routers stay about behaviour."""

from __future__ import annotations

import json
from datetime import date

from ..db import fetch, fetchrow
from ..domain.matching import SpaceCandidate, VenueCandidate


_VENUE_COLUMNS = """
  v.id, v.name, v.kind, v.area, v.postcode, v.address_line, v.summary,
  v.station_walk_minutes, v.cancellation_terms, v.deposit_percent,
  v.response_hours_target, v.verified
"""


async def list_venues(
    *, area: str | None = None, layout: str | None = None, min_capacity: int | None = None,
    budget_pence: int | None = None, verified_only: bool = True,
) -> list[dict]:
    rows = await fetch(
        f"""
        select {_VENUE_COLUMNS},
               (select min(coalesce(s.min_spend_pence, s.day_rate_pence))
                  from venora.spaces s where s.venue_id = v.id) as min_rate,
               (select max(sl.capacity) from venora.spaces s
                  join venora.space_layouts sl on sl.space_id = s.id
                 where s.venue_id = v.id and sl.layout = coalesce($2, 'classroom')) as max_capacity,
               coalesce((select array_agg(distinct sa.amenity_key)
                           from venora.spaces s join venora.space_amenities sa on sa.space_id = s.id
                          where s.venue_id = v.id), '{{}}') as amenities
          from venora.venues v
         where ($1::boolean is false or v.verified)
           and ($2::text is null or exists (
                 select 1 from venora.spaces s join venora.space_layouts sl on sl.space_id = s.id
                  where s.venue_id = v.id and sl.layout = $2
                    and ($3::int is null or sl.capacity >= $3)))
           and ($4::text is null or v.area = $4)
           and ($5::bigint is null or exists (
                 select 1 from venora.spaces s where s.venue_id = v.id
                   and coalesce(s.min_spend_pence, s.day_rate_pence, 0) <= $5))
         order by v.verified desc, v.name
        """,
        verified_only,
        layout,
        min_capacity,
        area,
        budget_pence,
    )
    venues = []
    for row in rows:
        venues.append(
            {
                "id": str(row["id"]),
                "name": row["name"],
                "kind": row["kind"],
                "area": row["area"],
                "postcode": row["postcode"],
                "summary": row["summary"],
                "station_walk_minutes": row["station_walk_minutes"],
                "verified": row["verified"],
                "min_day_rate_pence": row["min_rate"],
                "max_classroom": row["max_capacity"],
                "amenities": sorted(row["amenities"] or []),
            }
        )
    return venues


async def _spaces_for(venue_ids: list[str]) -> dict[str, list[dict]]:
    if not venue_ids:
        return {}
    rows = await fetch(
        """
        select s.id, s.venue_id, s.name, s.size_sqm, s.floor, s.step_free,
               s.breakout_rooms, s.hourly_pence, s.day_rate_pence, s.min_spend_pence,
               coalesce((select jsonb_object_agg(sl.layout, sl.capacity)
                           from venora.space_layouts sl where sl.space_id = s.id), '{}'::jsonb) as capacities,
               coalesce((select array_agg(sa.amenity_key)
                           from venora.space_amenities sa where sa.space_id = s.id), '{}') as amenities
          from venora.spaces s
         where s.venue_id = any($1::uuid[])
         order by s.name
        """,
        venue_ids,
    )
    grouped: dict[str, list[dict]] = {}
    for row in rows:
        grouped.setdefault(str(row["venue_id"]), []).append(
            {
                "id": str(row["id"]),
                "name": row["name"],
                "size_sqm": row["size_sqm"],
                "floor": row["floor"],
                "step_free": row["step_free"],
                "breakout_rooms": row["breakout_rooms"],
                "capacities": json.loads(row["capacities"] or "{}"),
                "hourly_pence": row["hourly_pence"],
                "day_rate_pence": row["day_rate_pence"],
                "min_spend_pence": row["min_spend_pence"],
                "amenities": sorted(row["amenities"] or []),
            }
        )
    return grouped


async def get_venue(venue_id: str) -> dict | None:
    row = await fetchrow(
        f"""
        select {_VENUE_COLUMNS},
               (select min(coalesce(s.min_spend_pence, s.day_rate_pence))
                  from venora.spaces s where s.venue_id = v.id) as min_rate,
               (select max(sl.capacity) from venora.spaces s
                  join venora.space_layouts sl on sl.space_id = s.id
                 where s.venue_id = v.id and sl.layout = 'classroom') as max_capacity,
               coalesce((select array_agg(distinct sa.amenity_key)
                           from venora.spaces s join venora.space_amenities sa on sa.space_id = s.id
                          where s.venue_id = v.id), '{{}}') as amenities
          from venora.venues v where v.id = $1
        """,
        venue_id,
    )
    if row is None:
        return None
    spaces = (await _spaces_for([venue_id])).get(venue_id, [])
    return {
        "id": str(row["id"]),
        "name": row["name"],
        "kind": row["kind"],
        "area": row["area"],
        "postcode": row["postcode"],
        "address_line": row["address_line"],
        "summary": row["summary"],
        "station_walk_minutes": row["station_walk_minutes"],
        "cancellation_terms": row["cancellation_terms"],
        "deposit_percent": row["deposit_percent"],
        "response_hours_target": row["response_hours_target"],
        "verified": row["verified"],
        "min_day_rate_pence": row["min_rate"],
        "max_classroom": row["max_capacity"],
        "amenities": sorted(row["amenities"] or []),
        "spaces": spaces,
        "photos": [],
    }


async def candidates() -> tuple[VenueCandidate, ...]:
    """Every verified venue as a matching candidate, with spaces and capacities."""
    rows = await fetch(
        "select id, name, kind, area, verified from venora.venues where verified order by name"
    )
    if not rows:
        return ()
    spaces = await _spaces_for([str(row["id"]) for row in rows])
    out: list[VenueCandidate] = []
    for row in rows:
        space_list = tuple(
            SpaceCandidate(
                id=s["id"],
                name=s["name"],
                layout_capacities=s["capacities"],
                day_rate_pence=s["day_rate_pence"],
                min_spend_pence=s["min_spend_pence"],
                amenities=frozenset(s["amenities"]),
                breakout_rooms=s["breakout_rooms"],
            )
            for s in spaces.get(str(row["id"]), [])
        )
        if not space_list:
            continue
        out.append(
            VenueCandidate(
                id=str(row["id"]),
                name=row["name"],
                kind=row["kind"],
                area=row["area"],
                verified=row["verified"],
                spaces=space_list,
            )
        )
    return tuple(out)


async def availability(space_id: str, start: date, end: date) -> list[dict]:
    rows = await fetch(
        """
        select day, status, note from venora.availability
         where space_id = $1 and day between $2 and $3
         order by day
        """,
        space_id,
        start,
        end,
    )
    return [{"day": r["day"], "status": r["status"], "note": r["note"]} for r in rows]
