import { beforeEach, describe, expect, it } from 'vitest';
import { MemoryStore } from './memory-store';
import { ServiceError, VenueService } from './service';
import type { NewVenue } from '@/core/types';

const TODAY = '2026-12-03';

const VENUE: NewVenue = {
  name: 'Kingsloft @ Ancoats',
  kind: 'coworking',
  area: 'Ancoats',
  address: '14 Miller Street',
  capacityTheatre: 120,
  capacityClassroom: 60,
  capacityStanding: 200,
  dayRateCents: 145000,
  facilities: ['AV'],
  description: 'Mill loft rooms.',
  contactEmail: 'events@kingsloft.example',
  operatorEmail: 'ops@kingsloft.example',
};

const OTHER_VENUE: NewVenue = {
  ...VENUE,
  name: 'Northgate Conference Centre',
  kind: 'conference_centre',
  area: 'Castlefield',
  capacityTheatre: 400,
  operatorEmail: 'hire@northgate.example',
};

let store: MemoryStore;
let service: VenueService;

async function seedEvent(overrides: Record<string, unknown> = {}) {
  return service.createEvent({
    organiserEmail: 'ada@acme.example',
    company: 'Acme',
    name: 'Q1 leadership offsite',
    dateFrom: '2027-02-10',
    dateTo: '2027-02-11',
    headcount: 45,
    ...overrides,
  });
}

beforeEach(async () => {
  store = new MemoryStore();
  service = new VenueService({ store, today: () => TODAY });
  await store.createVenue(VENUE);
  await store.createVenue(OTHER_VENUE);
});

function expectCode(promise: Promise<unknown>, code: string): Promise<unknown> {
  return promise.catch((error: unknown) => {
    expect(error).toBeInstanceOf(ServiceError);
    expect((error as ServiceError).code).toBe(code);
    return null;
  });
}

describe('event briefs', () => {
  it('creates a sourcing brief owned by the organiser', async () => {
    const event = await seedEvent();
    expect(event.status).toBe('sourcing');
    expect(event.organiserEmail).toBe('ada@acme.example');
    expect(await service.organiserEvents('ADA@ACME.EXAMPLE')).toHaveLength(1);
  });

  it('rejects missing name, bad headcount, bad or past dates', async () => {
    await expectCode(
      service.createEvent({ organiserEmail: 'a@b.c', name: '  ', dateFrom: '2027-01-01', headcount: 10 }),
      'name_required',
    );
    await expectCode(
      service.createEvent({ organiserEmail: 'a@b.c', name: 'X', dateFrom: '2027-01-01', headcount: 0 }),
      'headcount_required',
    );
    await expectCode(
      service.createEvent({ organiserEmail: 'a@b.c', name: 'X', dateFrom: 'not-a-date', headcount: 10 }),
      'bad_dates',
    );
    await expectCode(
      service.createEvent({ organiserEmail: 'a@b.c', name: 'X', dateFrom: '2026-01-01', headcount: 10 }),
      'event_in_past',
    );
    await expectCode(
      service.createEvent({
        organiserEmail: 'a@b.c',
        name: 'X',
        dateFrom: '2027-01-10',
        dateTo: '2027-01-01',
        headcount: 10,
      }),
      'bad_dates',
    );
  });
});

