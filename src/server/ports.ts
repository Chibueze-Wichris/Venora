/**
 * THE SEAMS — every external dependency crosses exactly one of these ports.
 *
 * Per docs/protocol/DEEPENING.md: one adapter means a hypothetical seam,
 * two means a real one. The marketplace store has two justified adapters
 * (Supabase production + Memory dev/test). Ports are async and I/O-shaped;
 * `src/core` never sees them — domain logic stays pure.
 *
 * CRUD-shaped by design (same discipline as the pre-pivot VenoraStore):
 * aggregates only, no join-optimised methods — read-optimised views live
 * in VenueService.
 */

import type {
  Booking,
  BookingStatus,
  Enquiry,
  EnquiryStatus,
  EventBrief,
  EventStatus,
  NewBooking,
  NewEnquiry,
  NewEvent,
  NewQuote,
  NewVenue,
  Quote,
  QuoteStatus,
  Venue,
  VenueKind,
  VenueStatus,
} from '@/core/types';

// ── Patches (all fields optional; undefined = leave unchanged) ─────────

export interface VenuePatch {
  name?: string;
  kind?: VenueKind;
  area?: string;
  address?: string;
  capacityTheatre?: number;
  capacityClassroom?: number;
  capacityStanding?: number;
  dayRateCents?: number;
  facilities?: string[];
  description?: string;
  contactEmail?: string;
  operatorEmail?: string | null;
  status?: VenueStatus;
}

export interface EventPatch {
  name?: string;
  description?: string | null;
  dateFrom?: string;
  dateTo?: string | null;
  headcount?: number;
  budgetCents?: number | null;
  requirements?: string[];
  status?: EventStatus;
}

export interface EnquiryPatch {
  status?: EnquiryStatus;
  message?: string | null;
}

export interface QuotePatch {
  priceCents?: number;
  inclusions?: string | null;
  validUntil?: string;
  notes?: string | null;
  status?: QuoteStatus;
}

export interface BookingPatch {
  dateFrom?: string;
  dateTo?: string | null;
  headcount?: number;
  priceCents?: number;
  status?: BookingStatus;
}

// ── Read filters ────────────────────────────────────────────────────────

export interface EnquiryFilter {
  eventId?: string;
  venueId?: string;
}

export interface QuoteFilter {
  enquiryId?: string;
  venueId?: string;
}

export interface BookingFilter {
  venueId?: string;
  eventId?: string;
}

// ── The data seam ───────────────────────────────────────────────────────
// Adapters: SupabaseMarketplace (production) · MemoryStore (dev/test).

export interface MarketplaceStore {
  listVenues(): Promise<Venue[]>;
  getVenue(id: string): Promise<Venue | null>;
  createVenue(input: NewVenue): Promise<Venue>;
  updateVenue(id: string, patch: VenuePatch): Promise<Venue | null>;

  listEvents(organiserEmail?: string): Promise<EventBrief[]>;
  getEvent(id: string): Promise<EventBrief | null>;
  createEvent(input: NewEvent): Promise<EventBrief>;
  updateEvent(id: string, patch: EventPatch): Promise<EventBrief | null>;

  listEnquiries(filter?: EnquiryFilter): Promise<Enquiry[]>;
  getEnquiry(id: string): Promise<Enquiry | null>;
  createEnquiry(input: NewEnquiry): Promise<Enquiry>;
  updateEnquiry(id: string, patch: EnquiryPatch): Promise<Enquiry | null>;

  listQuotes(filter?: QuoteFilter): Promise<Quote[]>;
  getQuote(id: string): Promise<Quote | null>;
  createQuote(input: NewQuote): Promise<Quote>;
  updateQuote(id: string, patch: QuotePatch): Promise<Quote | null>;

  listBookings(filter?: BookingFilter): Promise<Booking[]>;
  getBooking(id: string): Promise<Booking | null>;
  createBooking(input: NewBooking): Promise<Booking>;
  updateBooking(id: string, patch: BookingPatch): Promise<Booking | null>;
}