/**
 * VENORA domain types — the intelligent venue procurement & management
 * platform (PLAN §11). Three connected surfaces share one data model:
 *
 *   marketplace   venues, curated supply (concierge-created)
 *   sourcing      event briefs → enquiries → quotations → bookings
 *   operations    the venue console runs enquiries/quotes/bookings
 *
 * Money is integer pence everywhere (AGENTS.md §7); dates are `yyyy-mm-dd`
 * ISO strings compared as UTC day counts. Statuses are small closed
 * ladders encoded in `core/booking.ts` — never ad-hoc strings.
 */

// ── Venues (marketplace supply) ────────────────────────────────────────

export type VenueKind =
  | 'hotel'
  | 'conference_centre'
  | 'restaurant'
  | 'coworking'
  | 'gallery'
  | 'warehouse';

export type VenueStatus = 'live' | 'pending' | 'archived';

export interface Venue {
  id: string;
  name: string;
  kind: VenueKind;
  /** Manchester district / neighbourhood — the launch market. */
  area: string;
  address: string;
  capacityTheatre: number;
  capacityClassroom: number;
  capacityStanding: number;
  /** Indicative day rate in integer pence. */
  dayRateCents: number;
  facilities: string[];
  description: string;
  contactEmail: string;
  /** Links the venue to an operator identity for the venue console. */
  operatorEmail: string | null;
  status: VenueStatus;
  createdAt: string;
}

export interface NewVenue {
  name: string;
  kind: VenueKind;
  area: string;
  address: string;
  capacityTheatre: number;
  capacityClassroom: number;
  capacityStanding: number;
  dayRateCents: number;
  facilities: string[];
  description: string;
  contactEmail: string;
  operatorEmail?: string | null;
  status?: VenueStatus;
}

// ── Event briefs (the organiser's sourcing request) ────────────────────

export type EventStatus = 'draft' | 'sourcing' | 'awarded' | 'closed';

export interface EventBrief {
  id: string;
  /** Session email of the organiser who owns the brief. */
  organiserEmail: string;
  company: string | null;
  name: string;
  description: string | null;
  /** Preferred window; `dateTo` may be null (single day) or equal `dateFrom`. */
  dateFrom: string;
  dateTo: string | null;
  headcount: number;
  budgetCents: number | null;
  /** Free-text requirements: 'projector', 'catering', 'accessible', … */
  requirements: string[];
  status: EventStatus;
  createdAt: string;
}

export interface NewEvent {
  organiserEmail: string;
  company?: string | null;
  name: string;
  description?: string | null;
  dateFrom: string;
  dateTo?: string | null;
  headcount: number;
  budgetCents?: number | null;
  requirements?: string[];
  status?: EventStatus;
}

// ── Enquiries / quotations / bookings (the transaction ladder) ─────────

export type EnquiryStatus =
  | 'sent'
  | 'quoted'
  | 'booked'
  | 'declined'
  | 'withdrawn';

export interface Enquiry {
  id: string;
  eventId: string;
  venueId: string;
  message: string | null;
  status: EnquiryStatus;
  createdAt: string;
}

export interface NewEnquiry {
  eventId: string;
  venueId: string;
  message?: string | null;
}

export type QuoteStatus =
  | 'draft'
  | 'sent'
  | 'accepted'
  | 'declined'
  | 'expired';

export interface Quote {
  id: string;
  enquiryId: string;
  venueId: string;
  /** Total price for the event window, integer pence. */
  priceCents: number;
  inclusions: string | null;
  /** Offer validity — past dates read as 'expired' (computed, never stored). */
  validUntil: string;
  notes: string | null;
  status: QuoteStatus;
  createdAt: string;
}

export interface NewQuote {
  enquiryId: string;
  venueId: string;
  priceCents: number;
  inclusions?: string | null;
  validUntil: string;
  notes?: string | null;
  status?: QuoteStatus;
}

export type BookingStatus = 'confirmed' | 'cancelled' | 'completed';

export interface Booking {
  id: string;
  eventId: string;
  venueId: string;
  enquiryId: string;
  quoteId: string;
  /** Snapshot of the winning terms at confirm time — the transaction
   *  record the future intelligence layer reads. */
  dateFrom: string;
  dateTo: string | null;
  headcount: number;
  priceCents: number;
  status: BookingStatus;
  createdAt: string;
}

export interface NewBooking {
  eventId: string;
  venueId: string;
  enquiryId: string;
  quoteId: string;
  dateFrom: string;
  dateTo?: string | null;
  headcount: number;
  priceCents: number;
  status?: BookingStatus;
}

// ── Display labels (single source for UI copy) ─────────────────────────

export const VENUE_KINDS: readonly VenueKind[] = [
  'hotel',
  'conference_centre',
  'restaurant',
  'coworking',
  'gallery',
  'warehouse',
] as const;

export const VENUE_KIND_LABELS: Record<VenueKind, string> = {
  hotel: 'Hotel',
  conference_centre: 'Conference centre',
  restaurant: 'Restaurant',
  coworking: 'Coworking',
  gallery: 'Gallery',
  warehouse: 'Warehouse',
};

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  draft: 'Draft',
  sourcing: 'Sourcing',
  awarded: 'Awarded',
  closed: 'Closed',
};

export const ENQUIRY_STATUS_LABELS: Record<EnquiryStatus, string> = {
  sent: 'Sent',
  quoted: 'Quoted',
  booked: 'Booked',
  declined: 'Declined',
  withdrawn: 'Withdrawn',
};

export const QUOTE_STATUS_LABELS: Record<QuoteStatus, string> = {
  draft: 'Draft',
  sent: 'Sent',
  accepted: 'Accepted',
  declined: 'Declined',
  expired: 'Expired',
};

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
  completed: 'Completed',
};