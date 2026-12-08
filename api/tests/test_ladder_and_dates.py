from __future__ import annotations

from datetime import date

from app.domain.dates import (
    add_days,
    describe_countdown,
    format_date_long,
    is_weekday,
    parse_iso,
    parse_relative_date,
)
from app.domain.ladder import (
    can_accept_quote,
    can_transition_booking,
    can_transition_enquiry,
    decline_siblings,
    effective_enquiry_status,
)


TODAY = date(2026, 12, 8)  # a Tuesday


def test_quote_expiry_is_computed_at_read_time() -> None:
    assert effective_enquiry_status("quoted", date(2026, 12, 7), TODAY) == "expired"
    assert effective_enquiry_status("quoted", date(2026, 12, 9), TODAY) == "quoted"
    assert effective_enquiry_status("quoted", None, TODAY) == "quoted"
    assert effective_enquiry_status("booked", date(2026, 12, 1), TODAY) == "booked"


def test_expired_quotes_can_never_be_accepted() -> None:
    decision = can_accept_quote(
        status="quoted",
        valid_until=date(2026, 12, 7),
        brief_date=date(2027, 1, 14),
        today=TODAY,
        space_capacity=100,
        headcount=60,
    )
    assert decision.allowed is False
    assert "expired" in (decision.reason or "")


def test_accepting_needs_a_quote_not_just_an_enquiry() -> None:
    decision = can_accept_quote(
        status="sent", valid_until=None, brief_date=date(2027, 1, 14),
        today=TODAY, space_capacity=100, headcount=60,
    )
    assert decision.allowed is False


def test_accepting_a_valid_quote_is_allowed() -> None:
    decision = can_accept_quote(
        status="quoted", valid_until=date(2026, 12, 20),
        brief_date=date(2027, 1, 14), today=TODAY,
        space_capacity=100, headcount=60,
    )
    assert decision.allowed is True


def test_a_space_that_is_too_small_blocks_the_booking() -> None:
    decision = can_accept_quote(
        status="quoted", valid_until=None, brief_date=date(2027, 1, 14),
        today=TODAY, space_capacity=40, headcount=60,
    )
    assert decision.allowed is False
    assert "too small" in (decision.reason or "")


def test_booking_confirmation_belongs_to_the_venue_only() -> None:
    assert can_transition_booking("requested", "awaiting_confirmation")
    assert can_transition_booking("awaiting_confirmation", "confirmed")
    assert not can_transition_booking("requested", "confirmed")
    assert not can_transition_booking("cancelled", "confirmed")


def test_terminal_enquiry_states_do_not_reopen() -> None:
    for terminal in ("declined", "withdrawn", "expired"):
        assert can_transition_enquiry(terminal, "quoted") is False
    assert can_transition_enquiry("sent", "quoted") is True


def test_awarding_closes_every_open_sibling() -> None:
    assert decline_siblings(["sent", "quoted", "declined"]) == ["withdrawn", "withdrawn"]


def test_date_parsing_round_trip_and_format() -> None:
    assert parse_iso("2027-01-14") == date(2027, 1, 14)
    assert parse_iso(None) is None
    assert parse_iso("not a date") is None
    # 14 Jan 2027 is a Thursday. The design brief said "Tue"; the date is what is real.
    assert format_date_long(date(2027, 1, 14)) == "Thu 14 Jan 2027"
    assert add_days(TODAY, 7) == date(2026, 12, 15)
    assert is_weekday(date(2027, 1, 14)) is True
    assert is_weekday(date(2027, 1, 16)) is False


def test_relative_dates_are_never_ambiguous() -> None:
    assert parse_relative_date("next Tuesday", TODAY) == date(2026, 12, 15)
    assert parse_relative_date("tomorrow", TODAY) == date(2026, 12, 9)
    assert parse_relative_date("14 Jan 2027", TODAY) == date(2027, 1, 14)
    assert parse_relative_date("sometime soon", TODAY) is None


def test_countdown_copy() -> None:
    assert describe_countdown(date(2026, 12, 20), TODAY) == "In 12 days"
    assert describe_countdown(date(2026, 12, 9), TODAY) == "Tomorrow"
    assert describe_countdown(TODAY, TODAY) == "Today"
    assert describe_countdown(date(2026, 1, 1), TODAY) == "Passed"
