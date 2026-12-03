/**
 * The transaction ladder — pure lifecycle logic for sourcing.
 *
 *   event brief → enquiries → quotations → one accepted quote → booking
 *
 * Design-it-twice outcome (PLAN §11): statuses are a small closed ladder
 * (this module is the single source of truth), and quote expiry is
 * COMPUTED AT READ TIME from `validUntil` — never a cron, never a stored
 * transition. That mirrors the compliance engine's read-time discipline
 * from the pre-pivot product: state that can go stale is derived, not
 * written.
 *
 * Every function here is total and side-effect free. `today` is always a
 * parameter — the core never reads the clock.
 */

import { daysBetween } from './dates';
import type {
  Enquiry,
  EnquiryStatus,
  EventBrief,
  Quote,
  QuoteStatus,
  Venue,
} from './types';
import { venueFitsHeadcount } from './venues';

// ── Enquiry ladder ──────────────────────────────────────────────────────
//
//   sent ──→ quoted ──→ booked ──→ declined   (booking cancelled)
//     │         │  │
//     │         │  └──→ withdrawn
//     └──→ declined  (event awarded elsewhere — "no longer pursued")
//
// `booked` is set atomically with booking creation (see VenueService);
// there is no separate "accepted" state — acceptance IS the booking.
// `sent → declined` exists so awarding an event can close every live
// sibling enquiry, not just the quoted ones.

export const ENQUIRY_TRANSITIONS: Record<EnquiryStatus, readonly EnquiryStatus[]> = {
  sent: ['quoted', 'declined', 'withdrawn'],
  quoted: ['booked', 'declined', 'withdrawn'],
  booked: ['declined'],
  declined: [],
  withdrawn: [],
};

export function canTransitionEnquiry(
  from: EnquiryStatus,
  to: EnquiryStatus,
): boolean {
  return ENQUIRY_TRANSITIONS[from].includes(to);
}

// ── Quote validity (computed, never stored) ─────────────────────────────

/** True when the offer's validity window has closed (strictly past). */
export function quoteIsExpired(quote: Quote, today: string): boolean {
  return (
    (quote.status === 'sent' || quote.status === 'draft') &&
    daysBetween(today, quote.validUntil) < 0
  );
}

/** The status a reader should see: stored status, overridden by expiry. */
export function effectiveQuoteStatus(quote: Quote, today: string): QuoteStatus {
  if (quoteIsExpired(quote, today)) return 'expired';
  return quote.status;
}

export function canSendQuote(quote: Quote, today: string): boolean {
  return quote.status === 'draft' && !quoteIsExpired(quote, today);
}

export function canAcceptQuote(
  quote: Quote,
  enquiry: Enquiry,
  today: string,
): boolean {
  return (
    effectiveQuoteStatus(quote, today) === 'sent' &&
    enquiry.status === 'quoted'
  );
}

// ── Enquiry submission guards ───────────────────────────────────────────

export type SubmitEnquiryCode =
  | 'venue_not_live'
  | 'event_not_open'
  | 'event_ended'
  | 'capacity_too_small'
  | 'duplicate_enquiry';

export type SubmitEnquiryResult =
  | { ok: true }
  | { ok: false; code: SubmitEnquiryCode };

/**
 * Whether an organiser may enquire with a venue about an event. The
 * capacity check is a soft-fit guard: we reject briefs no room at the
 * venue can hold, but a generous venue is never rejected for a small
 * event (headcount is a range in the real world; the quote settles it).
 */
export function canSubmitEnquiry(input: {
  event: EventBrief;
  venue: Venue;
  existing: Enquiry[];
  today: string;
}): SubmitEnquiryResult {
  const { event, venue, existing } = input;

  if (venue.status !== 'live') return { ok: false, code: 'venue_not_live' };
  if (event.status !== 'sourcing' && event.status !== 'draft') {
    return { ok: false, code: 'event_not_open' };
  }
  if (daysBetween(input.today, event.dateFrom) < 0) {
    return { ok: false, code: 'event_ended' };
  }
  if (!venueFitsHeadcount(venue, event.headcount)) {
    return { ok: false, code: 'capacity_too_small' };
  }
  const duplicate = existing.some(
    (e) =>
      e.venueId === venue.id &&
      (e.status === 'sent' || e.status === 'quoted' || e.status === 'booked'),
  );
  if (duplicate) return { ok: false, code: 'duplicate_enquiry' };
  return { ok: true };
}