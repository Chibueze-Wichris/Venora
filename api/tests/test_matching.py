from __future__ import annotations

from app.domain.matching import (
    BriefCriteria,
    SpaceCandidate,
    VenueCandidate,
    match_venues,
    score_space,
)


GRANBY = SpaceCandidate(
    id="granby-main",
    name="Granby Function Room",
    layout_capacities={"classroom": 40, "theatre": 70, "boardroom": 18},
    day_rate_pence=65_000,
    min_spend_pence=None,
    amenities=frozenset({"step-free", "projector", "wifi"}),
    breakout_rooms=2,
)
CQ = SpaceCandidate(
    id="cq-studio",
    name="Cultural Quarter Studio",
    layout_capacities={"classroom": 60, "banquet": 48},
    day_rate_pence=54_000,
    min_spend_pence=None,
    amenities=frozenset({"step-free", "projector", "catering", "wifi"}),
    breakout_rooms=0,
)
WATERSIDE = SpaceCandidate(
    id="waterside-main",
    name="Waterside Main Hall",
    layout_capacities={"classroom": 100, "theatre": 180, "boardroom": 40, "banquet": 120},
    day_rate_pence=115_000,
    min_spend_pence=180_000,
    amenities=frozenset({"step-free", "projector", "catering", "parking", "wifi"}),
    breakout_rooms=3,
)

WORKSHOP = BriefCriteria(
    headcount=60,
    layout="classroom",
    budget_pence=300_000,
    accessibility_required=True,
    breakout_rooms=2,
    catering_required=True,
    av_required=True,
)


def test_excludes_spaces_that_cannot_hold_the_layout_headcount() -> None:
    assert score_space(GRANBY, WORKSHOP) is None
    assert score_space(CQ, WORKSHOP) is not None


def test_exact_fit_outscores_an_oversized_room() -> None:
    exact = score_space(CQ, WORKSHOP)
    oversized = score_space(WATERSIDE, WORKSHOP)
    assert exact is not None and oversized is not None
    assert exact.score > oversized.score


def test_warnings_are_honest_about_what_the_room_lacks() -> None:
    match = score_space(CQ, WORKSHOP)
    assert match is not None
    assert any("breakout" in w for w in match.warnings)


def test_match_copy_never_claims_what_the_data_does_not_support() -> None:
    venue = VenueCandidate(
        id="v1", name="Cultural Quarter Studio", kind="training_venue",
        area="Cultural Quarter", verified=True, spaces=(CQ,),
    )
    (match,) = match_venues((venue,), WORKSHOP)
    assert "Check:" in match.why
    assert "breakout" in match.why.lower()
    assert "perfect" not in match.why.lower()


def test_unverified_venues_are_never_matched() -> None:
    venue = VenueCandidate(
        id="v2", name="Unverified Rooms", kind="hotel", area="LE1",
        verified=False, spaces=(CQ,),
    )
    assert match_venues((venue,), WORKSHOP) == []


def test_room_cost_above_budget_is_surfaced_as_a_warning() -> None:
    # The warning compares money with money: room cost against the brief's budget.
    # £300 budget vs £540 day rate is a genuine overspend, and the copy must say so.
    tight = BriefCriteria(
        headcount=60, layout="classroom", budget_pence=30_000,
        accessibility_required=False, breakout_rooms=0,
        catering_required=False, av_required=False,
    )
    match = score_space(CQ, tight)
    assert match is not None
    assert any("over budget" in w for w in match.warnings)


def test_room_cost_within_budget_raises_no_warning() -> None:
    roomy = BriefCriteria(
        headcount=60, layout="classroom", budget_pence=300_000,
        accessibility_required=False, breakout_rooms=0,
        catering_required=False, av_required=False,
    )
    match = score_space(CQ, roomy)
    assert match is not None
    assert not any("budget" in w for w in match.warnings)


def test_ranking_is_stable_and_ordered() -> None:
    venues = (
        VenueCandidate(
            id="a", name="A", kind="hotel", area="LE1", verified=True, spaces=(CQ,)
        ),
        VenueCandidate(
            id="b",
            name="B",
            kind="conference_centre",
            area="Waterside",
            verified=True,
            spaces=(WATERSIDE,),
        ),
    )
    first = [m.venue.id for m in match_venues(venues, WORKSHOP)]
    second = [m.venue.id for m in match_venues(venues, WORKSHOP)]
    assert first == second == ["a", "b"]


def test_amenity_matching_tolerates_british_spelling() -> None:
    british = SpaceCandidate(
        id="cq2", name="CQ2",
        layout_capacities={"classroom": 60},
        day_rate_pence=54_000, min_spend_pence=None,
        amenities=frozenset({"step-free", "projector", "catering", "on-site catering"}),
        breakout_rooms=2,
    )
    match = score_space(british, WORKSHOP)
    assert match is not None
    assert match.score >= 90
