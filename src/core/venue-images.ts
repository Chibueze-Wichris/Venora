import type { VenueKind } from './types';

/**
 * Placeholder imagery for the marketplace — one editorial photograph per
 * venue kind, stored in `public/venues/`. Kept as a pure map (not a store
 * field) so concierge-added venues get kind-appropriate art for free and
 * the schema stays clean until real photography lands.
 */
const VENUE_IMAGES: Record<VenueKind, string> = {
  hotel: '/venues/hotel.jpg',
  conference_centre: '/venues/conference-centre.jpg',
  restaurant: '/venues/restaurant.jpg',
  coworking: '/venues/coworking.jpg',
  gallery: '/venues/gallery.jpg',
  warehouse: '/venues/warehouse.jpg',
};

export function venueImageFor(kind: VenueKind): string {
  return VENUE_IMAGES[kind];
}