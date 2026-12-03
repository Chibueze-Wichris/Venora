import { describe, expect, it } from 'vitest';
import {
  canAcceptQuote,
  canSendQuote,
  canSubmitEnquiry,
  canTransitionEnquiry,
  effectiveQuoteStatus,
  quoteIsExpired,
} from './booking';
import type { Enquiry, EventBrief, Quote, Venue } from './types';

const TODAY = '2026-12-03';

function venue(overrides: Partial<Venue> = {}): Venue {
  return {
    id: 'v1',
    name: 'Kingsloft @ Ancoats',
    kind: 'coworking',
    area: 'Ancoats',
    address: '12 mills nan way',
    capacityTheatre: 120,
    capacityClassroom: 60,
    capacityStanding: 200,
    dayRateCents: 145000,
    facilities: [],
    description: '',
    contactEmail: 'ops@kingsloft.example',
    operatorEmail: 'ops@kingsloft.example',
    status: 'live',
    createdAt: '2026-11-01T00:00:00.000Z',
    ...overrides,
  };
}

function event(overrides: Partial<EventBrief> = {}): EventBrief {
  return {
    id: 'e1',
    organiserEmail: 'ada@acme.example',
    company: 'Acme',
    name: 'Q1 leadership offsite',
    description: null,
    dateFrom: '2027-02-10',
    dateTo: '2027-02-11',
    headcount: 45,
    budgetCents: null,
    requirements: [],
    status: 'sourcing',
    createdAt: '2026-11-15T00:00:00.000Z',
    ...overrides,
  };
}

function enquiry(overrides: Partial<Enquiry> = {}): Enquiry {
  return {
    id: 'n1',
    eventId: 'e1',
    venueId: 'v1',
    message: null,
    status: 'sent',
    createdAt: '2026-11-20T00:00:00.000Z',
    ...overrides,
  };
}

function quote(overrides: Partial<Quote> = {}): Quote {
  return {
    id: 'q1',
    enquiryId: 'n1',
    venueId: 'v1',
    priceCents: 289000,
    inclusions: null,
    validUntil: '2026-12-20',
    notes: null,
    status: 'sent',
    createdAt: '2026-11-21T00:00:00.000Z',
    ...overrides,
  };
}

describe('enquiry ladder', () => {
  it('allows the documented transitions only', () => {
    expect(canTransitionEnquiry('sent', 'quoted')).toBe(true);
    expect(canTransitionEnquiry('sent', 'withdrawn')).toBe(true);
    expect(canTransitionEnquiry('quoted', 'booked')).toBe(true);
    expect(canTransitionEnquiry('quoted', 'declined')).toBe(true);
    expect(canTransitionEnquiry('booked', 'declined')).toBe(true);
  });

  it('rejects backwards and terminal moves', () => {
    expect(canTransitionEnquiry('quoted', 'sent')).toBe(false);
    expect(canTransitionEnquiry('booked', 'quoted')).toBe(false);
    expect(canTransitionEnquiry('declined', 'quoted')).toBe(false);
    expect(canTransitionEnquiry('withdrawn', 'sent')).toBe(false);
  });
});

describe('quote expiry (computed at read time)', () => {
  it('is expired strictly after validUntil, not on the day itself', () => {
    expect(quoteIsExpired(quote({ validUntil: TODAY }), TODAY)).toBe(false);
    expect(quoteIsExpired(quote({ validUntil: '2026-12-02' }), TODAY)).toBe(true);
    expect(quoteIsExpired(quote({ validUntil: '2026-12-04' }), TODAY)).toBe(false);
  });

  it('only applies to live offers — accepted/declined keep their status', () => {
    const past = quote({ validUntil: '2026-01-01', status: 'accepted' });
    expect(quoteIsExpired(past, TODAY)).toBe(false);
    expect(effectiveQuoteStatus(past, TODAY)).toBe('accepted');
  });

  it('effectiveQuoteStatus overrides a stale sent quote', () => {
    const stale = quote({ validUntil: '2026-11-30' });
    expect(effectiveQuoteStatus(stale, TODAY)).toBe('expired');
    expect(canAcceptQuote(stale, enquiry({ status: 'quoted' }), TODAY)).toBe(false);
  });

  it('canSendQuote only fires on fresh drafts', () => {
    expect(canSendQuote(quote({ status: 'draft', validUntil: '2026-12-30' }), TODAY)).toBe(true);
    expect(canSendQuote(quote({ status: 'draft', validUntil: '2026-11-30' }), TODAY)).toBe(false);
    expect(canSendQuote(quote({ status: 'sent' }), TODAY)).toBe(false);
  });
});

describe('canAcceptQuote', () => {
  it('requires a fresh sent quote on a quoted enquiry', () => {
    expect(canAcceptQuote(quote(), enquiry({ status: 'quoted' }), TODAY)).toBe(true);
    expect(canAcceptQuote(quote(), enquiry({ status: 'sent' }), TODAY)).toBe(false);
    expect(canAcceptQuote(quote({ status: 'declined' }), enquiry({ status: 'quoted' }), TODAY)).toBe(false);
  });
});

describe('canSubmitEnquiry', () => {
  it('accepts the happy path', () => {
    expect(
      canSubmitEnquiry({ event: event(), venue: venue(), existing: [], today: TODAY }),
    ).toEqual({ ok: true });
  });

  it('rejects non-live venues', () => {
    const res = canSubmitEnquiry({
      event: event(),
      venue: venue({ status: 'archived' }),
      existing: [],
      today: TODAY,
    });
    expect(res).toEqual({ ok: false, code: 'venue_not_live' });
  });

  it('rejects closed or awarded events', () => {
    for (const status of ['awarded', 'closed'] as const) {
      const res = canSubmitEnquiry({
        event: event({ status }),
        venue: venue(),
        existing: [],
        today: TODAY,
      });
      expect(res).toEqual({ ok: false, code: 'event_not_open' });
    }
  });

  it('rejects events already in the past', () => {
    const res = canSubmitEnquiry({
      event: event({ dateFrom: '2026-11-01' }),
      venue: venue(),
      existing: [],
      today: TODAY,
    });
    expect(res).toEqual({ ok: false, code: 'event_ended' });
  });

  it('rejects venues too small for the headcount', () => {
    const res = canSubmitEnquiry({
      event: event({ headcount: 500 }),
      venue: venue(),
      existing: [],
      today: TODAY,
    });
    expect(res).toEqual({ ok: false, code: 'capacity_too_small' });
  });

  it('allows re-enquiry after decline or withdrawal', () => {
    for (const status of ['declined', 'withdrawn'] as const) {
      expect(
        canSubmitEnquiry({
          event: event(),
          venue: venue(),
          existing: [enquiry({ status })],
          today: TODAY,
        }),
      ).toEqual({ ok: true });
    }
  });

  it('blocks duplicates while an enquiry is live', () => {
    for (const status of ['sent', 'quoted', 'booked'] as const) {
      const res = canSubmitEnquiry({
        event: event(),
        venue: venue(),
        existing: [enquiry({ status })],
        today: TODAY,
      });
      expect(res).toEqual({ ok: false, code: 'duplicate_enquiry' });
    }
  });
});