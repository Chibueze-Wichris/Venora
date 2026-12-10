"""Wire types. These generate the TypeScript client, so they are the contract.

Rules that keep the contract honest:
- money crosses the wire as integer pence, with the unit in the name;
- dates are ISO strings, formatted for display by the UI, not here;
- every optional field really is optional — no sentinel values;
- errors always have ``code`` and ``message`` so the UI can act on them.
"""

from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class Strict(BaseModel):
    """Reject unknown keys. A typo in a field name is a bug, not a default."""

    model_config = ConfigDict(extra="forbid")


Role = Literal["buyer", "venue_manager", "admin"]
Layout = Literal["classroom", "boardroom", "theatre", "banquet", "u-shape", "standing"]
EnquiryStatus = Literal["sent", "viewed", "quoted", "declined", "withdrawn", "expired"]
BookingStatus = Literal["requested", "awaiting_confirmation", "confirmed", "cancelled", "completed"]
RequestStatus = Literal["draft", "sent", "quotes_in", "booked", "lost"]
LineCategory = Literal[
    "space_hire", "catering", "av", "equipment", "parking", "service", "discount"
]


class ErrorBody(Strict):
    code: str
    message: str
    fields: dict[str, str] | None = None


class ErrorResponse(Strict):
    error: ErrorBody


# ── Identity ───────────────────────────────────────────────────────────────
class SessionOut(Strict):
    user_id: str
    email: str
    full_name: str
    role: Role
    business_id: str | None = None
    business_name: str | None = None
    venue_ids: list[str] = Field(default_factory=list)
    auth_mode: Literal["dev", "jwt"]


class OnboardingIn(Strict):
    company_name: str = Field(min_length=1, max_length=120)
    industry: str | None = Field(default=None, max_length=80)
    team_size: str | None = Field(default=None, max_length=40)
    booking_frequency: str | None = Field(default=None, max_length=40)
    interests: list[str] = Field(default_factory=list)


# ── Venues ─────────────────────────────────────────────────────────────────
class AmenityOut(Strict):
    key: str
    label: str


class SpaceOut(Strict):
    id: str
    name: str
    size_sqm: int | None = None
    floor: str | None = None
    step_free: bool
    breakout_rooms: int
    capacities: dict[str, int]
    hourly_pence: int | None = None
    day_rate_pence: int | None = None
    min_spend_pence: int | None = None
    amenities: list[str] = Field(default_factory=list)


class VenueSummary(Strict):
    id: str
    name: str
    kind: str
    area: str
    postcode: str | None = None
    summary: str | None = None
    station_walk_minutes: int | None = None
    verified: bool
    min_day_rate_pence: int | None = None
    max_classroom: int | None = None
    amenities: list[str] = Field(default_factory=list)


class VenueDetail(VenueSummary):
    address_line: str | None = None
    cancellation_terms: str | None = None
    deposit_percent: int
    response_hours_target: int
    spaces: list[SpaceOut] = Field(default_factory=list)
    # Absent by design until the venue uploads real photography and an admin
    # signs it off. The UI renders a labelled placeholder instead.
    photos: list[str] = Field(default_factory=list)


class VenueListOut(Strict):
    venues: list[VenueSummary]
    total: int


class AvailabilityDay(Strict):
    day: date
    status: Literal["available", "held", "booked", "blocked"]
    note: str | None = None


class AvailabilityOut(Strict):
    space_id: str
    month: str
    days: list[AvailabilityDay]


# ── Briefs and matching ────────────────────────────────────────────────────
class BriefDraftIn(Strict):
    text: str = Field(default="", max_length=4000)


class BriefFields(Strict):
    event_type: str | None = None
    headcount: int | None = None
    layout: Layout | None = None
    budget_pence: int | None = None
    start_time: str | None = None
    end_time: str | None = None
    catering: str | None = None
    av: list[str] = Field(default_factory=list)
    breakout_rooms: int = 0
    # Tri-state on purpose: None means "not asked yet", which is not the same as
    # False ("no accessibility needs"). Collapsing the two would quietly claim an
    # answer the buyer never gave.
    accessibility_required: bool | None = None
    event_date: date | None = None
    inferred: list[str] = Field(default_factory=list)


