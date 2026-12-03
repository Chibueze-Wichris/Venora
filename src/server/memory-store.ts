/**
 * MarketplaceStore adapter — in-memory with optional JSON-file persistence.
 *
 * DEEPENING.md category 2 (local-substitutable): this is the dev/test
 * substitute for Supabase. It powers the sandbox live preview and every
 * service test. All logic lives behind the port; swapping to the
 * Supabase adapter changes nothing above it.
 */

import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import type {
  Booking,
  Enquiry,
  EventBrief,
  NewBooking,
  NewEnquiry,
  NewEvent,
  NewQuote,
  NewVenue,
  Quote,
  Venue,
} from '@/core/types';
import type {
  BookingFilter,
  BookingPatch,
  EnquiryFilter,
  EnquiryPatch,
  EventPatch,
  MarketplaceStore,
  QuoteFilter,
  QuotePatch,
  VenuePatch,
} from './ports';

interface Snapshot {
  venues: Venue[];
  events: EventBrief[];
  enquiries: Enquiry[];
  quotes: Quote[];
  bookings: Booking[];
}

export interface MemoryStoreOptions {
  /** JSON file to persist to. Omit/null for a purely ephemeral store. */
  persistPath?: string | null;
}

function byNewest<T extends { createdAt: string }>(list: T[]): T[] {
  return [...list].sort((a, b) => (a.createdAt === b.createdAt ? 0 : a.createdAt < b.createdAt ? 1 : -1));
}

export class MemoryStore implements MarketplaceStore {
  private venues = new Map<string, Venue>();
  private events = new Map<string, EventBrief>();
  private enquiries = new Map<string, Enquiry>();
  private quotes = new Map<string, Quote>();
  private bookings = new Map<string, Booking>();
  private persistPath: string | null;

  constructor(options: MemoryStoreOptions = {}) {
    this.persistPath = options.persistPath ?? null;
    this.load();
  }

  // ── persistence ──────────────────────────────────────────────────────

  private load(): void {
    if (!this.persistPath || !existsSync(this.persistPath)) return;
    try {
      const raw = JSON.parse(readFileSync(this.persistPath, 'utf8')) as Partial<Snapshot>;
      for (const v of raw.venues ?? []) this.venues.set(v.id, v);
      for (const e of raw.events ?? []) this.events.set(e.id, e);
      for (const n of raw.enquiries ?? []) this.enquiries.set(n.id, n);
      for (const q of raw.quotes ?? []) this.quotes.set(q.id, q);
      for (const b of raw.bookings ?? []) this.bookings.set(b.id, b);
    } catch {
      // Corrupt local dev data: start clean rather than crash the app.
    }
  }

  private save(): void {
    if (!this.persistPath) return;
    const snapshot: Snapshot = {
      venues: [...this.venues.values()],
      events: [...this.events.values()],
      enquiries: [...this.enquiries.values()],
      quotes: [...this.quotes.values()],
      bookings: [...this.bookings.values()],
    };
    mkdirSync(dirname(this.persistPath), { recursive: true });
    writeFileSync(this.persistPath, JSON.stringify(snapshot, null, 2));
  }

  /** Wipe all state (tests). */
  reset(): void {
    this.venues.clear();
    this.events.clear();
    this.enquiries.clear();
    this.quotes.clear();
    this.bookings.clear();
  }

  // ── venues ───────────────────────────────────────────────────────────

  async listVenues(): Promise<Venue[]> {
    return byNewest([...this.venues.values()]);
  }

  async getVenue(id: string): Promise<Venue | null> {
    return this.venues.get(id) ?? null;
  }

  async createVenue(input: NewVenue): Promise<Venue> {
    const venue: Venue = {
      id: randomUUID(),
      name: input.name.trim(),
      kind: input.kind,
      area: input.area.trim(),
      address: input.address.trim(),
      capacityTheatre: input.capacityTheatre,
      capacityClassroom: input.capacityClassroom,
      capacityStanding: input.capacityStanding,
      dayRateCents: input.dayRateCents,
      facilities: input.facilities,
      description: input.description.trim(),
      contactEmail: input.contactEmail.trim(),
      operatorEmail: input.operatorEmail?.trim() || null,
      status: input.status ?? 'live',
      createdAt: new Date().toISOString(),
    };
    this.venues.set(venue.id, venue);
    this.save();
    return venue;
  }

  async updateVenue(id: string, patch: VenuePatch): Promise<Venue | null> {
    const venue = this.venues.get(id);
    if (!venue) return null;
    const next = { ...venue, ...patch } as Venue;
    this.venues.set(id, next);
    this.save();
    return next;
  }

  // ── events ───────────────────────────────────────────────────────────

  async listEvents(organiserEmail?: string): Promise<EventBrief[]> {
    const all = [...this.events.values()].filter(
      (e) => !organiserEmail || e.organiserEmail === organiserEmail,
    );
    return byNewest(all);
  }

