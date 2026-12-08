"""Ranking verified Leicester venues against a brief.

The match score is a UX affordance, not an oracle: it explains *why* a venue
appeared, and the copy beside it is generated from the same components so the
number and the sentence can never disagree. A venue with a hard
disqualification (too small for the layout) is excluded rather than
down-ranked: showing a 40-seat room to a 60-person brief and calling it an
"81% match" is the kind of dishonesty this product exists to avoid.
"""

from __future__ import annotations

import re
from dataclasses import dataclass


@dataclass(frozen=True)
class VenueCandidate:
    id: str
    name: str
    kind: str
    area: str
    verified: bool
    spaces: tuple[SpaceCandidate, ...]


@dataclass(frozen=True)
class SpaceCandidate:
    id: str
    name: str
    layout_capacities: dict[str, int]
    day_rate_pence: int | None
    min_spend_pence: int | None
    amenities: frozenset[str]
    breakout_rooms: int


@dataclass(frozen=True)
class BriefCriteria:
    headcount: int
    layout: str
    budget_pence: int | None
    accessibility_required: bool
    breakout_rooms: int
    catering_required: bool
    av_required: bool


@dataclass(frozen=True)
class SpaceMatch:
    space: SpaceCandidate
    capacity: int
    score: int
    fit_factors: tuple[str, ...]
    warnings: tuple[str, ...]

    def to_dict(self) -> dict:
        return {
            "space_id": self.space.id,
            "space_name": self.space.name,
            "capacity": self.capacity,
            "score": self.score,
            "fit_factors": list(self.fit_factors),
            "warnings": list(self.warnings),
        }


@dataclass(frozen=True)
class VenueMatch:
    venue: VenueCandidate
    best_space: SpaceMatch
    score: int
    why: str

    def to_dict(self) -> dict:
        return {
            "venue_id": self.venue.id,
            "name": self.venue.name,
            "kind": self.venue.kind,
            "area": self.venue.area,
            "verified": self.venue.verified,
            "score": self.score,
            "why": self.why,
            "best_space": self.best_space.to_dict(),
        }


_PROCESSED: dict[tuple[str, int], str] = {}

_SPELLING = {
    "organisation": "organization",
    "organisations": "organizations",
    "colour": "color",
    "colours": "colors",
    "centre": "center",
    "centres": "centers",
}


def _normalise_amenity(needle: str) -> str:
    key = needle.strip().lower()
    return _SPELLING.get(key, key)


def _has(amenities: frozenset[str], *needles: str) -> bool:
    return any(_normalise_amenity(n) in amenities for n in needles)


def _list_phrase(items: list[str]) -> str:
    if not items:
        return ""
    if len(items) == 1:
        return items[0]
    return ", ".join(items[:-1]) + " and " + items[-1]


def score_space(space: SpaceCandidate, criteria: BriefCriteria) -> SpaceMatch | None:
    """Score one space. Returns None when the space cannot legally hold the brief."""
    capacity = space.layout_capacities.get(criteria.layout, 0)
    if capacity < criteria.headcount:
        return None

    factors: list[str] = []
    warnings: list[str] = []
    points = 0

    # Capacity fit: an exact fit scores highest; vast empty rooms score lower.
    ratio = capacity / criteria.headcount if criteria.headcount else 0
    if ratio <= 1.15:
        points += 35
        factors.append(f"Seats exactly {capacity} {criteria.layout}")
    elif ratio <= 1.6:
        points += 30
        factors.append(f"Comfortably fits {criteria.headcount} {criteria.layout}")
    else:
        points += 18
        warnings.append(f"Large for {criteria.headcount}: seats up to {capacity}")

    if criteria.breakout_rooms:
        if space.breakout_rooms >= criteria.breakout_rooms:
            points += 15
            factors.append(f"{space.breakout_rooms} breakout rooms")
        elif space.breakout_rooms:
            points += 6
            warnings.append(
                f"{space.breakout_rooms} breakout room{'s' if space.breakout_rooms != 1 else ''}, "
                f"you asked for {criteria.breakout_rooms}"
            )
        else:
            # Zero breakouts is a real gap, not a missing field: say so.
            warnings.append(f"No breakout rooms, you asked for {criteria.breakout_rooms}")

    if criteria.accessibility_required:
        if _has(space.amenities, "step-free", "step_free", "accessibility"):
            points += 15
            factors.append("Step-free access")
        else:
            warnings.append("Step-free access not confirmed")

    if criteria.catering_required:
        if _has(space.amenities, "catering", "on-site catering"):
            points += 15
            factors.append("On-site catering")
        else:
            warnings.append("No on-site catering listed")

    if criteria.av_required:
        if _has(space.amenities, "projector"):
            points += 10
            factors.append("Projector included")

    best_rate = space.min_spend_pence or space.day_rate_pence
    if criteria.budget_pence and best_rate:
        if best_rate <= criteria.budget_pence:
            points += 10
        else:
            over = best_rate - criteria.budget_pence
            warnings.append(f"Rooms alone are £{over // 100} over budget")

    score = max(0, min(100, points))
    return SpaceMatch(
        space=space,
        capacity=capacity,
        score=score,
        fit_factors=tuple(factors),
        warnings=tuple(warnings),
    )


def match_venues(
    venues: tuple[VenueCandidate, ...], criteria: BriefCriteria
) -> list[VenueMatch]:
    """Match every venue, best space first, best venue first."""
    matches: list[VenueMatch] = []
    for venue in venues:
        if not venue.verified:
            continue
        scored = [s for s in (score_space(space, criteria) for space in venue.spaces) if s]
        if not scored:
            continue
        best = max(scored, key=lambda s: (s.score, s.capacity))
        why = explain(best)
        matches.append(
            VenueMatch(venue=venue, best_space=best, score=best.score, why=why)
        )
    return sorted(matches, key=lambda m: (-m.score, m.venue.name))


def explain(match: SpaceMatch) -> str:
    """One honest sentence: what fits, what to watch. Never a superlative."""
    positives = _list_phrase(list(match.fit_factors)[:3]) or "Meets your minimum brief"
    if match.warnings:
        return f"{positives}. Check: {_list_phrase(list(match.warnings)[:2]).lower()}."
    return f"{positives}."


def _criteria_from_dict(raw: dict) -> BriefCriteria:
    return BriefCriteria(
        headcount=int(raw.get("headcount") or 0),
        layout=str(raw.get("layout") or "classroom"),
        budget_pence=raw.get("budgetPence"),
        accessibility_required=bool(raw.get("accessibilityRequired")),
        breakout_rooms=int(raw.get("breakoutRooms") or 0),
        catering_required=bool(
            re.search(
                r"lunch|dinner|catering|refreshment",
                str(raw.get("catering") or ""),
                re.IGNORECASE,
            )
        ),
        av_required=bool(raw.get("av")),
    )


__all__ = [
    "BriefCriteria",
    "SpaceCandidate",
    "SpaceMatch",
    "VenueCandidate",
    "VenueMatch",
    "match_venues",
    "score_space",
]
