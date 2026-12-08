"""Date handling. Every comparison takes `today` explicitly, so nothing here reads a clock."""

from __future__ import annotations

import re
from datetime import date, datetime, timedelta


_WEEKDAYS = {
    "monday": 0, "mon": 0,
    "tuesday": 1, "tue": 1, "tues": 1,
    "wednesday": 2, "wed": 2,
    "thursday": 3, "thu": 3, "thur": 3, "thurs": 3,
    "friday": 4, "fri": 4,
    "saturday": 5, "sat": 5,
    "sunday": 6, "sun": 6,
}

_MONTHS = {
    "jan": 1, "january": 1,
    "feb": 2, "february": 2,
    "mar": 3, "march": 3,
    "apr": 4, "april": 4,
    "may": 5,
    "jun": 6, "june": 6,
    "jul": 7, "july": 7,
    "aug": 8, "august": 8,
    "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10,
    "nov": 11, "november": 11,
    "dec": 12, "december": 12,
}


def format_date_long(value: date) -> str:
    """'Tue 14 Jan 2027' — the one format used in copy and confirmations."""
    return value.strftime("%a %-d %b %Y")


def format_date_short(value: date) -> str:
    return value.strftime("%-d %b %Y")


def add_days(value: date, days: int) -> date:
    return value + timedelta(days=days)


def parse_relative_date(text: str, today: date) -> date | None:
    """Parse 'next Tuesday', '14 Jan 2027', 'tomorrow'. None when unsure."""
    lowered = (text or "").strip().lower()
    if not lowered:
        return None
    if lowered in ("tomorrow", "tmrw"):
        return today + timedelta(days=1)
    if lowered == "today":
        return today

    next_weekday = re.search(r"\bnext\s+([a-z]+)\b", lowered)
    if next_weekday and next_weekday.group(1) in _WEEKDAYS:
        target = _WEEKDAYS[next_weekday.group(1)]
        delta = (target - today.weekday()) % 7
        delta = delta or 7
        return today + timedelta(days=delta)

    iso_weekday = re.search(r"\b(" + "|".join(_WEEKDAYS) + r")\b", lowered)
    if iso_weekday:
        target = _WEEKDAYS[iso_weekday.group(1)]
        delta = (target - today.weekday()) % 7
        return today + timedelta(days=delta or 7)

    if parsed := _parse_day_month_year(lowered):
        return parsed
    return None


def _parse_day_month_year(text: str) -> date | None:
    match = re.search(
        r"(\d{1,2})\s*(" + "|".join(sorted(_MONTHS, key=len, reverse=True)) + r")\.?\s*(\d{4})?",
        text,
    )
    if not match:
        return None
    day = int(match.group(1))
    month = _MONTHS[match.group(2)]
    year_raw = match.group(3)
    year = int(year_raw) if year_raw else date.today().year
    try:
        return date(year, month, day)
    except ValueError:
        return None


def days_until(target: date, today: date) -> int:
    return (target - today).days


def parse_iso(value: str | None) -> date | None:
    if not value:
        return None
    try:
        return date.fromisoformat(value[:10])
    except ValueError:
        return None


def is_weekday(value: date) -> bool:
    return value.weekday() < 5


def describe_countdown(target: date, today: date) -> str:
    """'In 12 days', 'Tomorrow', 'Today'. Used on booking cards."""
    delta = days_until(target, today)
    if delta < 0:
        return "Passed"
    if delta == 0:
        return "Today"
    if delta == 1:
        return "Tomorrow"
    return f"In {delta} days"


def iso_timestamp(value: datetime | None = None) -> str:
    return (value or datetime.utcnow()).isoformat(timespec="seconds")
