import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryStore } from './memory-store';
import type { NewVenue } from '@/core/types';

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
  description: 'Mill loft.',
  contactEmail: 'ops@kingsloft.example',
  operatorEmail: 'ops@kingsloft.example',
};

let dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
  dirs = [];
});

function tempStore(): MemoryStore {
  const dir = mkdtempSync(path.join(tmpdir(), 'venora-store-'));
  dirs.push(dir);
  return new MemoryStore({ persistPath: path.join(dir, 'marketplace.json') });
}

describe('MemoryStore', () => {
  it('round-trips a venue through create/read/update', async () => {
    const store = tempStore();
    const venue = await store.createVenue(VENUE);
    expect(venue.id).toBeTruthy();
    expect(venue.status).toBe('live');

    expect(await store.getVenue(venue.id)).toMatchObject({ name: VENUE.name });

    const patched = await store.updateVenue(venue.id, { status: 'archived' });
    expect(patched?.status).toBe('archived');
    expect((await store.getVenue(venue.id))?.status).toBe('archived');
  });

  it('filters enquiries and quotes by event/venue', async () => {
    const store = tempStore();
    const venue = await store.createVenue(VENUE);
    const other = await store.createVenue({ ...VENUE, name: 'Northgate' });
    const event = await store.createEvent({
      organiserEmail: 'ada@acme.example',
      name: 'Offsite',
      dateFrom: '2027-02-10',
      headcount: 45,
    });
    const enquiry = await store.createEnquiry({
      eventId: event.id,
      venueId: venue.id,
    });
    await store.createEnquiry({ eventId: event.id, venueId: other.id });
    await store.createQuote({
      enquiryId: enquiry.id,
      venueId: venue.id,
      priceCents: 100000,
      validUntil: '2027-01-01',
    });

    expect(await store.listEnquiries({ venueId: venue.id })).toHaveLength(1);
    expect(await store.listEnquiries({ eventId: event.id })).toHaveLength(2);
    expect(await store.listQuotes({ enquiryId: enquiry.id })).toHaveLength(1);
    expect(await store.listQuotes({ venueId: other.id })).toHaveLength(0);
  });

  it('scopes events by organiser and lowercases the key', async () => {
    const store = tempStore();
    await store.createEvent({
      organiserEmail: 'Ada@Acme.example',
      name: 'Offsite',
      dateFrom: '2027-02-10',
      headcount: 45,
    });
    expect(await store.listEvents('ada@acme.example')).toHaveLength(1);
    expect(await store.listEvents('other@example.com')).toHaveLength(0);
  });

  it('persists to disk and reloads', async () => {
    const store = tempStore();
    const venue = await store.createVenue(VENUE);
    const event = await store.createEvent({
      organiserEmail: 'ada@acme.example',
      name: 'Offsite',
      dateFrom: '2027-02-10',
      headcount: 45,
    });
    await store.createBooking({
      eventId: event.id,
      venueId: venue.id,
      enquiryId: 'e-missing-ok',
      quoteId: 'q-missing-ok',
      dateFrom: '2027-02-10',
      headcount: 45,
      priceCents: 100000,
    });

    const reloaded = tempStoreFrom(store);
    expect(await reloaded.listVenues()).toHaveLength(1);
    expect(await reloaded.listEvents()).toHaveLength(1);
    expect(await reloaded.listBookings()).toHaveLength(1);
  });

  it('survives a corrupt snapshot by starting clean', async () => {
    const store = tempStore();
    await store.createVenue(VENUE);
    const file = (store as unknown as { persistPath: string }).persistPath;
    const { writeFileSync } = await import('node:fs');
    writeFileSync(file, '{ not json');

    const fresh = new MemoryStore({ persistPath: file });
    expect(await fresh.listVenues()).toHaveLength(0);
  });

  it('reset wipes everything', async () => {
    const store = tempStore();
    await store.createVenue(VENUE);
    store.reset();
    expect(await store.listVenues()).toHaveLength(0);
  });
});

function tempStoreFrom(store: MemoryStore): MemoryStore {
  const file = (store as unknown as { persistPath: string }).persistPath;
  return new MemoryStore({ persistPath: file });
}