/**
 * Demo seed — curated Manchester supply + one live transaction story.
 *
 * The strategy (PLAN §11) is concierge-first: supply is curated by the
 * Venora team, not self-serve. These are plausible-but-fictional venues
 * (`.example` contact domains — never real businesses) covering the six
 * supply kinds, plus one organiser's event with a full enquiry → quote →
 * booking trail so the dashboard, console, and concierge queue all have
 * something true to show on first run.
 *
 * Idempotence comes from the guards (seed only when the marketplace is
 * empty), not from fixed ids — the store owns identity. Money is integer
 * pence throughout.
 */

import type { NewVenue, Venue } from '@/core/types';
import type { MemoryStore } from './memory-store';

const VENUES: NewVenue[] = [
  {
    name: 'Kingsloft @ Ancoats',
    kind: 'coworking',
    area: 'Ancoats',
    address: '14 Miller Street, Ancoats, Manchester M1',
    capacityTheatre: 120,
    capacityClassroom: 60,
    capacityStanding: 200,
    dayRateCents: 145000,
    facilities: ['AV & streaming', 'Fibre internet', 'Barista bar', 'Breakout rooms', 'Bike storage'],
    description:
      'A converted mill loft two stops from Piccadilly. Three bookable rooms, a 200-cover standing reception, and a mezzanine for workshops. Natural light, flat-floor studios, and a dedicated event floor warden.',
    contactEmail: 'events@kingsloft.example',
    operatorEmail: 'ops@kingsloft.example',
  },
  {
    name: 'The Ashenrow Hotel',
    kind: 'hotel',
    area: 'Deansgate',
    address: '88 Deansgate, Manchester M3',
    capacityTheatre: 220,
    capacityClassroom: 140,
    capacityStanding: 350,
    dayRateCents: 380000,
    facilities: ['Divisible ballroom', 'Projectors & mics', 'Coffee breaks included', 'Delegate rooms', 'Valet parking'],
    description:
      'City-centre hotel with a pillar-free ballroom and five breakout suites. Day delegate packages include projection, barista coffee, and two-course lunch; overnight delegates book directly with the hotel.',
    contactEmail: 'groups@ashenrow.example',
    operatorEmail: 'rooms@ashenrow.example',
  },
  {
    name: 'Northgate Conference Centre',
    kind: 'conference_centre',
    area: 'Castlefield',
    address: 'Wharf Street, Castlefield, Manchester M3',
    capacityTheatre: 400,
    capacityClassroom: 250,
    capacityStanding: 600,
    dayRateCents: 520000,
    facilities: ['Full AV crew', 'Translation booths', 'Stage & lighting', 'Loading bay', 'On-site catering kitchen'],
    description:
      'A purpose-built conference centre on the canal basin. The grand hall seats 400 theatre-style; six flat-floor breakout studios can subdivide the hall. Full AV crew included in every quote.',
    contactEmail: 'hire@northgate.example',
    operatorEmail: 'hire@northgate.example',
  },
  {
    name: 'Fern & Vane',
    kind: 'restaurant',
    area: 'Northern Quarter',
    address: '3 Aytoun Street, Northern Quarter, Manchester M1',
    capacityTheatre: 30,
    capacityClassroom: 24,
    capacityStanding: 80,
    dayRateCents: 95000,
    facilities: ['Private dining room', 'Set menus', 'AV screen', 'Natural wine list', 'Accessible entrance'],
    description:
      'A seasonal restaurant with a privately-hemmable dining room for up to 30 seated. Working lunches, board dinners, and team suppers; menus are fixed-price per head with dietary options confirmed at enquiry.',
    contactEmail: 'private@fernavane.example',
    operatorEmail: 'private@fernavane.example',
  },
  {
    name: 'Quaybank Meeting Rooms',
    kind: 'coworking',
    area: 'Salford Quays',
    address: 'Pier 9, Salford Quays, Manchester M50',
    capacityTheatre: 80,
    capacityClassroom: 50,
    capacityStanding: 120,
    dayRateCents: 110000,
    facilities: ['Canal-side venue hire', 'Video conferencing', 'Day passes for delegates', 'Tram to MediaCity'],
    description:
      'Meeting rooms above the quay — canal-view breakouts, hybrid-ready VC kit, and day passes for delegates who want to work downstairs. The cheapest honest room within ten minutes of MediaCity.',
    contactEmail: 'quay@quaybank.example',
    operatorEmail: 'quay@quaybank.example',
  },
  {
    name: 'The Old Print Works',
    kind: 'warehouse',
    area: 'Ardwick',
    address: 'Derbyshire Lane, Ardwick, Manchester M12',
    capacityTheatre: 250,
    capacityClassroom: 100,
    capacityStanding: 450,
    dayRateCents: 290000,
    facilities: ['Raw brick & power', 'Rigging points', 'Goods lift', 'Evening licence', 'Parking for 80'],
    description:
      'A former print hall for launches, product showcases, and large workshops. Exposed brick, honest power, rigging points through the roof trusses. Evening licensing available; catering is bring-your-own.',
    contactEmail: 'book@printworks.example',
    operatorEmail: 'book@printworks.example',
  },
  {
    name: 'Limekiln Lodge',
    kind: 'hotel',
    area: 'Didsbury',
    address: 'Oldham Road, Didsbury, Manchester M20',
    capacityTheatre: 90,
    capacityClassroom: 70,
    capacityStanding: 150,
    dayRateCents: 220000,
    facilities: ['Country-house setting', 'Garden marquee', 'Wood-burner lounge', 'Parking for 120', 'Canapé service'],
    description:
      'A Victorian lodge on Didsbury’s village green. Intimate conference rooms, a garden marquee for summer receptions, and a wood-burner lounge that ends most offsites better than they began.',
    contactEmail: 'events@limekiln.example',
    operatorEmail: 'events@limekiln.example',
  },
  {
    name: 'Vault & Vessel',
    kind: 'gallery',
    area: 'Spinningfields',
    address: 'St Anne’s Square, Spinningfields, Manchester M3',
    capacityTheatre: 60,
    capacityClassroom: 40,
    capacityStanding: 180,
    dayRateCents: 175000,
    facilities: ['Exhibition lighting', 'White-cube gallery', 'Plinth & rigging hire', 'Square reception licence', 'Step-free throughout'],
    description:
      'A white-cube gallery on St Anne’s Square. Awards dinners, client showcases, and launch evenings; the square outside is licensed for standing receptions when the weather behaves.',
    contactEmail: 'hire@vaultvessel.example',
    operatorEmail: 'hire@vaultvessel.example',
  },
  {
    name: 'Stanway Hall',
    kind: 'conference_centre',
    area: 'Chorlton',
    address: 'Stanway Road, Chorlton, Manchester M21',
    capacityTheatre: 160,
    capacityClassroom: 110,
    capacityStanding: 240,
    dayRateCents: 195000,
    facilities: ['Community catering co-op', 'Flat-floor halls', 'Free parking', '12 min to Piccadilly', 'Hearing loop'],
    description:
      'Chorlton’s people’s hall: flat-floor meeting rooms, a proper catering co-op, free parking, and prices that let you book the whole week instead of the highlight day.',
    contactEmail: 'hall@stanway.example',
    operatorEmail: 'hall@stanway.example',
  },
];

