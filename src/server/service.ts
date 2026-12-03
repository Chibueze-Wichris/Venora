/**
 * VenueService — the deep module. Owns the transaction ladder:
 *
 *   brief → enquiry → quotation → (one) accepted quote → booking
 *
 * Every status change flows through here and through the pure guards in
 * `core/booking.ts`; stores and adapters know nothing about the ladder.
 * Read-time derivations (quote expiry, dashboard aggregates) follow the
 * same discipline as the pre-pivot compliance engine: derived, never
 * stored, so state can't go stale between writes.
 *
 * Accepting a quote is the pivotal transaction and happens atomically in
 * `acceptQuote`: booking created (terms snapshotted), enquiry → booked,
 * sibling enquiries → declined, event → awarded.
 */

import {
  daysBetween,
  todayISO,
} from '@/core/dates';
import {
  canAcceptQuote,
  canSubmitEnquiry,
  canTransitionEnquiry,
  effectiveQuoteStatus,
  quoteIsExpired,
} from '@/core/booking';
import { filterVenues, sortVenues, type VenueFilter, type VenueSort } from '@/core/venues';
import type {
  Booking,
  Enquiry,
  EventBrief,
  NewEvent,
  NewVenue,
  Quote,
  Venue,
} from '@/core/types';
import type { MarketplaceStore } from './ports';

export class ServiceError extends Error {
  constructor(
    public readonly code: string,
    message?: string,
  ) {
    super(message ?? code);
    this.name = 'ServiceError';
  }
}

export interface VenueServiceDeps {
  store: MarketplaceStore;
  /** Injectable clock for tests; defaults to the real UTC day. */
  today?: () => string;
}

export interface EnquiryWithVenue {
  enquiry: Enquiry;
  venue: Venue | null;
  quotes: Quote[];
}

export interface EventWithEnquiries {
  event: EventBrief;
  enquiries: EnquiryWithVenue[];
}

export interface OrganiserDashboard {
  events: EventBrief[];
  enquiries: Enquiry[];
  /** Fresh sent quotes across the organiser's events — decisions pending. */
  openQuotes: Quote[];
  bookings: Booking[];
}

export class VenueService {
  private store: MarketplaceStore;
  private today: () => string;

  constructor(deps: VenueServiceDeps) {
    this.store = deps.store;
    this.today = deps.today ?? todayISO;
  }

  // ── marketplace reads ────────────────────────────────────────────────

  async directory(
    filter: VenueFilter = {},
    by: VenueSort = 'name',
  ): Promise<Venue[]> {
    const venues = await this.store.listVenues();
    return sortVenues(filterVenues(venues, filter), by);
  }

  async venue(id: string): Promise<Venue | null> {
    return this.store.getVenue(id);
  }

  // ── concierge supply writes ──────────────────────────────────────────

  async addVenue(input: NewVenue): Promise<Venue> {
    if (!input.name?.trim()) throw new ServiceError('name_required');
    if (input.dayRateCents < 0) throw new ServiceError('bad_rate');
    const rooms =
      input.capacityTheatre + input.capacityClassroom + input.capacityStanding;
    if (rooms <= 0) throw new ServiceError('capacity_required');
    return this.store.createVenue(input);
  }

  // ── event briefs ─────────────────────────────────────────────────────