describe('the full ladder', () => {
  it('runs brief → enquiry → quote → accept → booking, awarding the event', async () => {
    const event = await seedEvent();
    const kingsloft = (await service.directory())[0];
    const northgate = (await service.directory()).find(
      (v) => v.name === OTHER_VENUE.name,
    )!;

    const enquiry = await service.submitEnquiry({
      eventId: event.id,
      venueId: kingsloft.id,
      message: 'Two rooms please.',
      actorEmail: 'ada@acme.example',
    });
    expect(enquiry.status).toBe('sent');

    // A second venue stays quotable while the first is pending.
    await service.submitEnquiry({
      eventId: event.id,
      venueId: northgate.id,
      actorEmail: 'ada@acme.example',
    });

    const { quote } = await service.sendQuote({
      enquiryId: enquiry.id,
      priceCents: 410000,
      validUntil: '2027-01-31',
      inclusions: 'Rooms + AV',
    });
    const quoted = await store.getEnquiry(enquiry.id);
    expect(quoted?.status).toBe('quoted');

    const result = await service.acceptQuote({
      quoteId: quote.id,
      actorEmail: 'ada@acme.example',
    });
    expect(result.booking.status).toBe('confirmed');
    expect(result.booking.priceCents).toBe(410000);
    expect(result.booking.headcount).toBe(45);
    expect(result.declinedSiblings).toBe(1); // Northgate politely declined
    expect((await store.getEnquiry(enquiry.id))?.status).toBe('booked');
    expect((await store.getEvent(event.id))?.status).toBe('awarded');

    const siblings = await store.listEnquiries({ eventId: event.id });
    const declined = siblings.filter((s) => s.status === 'declined');
    expect(declined).toHaveLength(1);
    expect(declined[0].venueId).toBe(northgate.id);
  });

  it('blocks duplicate live enquiries per venue', async () => {
    const event = await seedEvent();
    const venue = (await service.directory())[0];
    await service.submitEnquiry({
      eventId: event.id,
      venueId: venue.id,
      actorEmail: 'ada@acme.example',
    });
    await expectCode(
      service.submitEnquiry({
        eventId: event.id,
        venueId: venue.id,
        actorEmail: 'ada@acme.example',
      }),
      'duplicate_enquiry',
    );
  });

  it('refuses non-owners (actorEmail mismatch)', async () => {
    const event = await seedEvent();
    const venue = (await service.directory())[0];
    await expectCode(
      service.submitEnquiry({
        eventId: event.id,
        venueId: venue.id,
        actorEmail: 'mallory@evil.example',
      }),
      'forbidden',
    );
  });

  it('rejects quotes on venues too small for the headcount', async () => {
    const tiny = await store.createVenue({
      ...VENUE,
      name: 'The Back Room',
      capacityTheatre: 10,
      capacityClassroom: 8,
      capacityStanding: 15,
    });
    const event = await seedEvent({ headcount: 45 });
    await expectCode(
      service.submitEnquiry({
        eventId: event.id,
        venueId: tiny.id,
        actorEmail: 'ada@acme.example',
      }),
      'capacity_too_small',
    );
  });

  it('quotes only open enquiries and valid amounts', async () => {
    const event = await seedEvent();
    const venue = (await service.directory())[0];
    const enquiry = await service.submitEnquiry({
      eventId: event.id,
      venueId: venue.id,
      actorEmail: 'ada@acme.example',
    });

    await expectCode(
      service.sendQuote({ enquiryId: enquiry.id, priceCents: 0, validUntil: '2027-01-01' }),
      'bad_amount',
    );
    await expectCode(
      service.sendQuote({ enquiryId: enquiry.id, priceCents: 100, validUntil: '2026-01-01' }),
      'bad_dates',
    );

    await service.sendQuote({
      enquiryId: enquiry.id,
      priceCents: 100000,
      validUntil: '2027-01-01',
    });
    await expectCode(
      service.sendQuote({ enquiryId: enquiry.id, priceCents: 100000, validUntil: '2027-01-01' }),
      'enquiry_not_quoteable',
    );
  });

  it('expired quotes cannot be accepted', async () => {
    const event = await seedEvent();
    const venue = (await service.directory())[0];
    const enquiry = await service.submitEnquiry({
      eventId: event.id,
      venueId: venue.id,
      actorEmail: 'ada@acme.example',
    });
    // A stale sent quote, created directly through the store (the service
    // validates validity on the way in — this simulates time passing).
    const stale = await store.createQuote({
      enquiryId: enquiry.id,
      venueId: venue.id,
      priceCents: 100000,
      validUntil: '2026-11-01',
      status: 'sent',
    });
    await store.updateEnquiry(enquiry.id, { status: 'quoted' });

    await expectCode(
      service.acceptQuote({ quoteId: stale.id, actorEmail: 'ada@acme.example' }),
      'quote_expired',
    );
  });

  it('declining a quote declines the enquiry too', async () => {
    const event = await seedEvent();
    const venue = (await service.directory())[0];
    const enquiry = await service.submitEnquiry({
      eventId: event.id,
      venueId: venue.id,
      actorEmail: 'ada@acme.example',
    });
    const { quote } = await service.sendQuote({
      enquiryId: enquiry.id,
      priceCents: 100000,
      validUntil: '2027-01-01',
    });
    await service.declineQuote({ quoteId: quote.id, actorEmail: 'ada@acme.example' });
    expect((await store.getQuote(quote.id))?.status).toBe('declined');
    expect((await store.getEnquiry(enquiry.id))?.status).toBe('declined');
    // And the venue can be re-quoted after a decline? No — the ladder
    // says declined enquiries are terminal; a NEW enquiry is allowed:
    const again = await service.submitEnquiry({
      eventId: event.id,
      venueId: venue.id,
      actorEmail: 'ada@acme.example',
    });
    expect(again.status).toBe('sent');
  });

  it('withdrawing works while sent or quoted, not after booking', async () => {
    const event = await seedEvent();
    const venue = (await service.directory())[0];
    const enquiry = await service.submitEnquiry({
      eventId: event.id,
      venueId: venue.id,
      actorEmail: 'ada@acme.example',
    });
    const withdrawn = await service.withdrawEnquiry({
      enquiryId: enquiry.id,
      actorEmail: 'ada@acme.example',
    });
    expect(withdrawn.status).toBe('withdrawn');
    await expectCode(
      service.withdrawEnquiry({ enquiryId: enquiry.id, actorEmail: 'ada@acme.example' }),
      'not_withdrawable',
    );
  });

  it('cancelling a confirmed booking declines the enquiry', async () => {
    const event = await seedEvent();
    const venue = (await service.directory())[0];
    const enquiry = await service.submitEnquiry({
      eventId: event.id,
      venueId: venue.id,
      actorEmail: 'ada@acme.example',
    });
    const { quote } = await service.sendQuote({
      enquiryId: enquiry.id,
      priceCents: 100000,
      validUntil: '2027-01-01',
    });
    const { booking } = await service.acceptQuote({
      quoteId: quote.id,
      actorEmail: 'ada@acme.example',
    });

    const cancelled = await service.cancelBooking({ bookingId: booking.id });
    expect(cancelled.status).toBe('cancelled');
    expect((await store.getEnquiry(enquiry.id))?.status).toBe('declined');
    await expectCode(service.cancelBooking({ bookingId: booking.id }), 'booking_not_cancellable');
  });
});

