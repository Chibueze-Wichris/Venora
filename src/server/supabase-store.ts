/**
 * MarketplaceStore adapter — Supabase Postgres (production).
 *
 * Thin on purpose: row ⇄ domain mapping and nothing else. All product
 * logic lives in core + VenueService, so this adapter cannot drift from
 * the MemoryStore's semantics (DEEPENING.md: the deep module owns the
 * logic, the transport is injected).
 *
 * Auth: a single server-side secret key. RLS is enabled with zero policies
 * (supabase/migrations), so only this key — which never reaches the
 * browser — can read or write.
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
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

export function createSupabaseClient(url: string, secretKey: string): SupabaseClient {
  return createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// ── row shapes (snake_case, mirror supabase/migrations/0002) ───────────

interface VenueRow {
  id: string;
  name: string;
  kind: Venue['kind'];
  area: string;
  address: string;
  capacity_theatre: number;
  capacity_classroom: number;
  capacity_standing: number;
  day_rate_cents: number;
  facilities: string[];
  description: string;
  contact_email: string;
  operator_email: string | null;
  status: Venue['status'];
  created_at: string;
}

interface EventRow {
  id: string;
  organiser_email: string;
  company: string | null;
  name: string;
  description: string | null;
  date_from: string;
  date_to: string | null;
  headcount: number;
  budget_cents: number | null;
  requirements: string[];
  status: EventBrief['status'];
  created_at: string;
}

interface EnquiryRow {
  id: string;
  event_id: string;
  venue_id: string;
  message: string | null;
  status: Enquiry['status'];
  created_at: string;
}

interface QuoteRow {
  id: string;
  enquiry_id: string;
  venue_id: string;
  price_cents: number;
  inclusions: string | null;
  valid_until: string;
  notes: string | null;
  status: Quote['status'];
  created_at: string;
}

interface BookingRow {
  id: string;
  event_id: string;
  venue_id: string;
  enquiry_id: string;
  quote_id: string;
  date_from: string;
  date_to: string | null;
  headcount: number;
  price_cents: number;
  status: Booking['status'];
  created_at: string;
}

// ── row ⇄ domain ────────────────────────────────────────────────────────

const toVenue = (r: VenueRow): Venue => ({
  id: r.id,
  name: r.name,
  kind: r.kind,
  area: r.area,
  address: r.address,
  capacityTheatre: r.capacity_theatre,
  capacityClassroom: r.capacity_classroom,
  capacityStanding: r.capacity_standing,
  dayRateCents: r.day_rate_cents,
  facilities: r.facilities ?? [],
  description: r.description,
  contactEmail: r.contact_email,
  operatorEmail: r.operator_email,
  status: r.status,
  createdAt: r.created_at,
});

const toEvent = (r: EventRow): EventBrief => ({
  id: r.id,
  organiserEmail: r.organiser_email,
  company: r.company,
  name: r.name,
  description: r.description,
  dateFrom: r.date_from,
  dateTo: r.date_to,
  headcount: r.headcount,
  budgetCents: r.budget_cents,
  requirements: r.requirements ?? [],
  status: r.status,
  createdAt: r.created_at,
});

const toEnquiry = (r: EnquiryRow): Enquiry => ({
  id: r.id,
  eventId: r.event_id,
  venueId: r.venue_id,
  message: r.message,
  status: r.status,
  createdAt: r.created_at,
});

const toQuote = (r: QuoteRow): Quote => ({
  id: r.id,
  enquiryId: r.enquiry_id,
  venueId: r.venue_id,
  priceCents: r.price_cents,
  inclusions: r.inclusions,
  validUntil: r.valid_until,
  notes: r.notes,
  status: r.status,
  createdAt: r.created_at,
});

const toBooking = (r: BookingRow): Booking => ({
  id: r.id,
  eventId: r.event_id,
  venueId: r.venue_id,
  enquiryId: r.enquiry_id,
  quoteId: r.quote_id,
  dateFrom: r.date_from,
  dateTo: r.date_to,
  headcount: r.headcount,
  priceCents: r.price_cents,
  status: r.status,
  createdAt: r.created_at,
});

function unwrap(result: {
  data: unknown;
  error: { message: string } | null;
}): unknown {
  if (result.error) throw new Error(`supabase: ${result.error.message}`);
  if (result.data === null || result.data === undefined) {
    throw new Error('supabase: expected a row, got none');
  }
  return result.data;
}

/** camelCase patch keys → snake_case columns (single-level fields only). */
function toColumns<T extends object>(patch: T, map: Record<string, string>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    out[map[key] ?? key] = value;
  }
  return out;
}