export interface SeedResult {
  venues: Venue[];
  eventId: string | null;
  bookingId: string | null;
}

export interface SeedDeps {
  store: Pick<
    MemoryStore,
    | 'listVenues'
    | 'createVenue'
    | 'listEvents'
    | 'createEvent'
    | 'createEnquiry'
    | 'createQuote'
    | 'createBooking'
    | 'updateEnquiry'
    | 'updateQuote'
  >;
}

/**
 * Seed curated supply, then (only when no events exist) one live story:
 * an organiser's Q1 offsite with two enquiries — one quoted-and-booked at
 * Kingsloft, one still open at Northgate — so every surface has content.
 */
export async function seedDemoData(deps: SeedDeps): Promise<SeedResult> {
  const { store } = deps;

  const existing = await store.listVenues();
  if (existing.length > 0) {
    const events = await store.listEvents();
    return { venues: existing, eventId: events[0]?.id ?? null, bookingId: null };
  }

  const venues: Venue[] = [];
  for (const input of VENUES) {
    venues.push(await store.createVenue(input));
  }

  const events = await store.listEvents();
  if (events.length > 0) {
    return { venues, eventId: events[0].id, bookingId: null };
  }

  const kingsloft = venues.find((v) => v.name === 'Kingsloft @ Ancoats')!;
  const northgate = venues.find((v) => v.name === 'Northgate Conference Centre')!;

  const event = await store.createEvent({
    organiserEmail: 'ada@acme.example',
    company: 'Acme Robotics',
    name: 'Q1 leadership offsite',
    description:
      'Two-day leadership offsite: strategy sessions day one, team workshops day two. Needs hybrid AV and a dinner space within walking distance.',
    dateFrom: '2027-02-10',
    dateTo: '2027-02-11',
    headcount: 45,
    budgetCents: 600000,
    requirements: ['hybrid AV', 'dinner option', 'accessible venue'],
  });

  const enquiryKingsloft = await store.createEnquiry({
    eventId: event.id,
    venueId: kingsloft.id,
    message:
      'We need two flat-floor rooms (45 each) plus the mezzanine for a workshop. Hybrid AV is essential — can you provide a producer?',
  });
  const quote = await store.createQuote({
    enquiryId: enquiryKingsloft.id,
    venueId: kingsloft.id,
    priceCents: 410000,
    inclusions: 'Both rooms, mezzanine, AV producer, barista service, dinner hire until 23:00',
    validUntil: '2027-01-31',
    notes: 'Off-peak rate applied — February is our quiet month.',
  });
  await store.updateEnquiry(enquiryKingsloft.id, { status: 'booked' });
  const booking = await store.createBooking({
    eventId: event.id,
    venueId: kingsloft.id,
    enquiryId: enquiryKingsloft.id,
    quoteId: quote.id,
    dateFrom: '2027-02-10',
    dateTo: '2027-02-11',
    headcount: 45,
    priceCents: 410000,
  });
  // The winning quote is accepted the moment its booking exists — otherwise
  // the organiser dashboard would list a booked quote as "awaiting decision".
  await store.updateQuote(quote.id, { status: 'accepted' });

  await store.createEnquiry({
    eventId: event.id,
    venueId: northgate.id,
    message:
      'Fallback option — same requirements. What is your best two-day rate for 45 delegates?',
  });

  return { venues, eventId: event.id, bookingId: booking.id };
}