describe('read-optimised views', () => {
  it('organiserDashboard aggregates only the organiser\'s world', async () => {
    const event = await seedEvent();
    const venue = (await service.directory())[0];
    const enquiry = await service.submitEnquiry({
      eventId: event.id,
      venueId: venue.id,
      actorEmail: 'ada@acme.example',
    });
    await service.sendQuote({
      enquiryId: enquiry.id,
      priceCents: 100000,
      validUntil: '2027-01-01',
    });
    // Someone else's event must not leak in.
    await service.createEvent({
      organiserEmail: 'eve@other.example',
      name: 'Other',
      dateFrom: '2027-03-01',
      headcount: 5,
    });

    const dash = await service.organiserDashboard('ada@acme.example');
    expect(dash.events).toHaveLength(1);
    expect(dash.enquiries).toHaveLength(1);
    expect(dash.openQuotes).toHaveLength(1);
    expect(dash.bookings).toHaveLength(0);
  });

  it('consoleForVenue returns enquiries with events and quotes', async () => {
    const event = await seedEvent();
    const venue = (await service.directory()).find((v) => v.operatorEmail === 'ops@kingsloft.example')!;
    await service.submitEnquiry({
      eventId: event.id,
      venueId: venue.id,
      actorEmail: 'ada@acme.example',
    });

    const consoleView = await service.consoleForVenue(venue.id);
    expect(consoleView.venue?.name).toBe(venue.name);
    expect(consoleView.enquiries).toHaveLength(1);
    expect(consoleView.enquiries[0].event?.name).toBe('Q1 leadership offsite');
    expect(consoleView.bookings).toHaveLength(0);
  });

  it('conciergeQueue sees everything', async () => {
    const event = await seedEvent();
    const venue = (await service.directory())[0];
    await service.submitEnquiry({
      eventId: event.id,
      venueId: venue.id,
      actorEmail: 'ada@acme.example',
    });
    const queue = await service.conciergeQueue();
    expect(queue.venues).toHaveLength(2);
    expect(queue.events).toHaveLength(1);
    expect(queue.enquiries).toHaveLength(1);
  });
});

describe('addVenue (concierge supply)', () => {
  it('validates name, rate, and capacity', async () => {
    await expectCode(
      service.addVenue({ ...VENUE, name: '  ' }),
      'name_required',
    );
    await expectCode(
      service.addVenue({ ...VENUE, dayRateCents: -1 }),
      'bad_rate',
    );
    await expectCode(
      service.addVenue({
        ...VENUE,
        name: 'Empty Hall',
        capacityTheatre: 0,
        capacityClassroom: 0,
        capacityStanding: 0,
      }),
      'capacity_required',
    );
    const created = await service.addVenue(VENUE);
    expect(created.status).toBe('live');
  });
});