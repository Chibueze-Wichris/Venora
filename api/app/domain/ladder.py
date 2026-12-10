"""The transaction ladder — the only legal path from brief to booking.

    brief ──▶ enquiry ──▶ quote ──▶ booking

Transitions are data, not code paths buried in handlers, so "can this happen?"
has one answer that every caller (API, admin console, tests) shares.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date


ENQUIRY_STATUSES = (
    "sent",
    "viewed",
    "quoted",
    "declined",
    "withdrawn",
    "expired",
)

ENQUIRY_TRANSITIONS: dict[str, tuple[str, ...]] = {
    "sent": ("viewed", "quoted", "declined", "withdrawn", "expired"),
    "viewed": ("quoted", "declined", "withdrawn", "expired"),
    "quoted": ("withdrawn", "expired", "declined"),
    "declined": (),
    "withdrawn": (),
    "expired": (),
}

BOOKING_STATUSES = (
    "requested",
    "awaiting_confirmation",
    "confirmed",
    "cancelled",
    "completed",
)

BOOKING_TRANSITIONS: dict[str, tuple[str, ...]] = {
    # Buyers request; the venue confirms availability. Nothing else confirms.
    "requested": ("awaiting_confirmation", "cancelled"),
    "awaiting_confirmation": ("confirmed", "cancelled"),
    "confirmed": ("completed", "cancelled"),
    "cancelled": (),
    "completed": (),
}

TERMINAL_BOOKING_STATUSES = ("cancelled", "completed")


class TransitionError(ValueError):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code


def can_transition_enquiry(current: str, target: str) -> bool:
    return target in ENQUIRY_TRANSITIONS.get(current, ())


def can_transition_booking(current: str, target: str) -> bool:
    return target in BOOKING_TRANSITIONS.get(current, ())


def effective_enquiry_status(status: str, valid_until: date | None, today: date) -> str:
    """Expiry is computed at read time, never stored.

    A stored 'expired' flag needs a cron job and can still be wrong between
    runs. Deriving it means an expired quote can never be accepted, with no
    sweeper and no stale row.
    """
    if status in ("quoted", "sent", "viewed") and valid_until and valid_until < today:
        return "expired"
    return status


@dataclass(frozen=True)
class AcceptDecision:
    allowed: bool
    reason: str | None = None

    @classmethod
    def allow(cls) -> AcceptDecision:
        return cls(allowed=True)

    @classmethod
    def deny(cls, reason: str) -> AcceptDecision:
        return cls(allowed=False, reason=reason)


def can_accept_quote(
    *,
    status: str,
    valid_until: date | None,
    brief_date: date | None,
    today: date,
    space_capacity: int | None,
    headcount: int,
) -> AcceptDecision:
    """The only gate to a booking. Every refusal carries a user-facing reason."""
    if status not in ("quoted",):
        return AcceptDecision.deny("This venue hasn't sent a quote yet.")
    if valid_until and valid_until < today:
        return AcceptDecision.deny("This quote has expired. Ask the venue to refresh it.")
    if brief_date and brief_date < today:
        return AcceptDecision.deny("This event date has already passed.")
    if space_capacity is not None and space_capacity < headcount:
        return AcceptDecision.deny("The space is too small for your confirmed headcount.")
    return AcceptDecision.allow()


def decline_siblings(statuses: list[str]) -> list[str]:
    """When a venue is chosen, the brief's other open enquiries close politely.

    Untouched ('sent') enquiries must close too, otherwise a winner is left
    competing with itself in the venue's inbox.
    """
    return ["withdrawn" for s in statuses if s in ("sent", "viewed", "quoted")]