const VENUE_COLUMNS: Record<string, string> = {
  name: 'name',
  kind: 'kind',
  area: 'area',
  address: 'address',
  capacityTheatre: 'capacity_theatre',
  capacityClassroom: 'capacity_classroom',
  capacityStanding: 'capacity_standing',
  dayRateCents: 'day_rate_cents',
  facilities: 'facilities',
  description: 'description',
  contactEmail: 'contact_email',
  operatorEmail: 'operator_email',
  status: 'status',
};

const EVENT_COLUMNS: Record<string, string> = {
  name: 'name',
  description: 'description',
  dateFrom: 'date_from',
  dateTo: 'date_to',
  headcount: 'headcount',
  budgetCents: 'budget_cents',
  requirements: 'requirements',
  status: 'status',
};

const ENQUIRY_COLUMNS: Record<string, string> = {
  status: 'status',
  message: 'message',
};

const QUOTE_COLUMNS: Record<string, string> = {
  priceCents: 'price_cents',
  inclusions: 'inclusions',
  validUntil: 'valid_until',
  notes: 'notes',
  status: 'status',
};

const BOOKING_COLUMNS: Record<string, string> = {
  dateFrom: 'date_from',
  dateTo: 'date_to',
  headcount: 'headcount',
  priceCents: 'price_cents',
  status: 'status',
};

export interface SupabaseMarketplaceOptions {
  client: SupabaseClient;
}

export class SupabaseMarketplace implements MarketplaceStore {
  private client: SupabaseClient;

  constructor(options: SupabaseMarketplaceOptions) {
    this.client = options.client;
  }

  // ── venues ───────────────────────────────────────────────────────────

  async listVenues(): Promise<Venue[]> {
    const { data, error } = await this.client
      .from('venues')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new Error(`supabase: ${error.message}`);
    return (data as VenueRow[]).map(toVenue);
  }

  async getVenue(id: string): Promise<Venue | null> {
    const { data, error } = await this.client
      .from('venues')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(`supabase: ${error.message}`);
    return data ? toVenue(data as VenueRow) : null;
  }

  async createVenue(input: NewVenue): Promise<Venue> {
    const row = unwrap(
      await this.client
        .from('venues')
        .insert({
          name: input.name.trim(),
          kind: input.kind,
          area: input.area.trim(),
          address: input.address.trim(),
          capacity_theatre: input.capacityTheatre,
          capacity_classroom: input.capacityClassroom,
          capacity_standing: input.capacityStanding,
          day_rate_cents: input.dayRateCents,
          facilities: input.facilities,
          description: input.description.trim(),
          contact_email: input.contactEmail.trim(),
          operator_email: input.operatorEmail?.trim() || null,
          status: input.status ?? 'live',
        })
        .select('*')
        .single(),
    );
    return toVenue(row as VenueRow);
  }

  async updateVenue(id: string, patch: VenuePatch): Promise<Venue | null> {
    const { data, error } = await this.client
      .from('venues')
      .update(toColumns(patch, VENUE_COLUMNS))
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw new Error(`supabase: ${error.message}`);
    return data ? toVenue(data as VenueRow) : null;
  }

  // ── events ───────────────────────────────────────────────────────────

  async listEvents(organiserEmail?: string): Promise<EventBrief[]> {
    let query = this.client.from('events').select('*').order('created_at', { ascending: false });
    if (organiserEmail) query = query.eq('organiser_email', organiserEmail.toLowerCase());
    const { data, error } = await query;
    if (error) throw new Error(`supabase: ${error.message}`);
    return (data as EventRow[]).map(toEvent);
  }

  async getEvent(id: string): Promise<EventBrief | null> {
    const { data, error } = await this.client
      .from('events')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(`supabase: ${error.message}`);
    return data ? toEvent(data as EventRow) : null;
  }

  async createEvent(input: NewEvent): Promise<EventBrief> {
    const row = unwrap(
      await this.client
        .from('events')
        .insert({
          organiser_email: input.organiserEmail.trim().toLowerCase(),
          company: input.company?.trim() || null,
          name: input.name.trim(),
          description: input.description?.trim() || null,
          date_from: input.dateFrom,
          date_to: input.dateTo ?? null,
          headcount: input.headcount,
          budget_cents: input.budgetCents ?? null,
          requirements: input.requirements ?? [],
          status: input.status ?? 'sourcing',
        })
        .select('*')
        .single(),
    );
    return toEvent(row as EventRow);
  }

  async updateEvent(id: string, patch: EventPatch): Promise<EventBrief | null> {
    const { data, error } = await this.client
      .from('events')
      .update(toColumns(patch, EVENT_COLUMNS))
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw new Error(`supabase: ${error.message}`);
    return data ? toEvent(data as EventRow) : null;
  }

  // ── enquiries ────────────────────────────────────────────────────────

