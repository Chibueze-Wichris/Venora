import { describe, expect, it } from 'vitest';
import { MemoryStore } from './memory-store';
import { seedDemoData } from './seed';
import { VENUE_KIND_LABELS, type VenueKind } from '@/core/types';

async function freshSeeded() {
  const store = new MemoryStore();
  const result = await seedDemoData({ store });
  return { store, result };
}

describe('demo seed', () => {
  it('seeds curated Manchester supply covering every kind', async () => {
    const { store, result } = await freshSeeded();
    expect(result.venues.length).toBeGreaterThanOrEqual(8);

    const kinds = new Set(result.venues.map((v) => v.kind));
    for (const kind of Object.keys(VENUE_KIND_LABELS) as VenueKind[]) {
      expect(kinds.has(kind), `missing kind ${kind}`).toBe(true);
    }
    for (const venue of result.venues) {
      expect(venue.status).toBe('live');
      expect(venue.dayRateCents).toBeGreaterThan(0);
      expect(
        Math.max(venue.capacityTheatre, venue.capacityClassroom, venue.capacityStanding),
      ).toBeGreaterThan(0);
      // Launch market discipline: every seeded venue is a Manchester address.
      expect(venue.area.trim().length).toBeGreaterThan(0);
      expect(venue.address).toContain('Manchester');
    }
    // Every seeded venue is retrievable through the store.
    for (const venue of result.venues) {
      expect(await store.getVenue(venue.id)).toBeTruthy();
    }
  });

  it('builds one coherent transaction story', async () => {
    const { store, result } = await freshSeeded();
    expect(result.eventId).toBeTruthy();
    expect(result.bookingId).toBeTruthy();

    const bookings = await store.listBookings();
    expect(bookings).toHaveLength(1);
    const booking = bookings[0];
    expect(booking.status).toBe('confirmed');
    expect(booking.priceCents).toBeGreaterThan(0);

    const enquiries = await store.listEnquiries({ eventId: result.eventId! });
    const booked = enquiries.filter((e) => e.status === 'booked');
    const sent = enquiries.filter((e) => e.status === 'sent');
    expect(booked).toHaveLength(1);
    expect(sent).toHaveLength(1);

    const quotes = await store.listQuotes({ enquiryId: booked[0].id });
    expect(quotes).toHaveLength(1);
    expect(quotes[0].validUntil > '2026-12-03').toBe(true);
  });

  it('is idempotent — re-seeding does not duplicate supply or stories', async () => {
    const { store } = await freshSeeded();
    const second = await seedDemoData({ store });
    expect(second.venues).toHaveLength((await store.listVenues()).length);
    expect(await store.listEvents()).toHaveLength(1);
    expect(await store.listBookings()).toHaveLength(1);
  });
});