  async createEvent(input: NewEvent): Promise<EventBrief> {
    const name = input.name?.trim() ?? '';
    if (!name) throw new ServiceError('name_required');
    if (!input.organiserEmail?.trim()) throw new ServiceError('no_session');
    if (!Number.isInteger(input.headcount) || input.headcount < 1) {
      throw new ServiceError('headcount_required');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dateFrom)) {
      throw new ServiceError('bad_dates');
    }
    if (
      input.dateTo &&
      daysBetween(input.dateFrom, input.dateTo) < 0
    ) {
      throw new ServiceError('bad_dates');
    }
    if (daysBetween(this.today(), input.dateFrom) < 0) {
      throw new ServiceError('event_in_past');
    }
    return this.store.createEvent({ ...input, name });
  }

  async organiserEvents(organiserEmail: string): Promise<EventBrief[]> {
    return this.store.listEvents(organiserEmail.toLowerCase());
  }

  // ── the ladder ───────────────────────────────────────────────────────

  async submitEnquiry(input: {
    eventId: string;
    venueId: string;
    message?: string | null;
    actorEmail?: string;
  }): Promise<Enquiry> {
    const event = await this.store.getEvent(input.eventId);
    if (!event) throw new ServiceError('event_not_found');
    this.assertOrganiser(event, input.actorEmail);
    const venue = await this.store.getVenue(input.venueId);
    if (!venue) throw new ServiceError('venue_not_found');

    const existing = await this.store.listEnquiries({ eventId: event.id });
    const guard = canSubmitEnquiry({
      event,
      venue,
      existing,
      today: this.today(),
    });
    if (!guard.ok) throw new ServiceError(guard.code);

    return this.store.createEnquiry({
      eventId: event.id,
      venueId: venue.id,
      message: input.message ?? null,
    });
  }

  async sendQuote(input: {
    enquiryId: string;
    priceCents: number;
    validUntil: string;
    inclusions?: string | null;
    notes?: string | null;
  }): Promise<{ quote: Quote; enquiry: Enquiry }> {
    const enquiry = await this.store.getEnquiry(input.enquiryId);
    if (!enquiry) throw new ServiceError('enquiry_not_found');
    if (enquiry.status !== 'sent') {
      throw new ServiceError('enquiry_not_quoteable');
    }
    if (!Number.isInteger(input.priceCents) || input.priceCents <= 0) {
      throw new ServiceError('bad_amount');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.validUntil)) {
      throw new ServiceError('bad_dates');
    }
    if (daysBetween(this.today(), input.validUntil) < 0) {
      throw new ServiceError('bad_dates');
    }

    const quote = await this.store.createQuote({
      enquiryId: enquiry.id,
      venueId: enquiry.venueId,
      priceCents: input.priceCents,
      inclusions: input.inclusions ?? null,
      validUntil: input.validUntil,
      notes: input.notes ?? null,
      status: 'sent',
    });
    const updated = await this.store.updateEnquiry(enquiry.id, {
      status: 'quoted',
    });
    return { quote, enquiry: updated ?? enquiry };
  }

  /**
   * The pivotal transaction: accept one quote → booking confirmed with
   * terms snapshotted, enquiry booked, siblings declined, event awarded.
   * `actorEmail` (when given) must own the event — ownership is a data
   * invariant, so it lives here rather than in the UI layer.
   */
  async acceptQuote(input: {
    quoteId: string;
    actorEmail?: string;
  }): Promise<{
    booking: Booking;
    enquiry: Enquiry;
    event: EventBrief;
    declinedSiblings: number;
  }> {
    const quote = await this.store.getQuote(input.quoteId);
    if (!quote) throw new ServiceError('quote_not_found');
    const enquiry = await this.store.getEnquiry(quote.enquiryId);
    if (!enquiry) throw new ServiceError('enquiry_not_found');
    const event = await this.store.getEvent(enquiry.eventId);
    if (!event) throw new ServiceError('event_not_found');
    this.assertOrganiser(event, input.actorEmail);

    if (quoteIsExpired(quote, this.today())) {
      throw new ServiceError('quote_expired');
    }
    if (!canAcceptQuote(quote, enquiry, this.today())) {
      throw new ServiceError('quote_not_acceptable');
    }

    const booking = await this.store.createBooking({
      eventId: event.id,
      venueId: quote.venueId,
      enquiryId: enquiry.id,
      quoteId: quote.id,
      dateFrom: event.dateFrom,
      dateTo: event.dateTo,
      headcount: event.headcount,
      priceCents: quote.priceCents,
      status: 'confirmed',
    });

    await this.store.updateEnquiry(enquiry.id, { status: 'booked' });
    await this.store.updateQuote(quote.id, { status: 'accepted' });

    // Siblings: everything else live on this event is politely declined.
    const siblings = (await this.store.listEnquiries({ eventId: event.id })).filter(
      (e) => e.id !== enquiry.id && canTransitionEnquiry(e.status, 'declined'),
    );
    for (const sibling of siblings) {
      await this.store.updateEnquiry(sibling.id, { status: 'declined' });
    }

    await this.store.updateEvent(event.id, { status: 'awarded' });

    return {
      booking,
      enquiry: (await this.store.getEnquiry(enquiry.id))!,
      event: (await this.store.getEvent(event.id))!,
      declinedSiblings: siblings.length,
    };
  }

  async declineQuote(input: {
    quoteId: string;
    actorEmail?: string;
  }): Promise<Quote> {
    const quote = await this.store.getQuote(input.quoteId);
    if (!quote) throw new ServiceError('quote_not_found');
    const ownerEvent = await this.store.getEvent(
      (await this.store.getEnquiry(quote.enquiryId))?.eventId ?? '',
    );
    if (ownerEvent) this.assertOrganiser(ownerEvent, input.actorEmail);
    const effective = effectiveQuoteStatus(quote, this.today());
    if (effective !== 'sent') throw new ServiceError('quote_not_declinable');

    const updated = await this.store.updateQuote(quote.id, {
      status: 'declined',
    });
    const enquiry = await this.store.getEnquiry(quote.enquiryId);
    if (enquiry && canTransitionEnquiry(enquiry.status, 'declined')) {
      await this.store.updateEnquiry(enquiry.id, { status: 'declined' });
    }
    return updated ?? quote;
  }

  async withdrawEnquiry(input: {
    enquiryId: string;
    actorEmail?: string;
  }): Promise<Enquiry> {
    const enquiry = await this.store.getEnquiry(input.enquiryId);
    if (!enquiry) throw new ServiceError('enquiry_not_found');
    const event = await this.store.getEvent(enquiry.eventId);
    if (event) this.assertOrganiser(event, input.actorEmail);
    if (!canTransitionEnquiry(enquiry.status, 'withdrawn')) {
      throw new ServiceError('not_withdrawable');
    }
    const updated = await this.store.updateEnquiry(enquiry.id, {
      status: 'withdrawn',
    });
    return updated ?? enquiry;
  }

  async cancelBooking(input: { bookingId: string }): Promise<Booking> {
    const booking = await this.store.getBooking(input.bookingId);
    if (!booking) throw new ServiceError('booking_not_found');
    if (booking.status !== 'confirmed') {
      throw new ServiceError('booking_not_cancellable');
    }
    const updated = await this.store.updateBooking(booking.id, {
      status: 'cancelled',
    });
    // The deal is off: the enquiry returns to the declined end of the ladder.
    const enquiry = await this.store.getEnquiry(booking.enquiryId);
    if (enquiry && canTransitionEnquiry(enquiry.status, 'declined')) {
      await this.store.updateEnquiry(enquiry.id, { status: 'declined' });
    }
    return updated ?? booking;
  }

  private assertOrganiser(
    event: EventBrief,
    actorEmail: string | undefined,
  ): void {
    if (!actorEmail) return;
    if (event.organiserEmail.toLowerCase() !== actorEmail.toLowerCase()) {
      throw new ServiceError('forbidden');
    }
  }

  // ── read-optimised views (the reason the service exists) ────────────

  async enquiriesForEvent(eventId: string): Promise<EnquiryWithVenue[]> {
    const enquiries = await this.store.listEnquiries({ eventId });
    const quotes = await this.store.listQuotes();
    const out: EnquiryWithVenue[] = [];
    for (const enquiry of enquiries) {
      out.push({
        enquiry,
        venue: await this.store.getVenue(enquiry.venueId),
        quotes: quotes.filter((q) => q.enquiryId === enquiry.id),
      });
    }
    return out;
  }

  async organiserDashboard(organiserEmail: string): Promise<OrganiserDashboard> {
    const events = await this.store.listEvents(organiserEmail.toLowerCase());
    const eventIds = new Set(events.map((e) => e.id));
    const allEnquiries = await this.store.listEnquiries();
    const enquiries = allEnquiries.filter((n) => eventIds.has(n.eventId));
    const allQuotes = await this.store.listQuotes();
    const enquiryIds = new Set(enquiries.map((n) => n.id));
    const today = this.today();
    const openQuotes = allQuotes.filter(
      (q) =>
        enquiryIds.has(q.enquiryId) && effectiveQuoteStatus(q, today) === 'sent',
    );
    const allBookings = await this.store.listBookings();
    const bookings = allBookings.filter(
      (b) => eventIds.has(b.eventId) && b.status === 'confirmed',
    );
    return { events, enquiries, openQuotes, bookings };
  }

  async consoleForVenue(venueId: string): Promise<{
    venue: Venue | null;
    enquiries: (EnquiryWithVenue & { event: EventBrief | null })[];
    bookings: Booking[];
  }> {
    const venue = await this.store.getVenue(venueId);
    const enquiries = await this.store.listEnquiries({ venueId });
    const quotes = await this.store.listQuotes({ venueId });
    const enriched: (EnquiryWithVenue & { event: EventBrief | null })[] = [];
    for (const enquiry of enquiries) {
      enriched.push({
        enquiry,
        venue,
        event: await this.store.getEvent(enquiry.eventId),
        quotes: quotes.filter((q) => q.enquiryId === enquiry.id),
      });
    }
    const bookings = await this.store.listBookings({ venueId });
    return { venue, enquiries: enriched, bookings };
  }

  async conciergeQueue(): Promise<{
    venues: Venue[];
    events: EventBrief[];
    enquiries: Enquiry[];
    quotes: Quote[];
    bookings: Booking[];
  }> {
    const [venues, events, enquiries, quotes, bookings] = await Promise.all([
      this.store.listVenues(),
      this.store.listEvents(),
      this.store.listEnquiries(),
      this.store.listQuotes(),
      this.store.listBookings(),
    ]);
    return { venues, events, enquiries, quotes, bookings };
  }
}