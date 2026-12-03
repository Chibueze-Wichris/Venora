import { describe, expect, it } from 'vitest';
import {
  countByKind,
  filterVenues,
  largestCapacity,
  sortVenues,
  venueFitsHeadcount,
} from './venues';
import type { Venue } from './types';

function venue(overrides: Partial<Venue> = {}): Venue {
  return {
    id: 'v1',
    name: 'Ashenrow Hotel',
    kind: 'hotel',
    area: 'Deansgate',
    address: '1 King St',
    capacityTheatre: 220,
    capacityClassroom: 140,
    capacityStanding: 350,
    dayRateCents: 380000,
    facilities: [],
    description: '',
    contactEmail: 'rooms@ashenrow.example',
    operatorEmail: null,
    status: 'live',
    createdAt: '2026-11-01T00:00:00.000Z',
    ...overrides,
  };
}

const VENUES: Venue[] = [
  venue(),
  venue({ id: 'v2', name: 'Fern & Vane', kind: 'restaurant', area: 'Northern Quarter', dayRateCents: 95000, capacityTheatre: 30, capacityClassroom: 24, capacityStanding: 80 }),
  venue({ id: 'v3', name: 'Northgate Centre', kind: 'conference_centre', area: 'Castlefield', dayRateCents: 520000, capacityTheatre: 400, capacityClassroom: 250, capacityStanding: 600 }),
  venue({ id: 'v4', name: 'Retired Rooms', status: 'archived' }),
];

describe('filterVenues', () => {
  it('hides non-live supply by default', () => {
    const ids = filterVenues(VENUES).map((v) => v.id);
    expect(ids).not.toContain('v4');
    expect(ids).toHaveLength(3);
  });

  it('includes non-live when asked', () => {
    expect(filterVenues(VENUES, { includeNonLive: true })).toHaveLength(4);
  });

  it('matches area case-insensitively as a substring', () => {
    const ids = filterVenues(VENUES, { area: 'north' }).map((v) => v.id);
    expect(ids).toContain('v2');
    expect(ids).not.toContain('v1');
  });

  it('filters by kind', () => {
    expect(filterVenues(VENUES, { kind: 'hotel' })).toHaveLength(1);
  });

  it('filters by headcount using the largest room', () => {
    const ids = filterVenues(VENUES, { minHeadcount: 100 }).map((v) => v.id);
    expect(ids).toContain('v1');
    expect(ids).toContain('v3');
    expect(ids).not.toContain('v2');
  });

  it('filters by maximum day rate', () => {
    const ids = filterVenues(VENUES, { maxDayRateCents: 100000 }).map((v) => v.id);
    expect(ids).toEqual(['v2']);
  });

  it('combines filters', () => {
    const ids = filterVenues(VENUES, { kind: 'hotel', area: 'deansgate' }).map((v) => v.id);
    expect(ids).toEqual(['v1']);
  });
});

describe('sortVenues', () => {
  it('sorts by name by default', () => {
    expect(sortVenues(VENUES).map((v) => v.name)).toEqual([
      'Ashenrow Hotel',
      'Fern & Vane',
      'Northgate Centre',
      'Retired Rooms',
    ]);
  });

  it('sorts by day rate ascending and capacity descending', () => {
    expect(sortVenues(VENUES, 'dayRateCents').map((v) => v.dayRateCents)).toEqual([
      95000, 380000, 520000, 380000,
    ].sort((a, b) => a - b));
    expect(sortVenues(VENUES, 'capacity')[0].id).toBe('v3');
  });
});

describe('helpers', () => {
  it('venueFitsHeadcount uses the largest room', () => {
    expect(venueFitsHeadcount(VENUES[0], 350)).toBe(true);
    expect(venueFitsHeadcount(VENUES[0], 351)).toBe(false);
  });

  it('countByKind counts live supply only', () => {
    expect(countByKind(VENUES)).toEqual({ hotel: 1, restaurant: 1, conference_centre: 1 });
  });

  it('largestCapacity picks the max room', () => {
    expect(largestCapacity(VENUES[0])).toBe(350);
  });
});