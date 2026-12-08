from __future__ import annotations

from datetime import date

import pytest

from app.domain.brief_parser import parse_brief


SAMPLE = (
    "We need a venue in Leicester for 60 employees for a full-day strategy workshop. "
    "Classroom seating, lunch, refreshments, a projector and two breakout rooms. Budget £3,000."
)


def test_parses_the_sample_brief_from_the_design() -> None:
    brief = parse_brief(SAMPLE)
    assert brief.event_type == "workshop"
    assert brief.headcount == 60
    assert brief.layout == "classroom"
    assert brief.budget_pence == 300_000
    assert brief.start_time == "09:00"
    assert brief.end_time == "17:00"
    assert brief.breakout_rooms == 2
    assert brief.av == ("Projector",)
    assert "Lunch" in (brief.catering or "")
    # Nobody mentioned access needs, so the answer is "not asked" (None),
    # not "no needs". The brief cannot claim an answer it was not given.
    assert brief.accessibility_required is None


def test_full_day_times_are_flagged_as_inferred() -> None:
    brief = parse_brief(SAMPLE)
    assert "startTime" in brief.inferred
    assert "endTime" in brief.inferred


def test_explicit_times_are_not_inferred() -> None:
    brief = parse_brief("Board meeting for 16, 10:30 to 15:00, boardroom")
    assert (brief.start_time, brief.end_time) == ("10:30", "15:00")
    assert brief.inferred == ()


def test_never_invents_a_date_or_headcount() -> None:
    brief = parse_brief("We need somewhere nice in Leicester for a workshop")
    assert brief.headcount is None
    assert brief.budget_pence is None
    assert brief.layout is None


def test_word_number_breakouts() -> None:
    assert parse_brief("workshop for 40 with two breakout rooms").breakout_rooms == 2


def test_accessibility_is_detected_but_not_assumed() -> None:
    assert parse_brief("60 guests, step-free access needed").accessibility_required is True
    assert parse_brief("60 guests, no access requirements").accessibility_required is False
    # Silence is not a "no": it stays unanswered until the buyer says so.
    assert parse_brief("60 guests, classroom").accessibility_required is None


def test_private_dining_is_its_own_event_type() -> None:
    brief = parse_brief("Private team dinner for 30, banquet seating, three-course menu, £2,100")
    assert brief.event_type == "private_dining"
    assert brief.headcount == 30
    assert brief.layout == "banquet"
    assert brief.budget_pence == 210_000
    assert brief.catering == "Dinner"


@pytest.mark.parametrize(
    ("text", "expected_pence"),
    [
        ("budget £3,000", 300_000),
        ("budget £1,200", 120_000),
        ("budget of £2,100.50", 210_050),
    ],
)
def test_budget_parsing(text: str, expected_pence: int) -> None:
    assert parse_brief(f"workshop for 20 {text}").budget_pence == expected_pence


def test_parse_is_deterministic() -> None:
    assert parse_brief(SAMPLE).as_dict() == parse_brief(SAMPLE).as_dict()
    assert parse_brief(SAMPLE).as_dict()["headcount"] == 60
    # Sanity: the parser must not read the clock.
    assert parse_brief(SAMPLE).as_dict().get("date") is None
    assert date.today()  # noqa: S101 - documents that today is irrelevant here


def test_a_board_meeting_implies_a_boardroom_layout() -> None:
    """The format of the event is evidence of the layout.

    Buyers say "board meeting" and stop there. Matching needs a layout, and
    requiring the buyer to restate what they just said is the kind of friction
    that loses a brief. The inference is recorded so the UI marks it.
    """
    brief = parse_brief("Board meeting for 18 in Leicester on 3 February, lunch and AV")
    assert brief.layout == "boardroom"
    assert "layout" in brief.inferred


def test_a_strategy_day_does_not_claim_a_layout() -> None:
    """Workshops have no default room shape; guessing one would misprice the day."""
    brief = parse_brief("Strategy day for 60 in Leicester")
    assert brief.layout is None
    assert "layout" not in brief.inferred