  async getEvent(id: string): Promise<EventBrief | null> {
    return this.events.get(id) ?? null;
  }

  async createEvent(input: NewEvent): Promise<EventBrief> {
    const event: EventBrief = {
      id: randomUUID(),
      organiserEmail: input.organiserEmail.trim().toLowerCase(),
      company: input.company?.trim() || null,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      dateFrom: input.dateFrom,
      dateTo: input.dateTo ?? null,
      headcount: input.headcount,
      budgetCents: input.budgetCents ?? null,
      requirements: input.requirements ?? [],
      status: input.status ?? 'sourcing',
      createdAt: new Date().toISOString(),
    };
    this.events.set(event.id, event);
    this.save();
    return event;
  }

  async updateEvent(id: string, patch: EventPatch): Promise<EventBrief | null> {
    const event = this.events.get(id);
    if (!event) return null;
    const next = { ...event, ...patch } as EventBrief;
    this.events.set(id, next);
    this.save();
    return next;
  }

  // ── enquiries ────────────────────────────────────────────────────────

  async listEnquiries(filter: EnquiryFilter = {}): Promise<Enquiry[]> {
    const all = [...this.enquiries.values()].filter((n) => {
      if (filter.eventId && n.eventId !== filter.eventId) return false;
      if (filter.venueId && n.venueId !== filter.venueId) return false;
      return true;
    });
    return byNewest(all);
  }

  async getEnquiry(id: string): Promise<Enquiry | null> {
    return this.enquiries.get(id) ?? null;
  }

  async createEnquiry(input: NewEnquiry): Promise<Enquiry> {
    const enquiry: Enquiry = {
      id: randomUUID(),
      eventId: input.eventId,
      venueId: input.venueId,
      message: input.message?.trim() || null,
      status: 'sent',
      createdAt: new Date().toISOString(),
    };
    this.enquiries.set(enquiry.id, enquiry);
    this.save();
    return enquiry;
  }

  async updateEnquiry(id: string, patch: EnquiryPatch): Promise<Enquiry | null> {
    const enquiry = this.enquiries.get(id);
    if (!enquiry) return null;
    const next = { ...enquiry, ...patch } as Enquiry;
    this.enquiries.set(id, next);
    this.save();
    return next;
  }

  // ── quotes ───────────────────────────────────────────────────────────

  async listQuotes(filter: QuoteFilter = {}): Promise<Quote[]> {
    const all = [...this.quotes.values()].filter((q) => {
      if (filter.enquiryId && q.enquiryId !== filter.enquiryId) return false;
      if (filter.venueId && q.venueId !== filter.venueId) return false;
      return true;
    });
    return byNewest(all);
  }

  async getQuote(id: string): Promise<Quote | null> {
    return this.quotes.get(id) ?? null;
  }

  async createQuote(input: NewQuote): Promise<Quote> {
    const quote: Quote = {
      id: randomUUID(),
      enquiryId: input.enquiryId,
      venueId: input.venueId,
      priceCents: input.priceCents,
      inclusions: input.inclusions?.trim() || null,
      validUntil: input.validUntil,
      notes: input.notes?.trim() || null,
      status: input.status ?? 'sent',
      createdAt: new Date().toISOString(),
    };
    this.quotes.set(quote.id, quote);
    this.save();
    return quote;
  }

  async updateQuote(id: string, patch: QuotePatch): Promise<Quote | null> {
    const quote = this.quotes.get(id);
    if (!quote) return null;
    const next = { ...quote, ...patch } as Quote;
    this.quotes.set(id, next);
    this.save();
    return next;
  }

  // ── bookings ─────────────────────────────────────────────────────────

  async listBookings(filter: BookingFilter = {}): Promise<Booking[]> {
    const all = [...this.bookings.values()].filter((b) => {
      if (filter.venueId && b.venueId !== filter.venueId) return false;
      if (filter.eventId && b.eventId !== filter.eventId) return false;
      return true;
    });
    return byNewest(all);
  }

  async getBooking(id: string): Promise<Booking | null> {
    return this.bookings.get(id) ?? null;
  }

  async createBooking(input: NewBooking): Promise<Booking> {
    const booking: Booking = {
      id: randomUUID(),
      eventId: input.eventId,
      venueId: input.venueId,
      enquiryId: input.enquiryId,
      quoteId: input.quoteId,
      dateFrom: input.dateFrom,
      dateTo: input.dateTo ?? null,
      headcount: input.headcount,
      priceCents: input.priceCents,
      status: input.status ?? 'confirmed',
      createdAt: new Date().toISOString(),
    };
    this.bookings.set(booking.id, booking);
    this.save();
    return booking;
  }

  async updateBooking(id: string, patch: BookingPatch): Promise<Booking | null> {
    const booking = this.bookings.get(id);
    if (!booking) return null;
    const next = { ...booking, ...patch } as Booking;
    this.bookings.set(id, next);
    this.save();
    return next;
  }
}