class BriefDraftOut(Strict):
    fields: BriefFields
    completeness: int
    missing: list[str]
    total_fields: int


class MatchIn(Strict):
    headcount: int = Field(gt=0, le=1000)
    layout: Layout
    budget_pence: int | None = Field(default=None, ge=0)
    accessibility_required: bool = False
    breakout_rooms: int = Field(default=0, ge=0, le=20)
    catering: str | None = None
    av: list[str] = Field(default_factory=list)


class MatchOut(Strict):
    venue_id: str
    name: str
    kind: str
    area: str
    verified: bool
    score: int
    why: str
    best_space_id: str
    best_space_name: str
    capacity: int
    from_pence: int | None = None
    warnings: list[str] = Field(default_factory=list)


class MatchListOut(Strict):
    matches: list[MatchOut]
    relaxed: bool


class BriefCreateIn(Strict):
    title: str = Field(min_length=1, max_length=120)
    fields: BriefFields
    brief_text: str = Field(default="", max_length=4000)
    venue_ids: list[str] = Field(min_length=1)


class BriefOut(Strict):
    id: str
    title: str
    status: RequestStatus
    fields: BriefFields
    created_at: str
    enquiry_count: int
    quoted_count: int


class BriefListOut(Strict):
    briefs: list[BriefOut]


# ── Quotes ─────────────────────────────────────────────────────────────────
class QuoteLineOut(Strict):
    id: str
    category: LineCategory
    description: str
    quantity: int
    unit_price_pence: int
    line_total_pence: int
    reviewed: bool


class QuoteTotalsOut(Strict):
    subtotal_pence: int
    discount_pence: int
    total_pence: int
    net_pence: int
    vat_pence: int


class QuoteOut(Strict):
    id: str
    enquiry_id: str
    venue_id: str
    venue_name: str
    venue_area: str
    space_id: str | None = None
    space_name: str | None = None
    status: Literal["draft", "sent", "accepted", "declined", "expired"]
    vat_inclusive: bool
    valid_until: date
    expired: bool
    deposit_percent: int
    deposit_pence: int
    cancellation_terms: str | None = None
    notes: str | None = None
    lines: list[QuoteLineOut]
    totals: QuoteTotalsOut
    # Labels are factual ("Lowest total"); nothing is ever "recommended".
    label: str | None = None
    # The brief this quote answers. The checkout needs the date to show what is
    # being booked; without it the buyer is asked to confirm a date they cannot
    # see, which is exactly the kind of blur this product exists to remove.
    request_id: str | None = None
    request_title: str | None = None
    event_date: date | None = None


class QuoteListOut(Strict):
    quotes: list[QuoteOut]
    request_title: str
    request_id: str
    event_date: date | None = None


class QuoteLineIn(Strict):
    category: LineCategory
    description: str = Field(min_length=1, max_length=160)
    quantity: int = Field(ge=0, le=5000)
    unit_price_pence: int


class QuoteUpsertIn(Strict):
    lines: list[QuoteLineIn] = Field(min_length=1)
    vat_inclusive: bool = True
    valid_until: date
    deposit_percent: int = Field(default=25, ge=0, le=100)
    cancellation_terms: str | None = Field(default=None, max_length=2000)
    notes: str | None = Field(default=None, max_length=2000)
    send: bool = False


