/**
 * Pure venue-search helpers. The directory is small (curated supply,
 * Manchester launch), so search is an in-memory filter — no indexes, no
 * query language. Everything here is total and side-effect free; the
 * service layer composes these over store reads.
 */

import type { Venue, VenueKind } from './types';

export interface VenueFilter {
  /** Substring match on district/area, case-insensitive. */
  area?: string;
  kind?: VenueKind;
  /** Keep venues whose largest room fits at least this many people. */
  minHeadcount?: number;
  /** Keep venues with an indicative day rate at or below this (pence). */
  maxDayRateCents?: number;
  /** Default false — the directory only shows `live` supply. */
  includeNonLive?: boolean;
}

export type VenueSort = 'name' | 'dayRateCents' | 'capacity';

export function venueFitsHeadcount(venue: Venue, headcount: number): boolean {
  const largest = Math.max(
    venue.capacityTheatre,
    venue.capacityClassroom,
    venue.capacityStanding,
  );
  return largest >= headcount;
}

export function filterVenues(
  venues: Venue[],
  filter: VenueFilter = {},
): Venue[] {
  const area = filter.area?.trim().toLowerCase();
  return venues.filter((v) => {
    if (!filter.includeNonLive && v.status !== 'live') return false;
    if (area && !v.area.toLowerCase().includes(area)) return false;
    if (filter.kind && v.kind !== filter.kind) return false;
    if (
      filter.minHeadcount !== undefined &&
      !venueFitsHeadcount(v, filter.minHeadcount)
    ) {
      return false;
    }
    if (
      filter.maxDayRateCents !== undefined &&
      v.dayRateCents > filter.maxDayRateCents
    ) {
      return false;
    }
    return true;
  });
}

export function sortVenues(venues: Venue[], by: VenueSort = 'name'): Venue[] {
  const sorted = [...venues];
  switch (by) {
    case 'dayRateCents':
      sorted.sort((a, b) => a.dayRateCents - b.dayRateCents);
      break;
    case 'capacity':
      sorted.sort(
        (a, b) =>
          Math.max(b.capacityTheatre, b.capacityClassroom, b.capacityStanding) -
          Math.max(a.capacityTheatre, a.capacityClassroom, a.capacityStanding),
      );
      break;
    case 'name':
    default:
      sorted.sort((a, b) => a.name.localeCompare(b.name));
      break;
  }
  return sorted;
}

/** Live-supply counts per kind — drives the directory's filter chips. */
export function countByKind(venues: Venue[]): Partial<Record<VenueKind, number>> {
  const counts: Partial<Record<VenueKind, number>> = {};
  for (const v of venues) {
    if (v.status !== 'live') continue;
    counts[v.kind] = (counts[v.kind] ?? 0) + 1;
  }
  return counts;
}

/** Largest room capacity, for display + capacity sorting. */
export function largestCapacity(venue: Venue): number {
  return Math.max(
    venue.capacityTheatre,
    venue.capacityClassroom,
    venue.capacityStanding,
  );
}