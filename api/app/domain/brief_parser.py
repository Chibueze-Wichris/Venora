"""Reading a plain-English brief into structure.

Three rules, in order of importance:

1. **Never invent.** A date is not inferred, ever. If the sentence does not
   contain the information, the field is ``None`` and the UI must ask for it.
   Inventing a date to look clever is how a booking lands on the wrong day.
2. **Mark what was inferred, not just what was missing.** "full-day" giving
   09:00–17:00 is a helpful guess, but it is a guess; it comes back with the
   field name in ``inferred`` so the UI can label it "Inferred, please confirm".
3. **Be boring and predictable.** Deterministic rules, no model call. The same
   sentence always yields the same brief, which is what makes it testable and
   what makes the audit trail honest.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

from .money import parse_money


LAYOUTS = ("classroom", "boardroom", "theatre", "banquet", "u-shape", "standing")

_WORD_NUMBERS = {
    "one": 1,
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "six": 6,
}

_EVENT_TYPES: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("private_dining", ("private dining", "team dinner", "dinner", "supper")),
    ("board_meeting", ("board meeting", "boardroom meeting", "quarterly board")),
    ("training", ("training day", "training", "bootcamp")),
    ("workshop", ("workshop", "strategy day", "planning day")),
    ("conference", ("conference", "summit", "symposium")),
    ("offsite", ("off-site", "offsite", "away day", "away-day")),
    ("meeting", ("meeting", "catch-up")),
)


@dataclass(frozen=True)
class ParsedBrief:
    event_type: str | None = None
    headcount: int | None = None
    layout: str | None = None
    budget_pence: int | None = None
    start_time: str | None = None
    end_time: str | None = None
    catering: str | None = None
    av: tuple[str, ...] = ()
    breakout_rooms: int = 0
    accessibility_required: bool | None = None
    inferred: tuple[str, ...] = field(default_factory=tuple)

    def as_dict(self) -> dict:
        """Snake_case keys, matching the wire contract exactly.

        An earlier camelCase version was silently dropped by Pydantic on the way
        out, turning a parsed £3,000 budget into ``null`` — a bug that would have
        shown up as a blank field in the buyer's brief. The API schema is now
        strict, so a key mismatch fails loudly instead.
        """
        return {
            "event_type": self.event_type,
            "headcount": self.headcount,
            "layout": self.layout,
            "budget_pence": self.budget_pence,
            "start_time": self.start_time,
            "end_time": self.end_time,
            "catering": self.catering,
            "av": list(self.av),
            "breakout_rooms": self.breakout_rooms,
            "accessibility_required": self.accessibility_required,
            "inferred": list(self.inferred),
        }


def _first_number(pattern: str, text: str) -> int | None:
    match = re.search(pattern, text)
    return int(match.group(1)) if match else None


def _headcount(text: str) -> int | None:
    explicit = _first_number(
        r"(\d{1,3})\s*(?:people|guests|employees|attendees|delegates|persons|pax|staff|colleagues)",
        text,
    )
    if explicit is not None:
        return explicit
    # "for 40" / "for 16 in Leicester" — the "for N" idiom the briefs use.
    return _first_number(r"\bfor\s+(\d{1,3})\b", text)


def _layout(text: str) -> str | None:
    if "classroom" in text:
        return "classroom"
    if "boardroom" in text or "board room" in text:
        return "boardroom"
    if "u-shape" in text or "u shape" in text:
        return "u-shape"
    if "theatre" in text or "theater" in text:
        return "theatre"
    if "banquet" in text or "round tables" in text:
        return "banquet"
    if "standing" in text or "reception" in text:
        return "standing"
    # A room named for a format implies that format. "Board meeting" with no
    # stated layout is a boardroom; "strategy day" is not, so it stays unknown.
    if "board meeting" in text or "boardroom meeting" in text:
        return "boardroom"
    return None


def _times(text: str) -> tuple[str | None, str | None, bool]:
    """Return (start, end, was_inferred)."""
    pair = re.search(
        r"(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|–|—|to)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?",
        text,
    )
    if pair:
        start_h = int(pair.group(1))
        start_m = int(pair.group(2) or 0)
        end_h = int(pair.group(4))
        end_m = int(pair.group(5) or 0)
        start_mer = pair.group(3)
        end_mer = pair.group(6) or start_mer
        if start_mer == "pm" and start_h < 12:
            start_h += 12
        if end_mer == "pm" and end_h < 12:
            end_h += 12
        return f"{start_h:02d}:{start_m:02d}", f"{end_h:02d}:{end_m:02d}", False
    if "full-day" in text or "full day" in text:
        return "09:00", "17:00", True
    if "half-day" in text or "half day" in text:
        return "09:00", "13:00", True
    return None, None, False


def _catering(text: str) -> str | None:
    wants_lunch = "lunch" in text
    wants_refreshments = "refreshment" in text or "coffee" in text
    wants_dinner = "dinner" in text or "three-course" in text
    wants_breakfast = "breakfast" in text
    if wants_dinner:
        return "Dinner"
    parts = []
    if wants_breakfast:
        parts.append("Breakfast")
    if wants_lunch:
        parts.append("Lunch")
    if wants_refreshments:
        parts.append("refreshments")
    if parts:
        return " & ".join(parts) if len(parts) == 1 else ", ".join(parts[:-1]) + " & " + parts[-1]
    if "catering" in text or "food" in text:
        return "Catering required"
    return None


def _av(text: str) -> tuple[str, ...]:
    found: list[str] = []
    if "projector" in text:
        found.append("Projector")
    if "screen" in text and "Projector" not in found:
        found.append("Screen")
    if "video conferenc" in text or "video call" in text:
        found.append("Video conferencing")
    if "whiteboard" in text:
        found.append("Whiteboard")
    if not found and re.search(r"\bav\b", text):
        found.append("AV")
    return tuple(found)


def _breakout_rooms(text: str) -> int:
    numeric = _first_number(r"(\d{1,2})\s*(?:breakout|break-out|syndicate)", text)
    if numeric is not None:
        return numeric
    for word, value in _WORD_NUMBERS.items():
        if re.search(rf"\b{word}\s+(?:breakout|break-out|syndicate)", text):
            return value
    if "breakout" in text or "break-out" in text:
        return 1
    return 0


def _accessibility(text: str) -> bool | None:
    """Tri-state: True, an explicit False, or None ("not mentioned").

    Order matters. "no access requirements" contains the word "access", so a
    naive positive match would turn a clear "none" into a "yes".
    """
    if re.search(r"no access requirements?|no accessibility|access needs: none|not step[- ]free", text):
        return False
    if re.search(r"step[- ]free|wheelchair|access requirement|accessible venue", text):
        return True
    return None


def _event_type(text: str) -> str | None:
    for name, needles in _EVENT_TYPES:
        if any(needle in text for needle in needles):
            return name
    return None


def parse_brief(text: str) -> ParsedBrief:
    """Parse free text. ``None`` means genuinely unknown — never a guess."""
    normalised = (text or "").lower()
    inferred: list[str] = []

    start, end, times_inferred = _times(normalised)
    if times_inferred:
        inferred.append("startTime")
        inferred.append("endTime")

    layout = _layout(normalised)
    if layout == "boardroom" and "boardroom" not in normalised and "board room" not in normalised:
        # Derived from "board meeting", not stated. The UI marks it for review.
        inferred.append("layout")

    budget = parse_money(normalised)

    return ParsedBrief(
        event_type=_event_type(normalised),
        headcount=_headcount(normalised),
        layout=layout,
        budget_pence=budget,
        start_time=start,
        end_time=end,
        catering=_catering(normalised),
        av=_av(normalised),
        breakout_rooms=_breakout_rooms(normalised),
        accessibility_required=_accessibility(normalised),
        inferred=tuple(inferred),
    )
