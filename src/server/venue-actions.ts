'use server';

/**
 * Marketplace transaction actions — the write path for the ladder
 * brief → enquiry → quote → booking.
 *
 * Shape rules learned the hard way (see git history): every export of a
 * 'use server' module must be an async action taking FormData; results
 * travel as query params rendered by QueryBanner; `redirect()` throws
 * NEXT_REDIRECT, so it never sits inside try/catch — fallible work runs
 * in try, outcomes land in `let`s declared above, redirects happen after.
 *
 * Role checks (operator/concierge) live here — they're session/env
 * concepts. Data invariants (event ownership, ladder legality) live in
 * VenueService.
 */

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { parseMoneyToCents } from '@/core/money';
import { getApp } from './context';
import { readSession } from './session-cookie';
import { isConcierge, operatesVenue } from './roles';
import { ServiceError } from './service';

function str(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

function csvList(value: string): string[] {
  return value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 12);
}

/** UTC-day helper for default quote validity (service validates, never trusts). */
function plusDaysISO(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

function codeOf(error: unknown): string {
  return error instanceof ServiceError ? error.code : 'action_failed';
}

function revalidateMarketplace(): void {
  for (const p of ['/dashboard', '/events', '/console', '/admin', '/venues']) {
    revalidatePath(p);
  }
}

// ── organiser: event briefs ─────────────────────────────────────────────

export async function createEventAction(formData: FormData): Promise<void> {
  const session = await readSession();
  if (!session) redirect('/login?next=%2Fevents%2Fnew');

  const budgetRaw = str(formData, 'budget');
  const budgetCents = budgetRaw ? parseMoneyToCents(budgetRaw) : null;
  if (budgetRaw && budgetCents === null) {
    redirect('/events/new?error=bad_amount');
  }

  let eventId: string;
  try {
    const { service } = await getApp();
    const event = await service.createEvent({
      organiserEmail: session.email,
      company: session.company,
      name: str(formData, 'name'),
      description: str(formData, 'description') || null,
      dateFrom: str(formData, 'dateFrom'),
      dateTo: str(formData, 'dateTo') || null,
      headcount: Number(str(formData, 'headcount')),
      budgetCents,
      requirements: csvList(str(formData, 'requirements')),
    });
    eventId = event.id;
  } catch (error) {
    redirect(`/events/new?error=${codeOf(error)}`);
  }

  revalidateMarketplace();
  redirect(`/events/${eventId}?created=1`);
}

// ── organiser: enquiries ────────────────────────────────────────────────

export async function submitEnquiryAction(formData: FormData): Promise<void> {
  const venueId = str(formData, 'venueId');
  const session = await readSession();
  if (!session) {
    redirect(`/login?next=${encodeURIComponent(`/venues/${venueId}`)}`);
  }

  let errorCode: string | null = null;
  try {
    const { service } = await getApp();
    await service.submitEnquiry({
      eventId: str(formData, 'eventId'),
      venueId,
      message: str(formData, 'message') || null,
      actorEmail: session.email,
    });
  } catch (error) {
    errorCode = codeOf(error);
  }
  if (errorCode) {
    redirect(`/venues/${venueId}?error=${errorCode}`);
  }

  revalidateMarketplace();
  redirect(`/venues/${venueId}?enquiry=1`);
}

export async function withdrawEnquiryAction(formData: FormData): Promise<void> {
  const session = await readSession();
  if (!session) redirect('/login');
  const enquiryId = str(formData, 'enquiryId');

  let eventId = '';
  try {
    const { store, service } = await getApp();
    const enquiry = await store.getEnquiry(enquiryId);
    eventId = enquiry?.eventId ?? '';
    await service.withdrawEnquiry({ enquiryId, actorEmail: session.email });
  } catch (error) {
    redirect(`/events${eventId ? `/${eventId}` : ''}?error=${codeOf(error)}`);
  }

  revalidateMarketplace();
  redirect(`/events/${eventId}?withdrawn=1`);
}

// ── organiser: quote decisions ──────────────────────────────────────────

export async function acceptQuoteAction(formData: FormData): Promise<void> {
  const session = await readSession();
  if (!session) redirect('/login');
  const quoteId = str(formData, 'quoteId');

  let eventId = '';
  try {
    const { store, service } = await getApp();
    const quote = await store.getQuote(quoteId);
    const enquiry = quote ? await store.getEnquiry(quote.enquiryId) : null;
    eventId = enquiry?.eventId ?? '';
    await service.acceptQuote({ quoteId, actorEmail: session.email });
  } catch (error) {
    redirect(`/events${eventId ? `/${eventId}` : ''}?error=${codeOf(error)}`);
  }

  revalidateMarketplace();
  redirect(`/events/${eventId}?booked=1`);
}

export async function declineQuoteAction(formData: FormData): Promise<void> {
  const session = await readSession();
  if (!session) redirect('/login');
  const quoteId = str(formData, 'quoteId');

  let eventId = '';
  try {
    const { store, service } = await getApp();
    const quote = await store.getQuote(quoteId);
    const enquiry = quote ? await store.getEnquiry(quote.enquiryId) : null;
    eventId = enquiry?.eventId ?? '';
    await service.declineQuote({ quoteId, actorEmail: session.email });
  } catch (error) {
    redirect(`/events${eventId ? `/${eventId}` : ''}?error=${codeOf(error)}`);
  }

  revalidateMarketplace();
  redirect(`/events/${eventId}?declined=1`);
}

// ── venue operators / concierge: quotes ─────────────────────────────────

export async function sendQuoteAction(formData: FormData): Promise<void> {
  const session = await readSession();
  if (!session) redirect('/login?next=%2Fconsole');
  const enquiryId = str(formData, 'enquiryId');

  const { store, service, mode } = await getApp();
  const enquiry = await store.getEnquiry(enquiryId);
  if (!enquiry) redirect('/console?error=enquiry_not_found');
  const venue = await store.getVenue(enquiry.venueId);
  const venueParam = venue ? `venue=${venue.id}` : '';
  if (!operatesVenue(session.email, venue?.operatorEmail ?? null, mode)) {
    redirect(`/console?${venueParam ? `&${venueParam}` : ''}error=forbidden`);
  }

  const priceRaw = str(formData, 'price');
  const priceCents = parseMoneyToCents(priceRaw);
  if (priceCents === null || priceCents <= 0) {
    redirect(`/console?${venueParam ? `&${venueParam}` : ''}error=bad_amount`);
  }

  try {
    await service.sendQuote({
      enquiryId,
      priceCents,
      validUntil: str(formData, 'validUntil') || plusDaysISO(30),
      inclusions: str(formData, 'inclusions') || null,
      notes: str(formData, 'notes') || null,
    });
  } catch (error) {
    redirect(`/console?${venueParam ? `&${venueParam}` : ''}error=${codeOf(error)}`);
  }

  revalidateMarketplace();
  redirect(`/console?${venueParam ? `&${venueParam}` : ''}quoted=1`);
}

export async function cancelBookingAction(formData: FormData): Promise<void> {
  const session = await readSession();
  if (!session) redirect('/login?next=%2Fconsole');
  const bookingId = str(formData, 'bookingId');

  const { store, service, mode } = await getApp();
  const booking = await store.getBooking(bookingId);
  if (!booking) redirect('/console?error=booking_not_found');
  const venue = await store.getVenue(booking.venueId);
  if (!operatesVenue(session.email, venue?.operatorEmail ?? null, mode)) {
    redirect(`/console?venue=${booking.venueId}&error=forbidden`);
  }

  try {
    await service.cancelBooking({ bookingId });
  } catch (error) {
    redirect(`/console?venue=${booking.venueId}&error=${codeOf(error)}`);
  }

  revalidateMarketplace();
  redirect(`/console?venue=${booking.venueId}&cancelled=1`);
}

// ── concierge: supply ───────────────────────────────────────────────────

export async function addVenueAction(formData: FormData): Promise<void> {
  const session = await readSession();
  if (!session) redirect('/login?next=%2Fadmin');
  const { mode } = await getApp();
  if (!isConcierge(session.email, mode)) {
    redirect('/admin?error=forbidden');
  }

  const dayRateRaw = str(formData, 'dayRate');
  const dayRateCents = parseMoneyToCents(dayRateRaw);
  if (dayRateCents === null || dayRateCents < 0) {
    redirect('/admin?error=bad_amount');
  }

  const kindRaw = str(formData, 'kind');
  const kind = (
    ['hotel', 'conference_centre', 'restaurant', 'coworking', 'gallery', 'warehouse'] as const
  ).includes(kindRaw as never)
    ? (kindRaw as 'hotel')
    : 'conference_centre';

  try {
    const { service } = await getApp();
    await service.addVenue({
      name: str(formData, 'name'),
      kind,
      area: str(formData, 'area'),
      address: str(formData, 'address'),
      capacityTheatre: Number(str(formData, 'capacityTheatre')) || 0,
      capacityClassroom: Number(str(formData, 'capacityClassroom')) || 0,
      capacityStanding: Number(str(formData, 'capacityStanding')) || 0,
      dayRateCents,
      facilities: csvList(str(formData, 'facilities')),
      description: str(formData, 'description'),
      contactEmail: str(formData, 'contactEmail'),
      operatorEmail: str(formData, 'operatorEmail') || null,
    });
  } catch (error) {
    redirect(`/admin?error=${codeOf(error)}`);
  }

  revalidateMarketplace();
  redirect('/admin?venue=created');
}