  async listEnquiries(filter: EnquiryFilter = {}): Promise<Enquiry[]> {
    let query = this.client.from('enquiries').select('*').order('created_at', { ascending: false });
    if (filter.eventId) query = query.eq('event_id', filter.eventId);
    if (filter.venueId) query = query.eq('venue_id', filter.venueId);
    const { data, error } = await query;
    if (error) throw new Error(`supabase: ${error.message}`);
    return (data as EnquiryRow[]).map(toEnquiry);
  }

  async getEnquiry(id: string): Promise<Enquiry | null> {
    const { data, error } = await this.client
      .from('enquiries')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(`supabase: ${error.message}`);
    return data ? toEnquiry(data as EnquiryRow) : null;
  }

  async createEnquiry(input: NewEnquiry): Promise<Enquiry> {
    const row = unwrap(
      await this.client
        .from('enquiries')
        .insert({
          event_id: input.eventId,
          venue_id: input.venueId,
          message: input.message?.trim() || null,
          status: 'sent',
        })
        .select('*')
        .single(),
    );
    return toEnquiry(row as EnquiryRow);
  }

  async updateEnquiry(id: string, patch: EnquiryPatch): Promise<Enquiry | null> {
    const { data, error } = await this.client
      .from('enquiries')
      .update(toColumns(patch, ENQUIRY_COLUMNS))
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw new Error(`supabase: ${error.message}`);
    return data ? toEnquiry(data as EnquiryRow) : null;
  }

  // ── quotes ───────────────────────────────────────────────────────────

  async listQuotes(filter: QuoteFilter = {}): Promise<Quote[]> {
    let query = this.client.from('quotes').select('*').order('created_at', { ascending: false });
    if (filter.enquiryId) query = query.eq('enquiry_id', filter.enquiryId);
    if (filter.venueId) query = query.eq('venue_id', filter.venueId);
    const { data, error } = await query;
    if (error) throw new Error(`supabase: ${error.message}`);
    return (data as QuoteRow[]).map(toQuote);
  }

  async getQuote(id: string): Promise<Quote | null> {
    const { data, error } = await this.client
      .from('quotes')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(`supabase: ${error.message}`);
    return data ? toQuote(data as QuoteRow) : null;
  }

  async createQuote(input: NewQuote): Promise<Quote> {
    const row = unwrap(
      await this.client
        .from('quotes')
        .insert({
          enquiry_id: input.enquiryId,
          venue_id: input.venueId,
          price_cents: input.priceCents,
          inclusions: input.inclusions?.trim() || null,
          valid_until: input.validUntil,
          notes: input.notes?.trim() || null,
          status: input.status ?? 'sent',
        })
        .select('*')
        .single(),
    );
    return toQuote(row as QuoteRow);
  }

  async updateQuote(id: string, patch: QuotePatch): Promise<Quote | null> {
    const { data, error } = await this.client
      .from('quotes')
      .update(toColumns(patch, QUOTE_COLUMNS))
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw new Error(`supabase: ${error.message}`);
    return data ? toQuote(data as QuoteRow) : null;
  }

  // ── bookings ─────────────────────────────────────────────────────────

  async listBookings(filter: BookingFilter = {}): Promise<Booking[]> {
    let query = this.client.from('bookings').select('*').order('created_at', { ascending: false });
    if (filter.venueId) query = query.eq('venue_id', filter.venueId);
    if (filter.eventId) query = query.eq('event_id', filter.eventId);
    const { data, error } = await query;
    if (error) throw new Error(`supabase: ${error.message}`);
    return (data as BookingRow[]).map(toBooking);
  }

  async getBooking(id: string): Promise<Booking | null> {
    const { data, error } = await this.client
      .from('bookings')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(`supabase: ${error.message}`);
    return data ? toBooking(data as BookingRow) : null;
  }

  async createBooking(input: NewBooking): Promise<Booking> {
    const row = unwrap(
      await this.client
        .from('bookings')
        .insert({
          event_id: input.eventId,
          venue_id: input.venueId,
          enquiry_id: input.enquiryId,
          quote_id: input.quoteId,
          date_from: input.dateFrom,
          date_to: input.dateTo ?? null,
          headcount: input.headcount,
          price_cents: input.priceCents,
          status: input.status ?? 'confirmed',
        })
        .select('*')
        .single(),
    );
    return toBooking(row as BookingRow);
  }

  async updateBooking(id: string, patch: BookingPatch): Promise<Booking | null> {
    const { data, error } = await this.client
      .from('bookings')
      .update(toColumns(patch, BOOKING_COLUMNS))
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw new Error(`supabase: ${error.message}`);
    return data ? toBooking(data as BookingRow) : null;
  }
}