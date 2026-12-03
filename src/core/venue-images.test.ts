import { describe, expect, it } from 'vitest';
import { VENUE_KINDS } from './types';
import { venueImageFor } from './venue-images';

describe('venueImageFor', () => {
  it('maps every venue kind to a marketplace placeholder', () => {
    for (const kind of VENUE_KINDS) {
      expect(venueImageFor(kind)).toMatch(/^\/venues\/[a-z-]+\.jpg$/);
    }
  });

  it('is total — no kind falls through to undefined', () => {
    const mapped = new Set(VENUE_KINDS.map(venueImageFor));
    expect(mapped.size).toBe(VENUE_KINDS.length);
  });
});