# ── Venue OS ───────────────────────────────────────────────────────────────
class EnquiryCard(Strict):
    enquiry_id: str
    request_id: str
    request_title: str
    business_name: str
    buyer_name: str
    status: EnquiryStatus
    headcount: int | None = None
    layout: str | None = None
    event_date: date | None = None
    budget_pence: int | None = None
    fit_score: int | None = None
    received_at: str
    reply_due_at: str | None = None
    overdue: bool
    has_quote: bool
    quote_total_pence: int | None = None
    # A confirmed booking is a separate fact from the enquiry status: an
    # enquiry stays "quoted" forever, so without this the venue cannot tell a
    # won deal from one still sitting on the table.
    booking_status: str | None = None
    booking_reference: str | None = None
    notes: str | None = None


class VenueInboxOut(Strict):
    venue_id: str
    venue_name: str
    new_count: int
    awaiting_reply: int
    quotes_out: int
    confirmed: int
    conversion_percent: int
    revenue_pence: int
    enquiries: list[EnquiryCard]


class AdminLedgerRow(Strict):
    reference: str
    venue_name: str
    total_pence: int
    rate_percent: int
    amount_pence: int
    status: str


class VenueQuoteOut(Strict):
    id: str
    status: str
    lines: list[QuoteLineOut]
    totals: QuoteTotalsOut
    vat_inclusive: bool
    valid_until: date
    deposit_percent: int
    notes: str | None = None
    cancellation_terms: str | None = None


class VenueEnquiryDetail(Strict):
    enquiry: EnquiryCard
    quote: VenueQuoteOut | None = None
    spaces: list[SpaceOut] = Field(default_factory=list)


class VenueSpacesOut(Strict):
    venue_id: str
    venue_name: str
    spaces: list[SpaceOut]


class NudgeOut(Strict):
    enquiry_id: str
    nudged_at: str


# ── Bookings ───────────────────────────────────────────────────────────────
class BookingCreateIn(Strict):
    quote_id: str
    payment_method: Literal["card", "invoice"] = "invoice"
    po_number: str | None = Field(default=None, max_length=60)
    attendees: int | None = Field(default=None, gt=0, le=1000)
    dietary: str | None = Field(default=None, max_length=500)
    on_the_day_contact: str | None = Field(default=None, max_length=120)


class BookingOut(Strict):
    id: str
    reference: str
    status: BookingStatus
    total_pence: int
    deposit_pence: int
    payment_method: str | None
    venue_id: str
    venue_name: str
    venue_area: str
    request_id: str
    request_title: str
    event_date: date | None = None
    headcount: int | None = None
    # Operational details the buyer entered at checkout. Without these the venue
    # learns about allergies and the on-the-day mobile only after the event —
    # the exact failure this product exists to prevent.
    po_number: str | None = None
    dietary: str | None = None
    on_the_day_contact: str | None = None
    created_at: str
    confirmed_at: str | None = None


class BookingListOut(Strict):
    bookings: list[BookingOut]


# ── Buyer dashboard ────────────────────────────────────────────────────────
class ActivityItem(Strict):
    at: str
    text: str
    kind: str


class DashboardOut(Strict):
    business_name: str
    buyer_name: str
    open_briefs: int
    quotes_ready: int
    confirmed_bookings: int
    committed_pence: int
    next_booking: BookingOut | None = None
    pipeline: dict[str, int]
    activity: list[ActivityItem]


# ── Admin ──────────────────────────────────────────────────────────────────
class VerificationRow(Strict):
    venue_id: str
    venue_name: str
    area: str
    verified: bool
    checks_passed: int
    checks_total: int
    submitted_at: str | None = None
    # Which checks passed, by key, so the UI can tick them off rather than
    # showing an opaque fraction.
    passed_checks: list[str] = Field(default_factory=list)


class AdminOut(Strict):
    briefs_this_week: int
    quotes_ready: int
    bookings_confirmed: int
    commission_pence: int
    verification_queue: list[VerificationRow]
    ledger: list[AdminLedgerRow]


class VerifyOut(Strict):
    venue_id: str
    verified: bool
    verified_at: str | None = None


__all__ = [name for name in dir() if name.endswith(("In", "Out", "Fields", "Body", "Row", "Item"))]
