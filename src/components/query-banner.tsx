/**
 * Query-parameter banner: server actions communicate outcomes through
 * `?created=1`, `?enquiry=1`, `?quoted=1`, `?booked=1`, `?note=…`,
 * `?error=…`; this renders them. Errors win over notes. Unknown codes
 * stay silent rather than showing raw identifiers.
 */

type Tone = 'good' | 'warn' | 'bad';

const MESSAGES: Record<string, { text: string; tone: Tone }> = {
  created: { text: 'Event brief created. Start sending enquiries to venues.', tone: 'good' },
  event_created: { text: 'Event created — your dashboard is live.', tone: 'good' },
  enquiry: { text: 'Enquiry sent. The venue and our concierge team have been notified.', tone: 'good' },
  quoted: { text: 'Quotation sent to the organiser.', tone: 'good' },
  booked: { text: 'Booking confirmed. The venue will be in touch — other enquiries were politely declined.', tone: 'good' },
  declined: { text: 'Quotation declined.', tone: 'warn' },
  withdrawn: { text: 'Enquiry withdrawn.', tone: 'warn' },
  cancelled: { text: 'Booking cancelled — the enquiry is closed.', tone: 'warn' },
  venue: { text: 'Venue added to the marketplace.', tone: 'good' },

  invalid_credentials: {
    text: "That didn't work — use any valid email and a password of 6+ characters (demo mode).",
    tone: 'bad',
  },
  profile_incomplete: { text: 'Add your name and company to continue.', tone: 'bad' },
  name_required: { text: 'A name is required.', tone: 'bad' },
  headcount_required: { text: 'Headcount must be a positive whole number.', tone: 'bad' },
  capacity_required: { text: 'The venue needs at least one bookable room.', tone: 'bad' },
  bad_rate: { text: 'Day rate must be zero or more.', tone: 'bad' },
  bad_amount: { text: "That amount didn't parse — try 1,450 or £1,450.00.", tone: 'bad' },
  bad_dates: { text: 'Check the dates — they must be valid, and the window can’t run backwards.', tone: 'bad' },
  event_in_past: { text: 'The event date is in the past.', tone: 'bad' },
  event_not_found: { text: 'Event not found.', tone: 'bad' },
  venue_not_found: { text: 'Venue not found.', tone: 'bad' },
  venue_not_live: { text: 'This venue is not accepting enquiries.', tone: 'bad' },
  event_not_open: { text: 'This event is no longer open for enquiries.', tone: 'bad' },
  event_ended: { text: 'This event has already taken place.', tone: 'bad' },
  capacity_too_small: { text: 'No room at this venue fits your headcount.', tone: 'bad' },
  duplicate_enquiry: { text: 'You already have an open enquiry with this venue for this event.', tone: 'bad' },
  enquiry_not_found: { text: 'Enquiry not found.', tone: 'bad' },
  enquiry_not_quoteable: { text: 'This enquiry is no longer open for a quotation.', tone: 'bad' },
  quote_not_found: { text: 'Quotation not found.', tone: 'bad' },
  quote_not_acceptable: { text: 'This quotation can’t be accepted — it may already be decided.', tone: 'bad' },
  quote_not_declinable: { text: 'This quotation is no longer active.', tone: 'bad' },
  quote_expired: { text: 'This quotation has expired — ask the venue for updated pricing.', tone: 'bad' },
  not_withdrawable: { text: 'This enquiry can no longer be withdrawn.', tone: 'bad' },
  booking_not_found: { text: 'Booking not found.', tone: 'bad' },
  booking_not_cancellable: { text: 'This booking is no longer cancellable.', tone: 'bad' },
  forbidden: { text: "You don't have access to that.", tone: 'bad' },
  no_session: { text: 'Please sign in to continue.', tone: 'bad' },
  action_failed: { text: 'Something went wrong. Try again.', tone: 'bad' },
  create_failed: { text: 'Could not save that. Try again.', tone: 'bad' },
};

export function QueryBanner({
  params,
}: {
  params: Record<string, string | string[] | undefined>;
}) {
  const first = (v: string | string[] | undefined): string | undefined =>
    Array.isArray(v) ? v[0] : v;

  const raw =
    first(params.error) ??
    (first(params.created) ? 'created' : undefined) ??
    (first(params.enquiry) ? 'enquiry' : undefined) ??
    (first(params.quoted) ? 'quoted' : undefined) ??
    (first(params.booked) ? 'booked' : undefined) ??
    (first(params.declined) ? 'declined' : undefined) ??
    (first(params.withdrawn) ? 'withdrawn' : undefined) ??
    (first(params.cancelled) ? 'cancelled' : undefined) ??
    (first(params.venue) ? 'venue' : undefined) ??
    first(params.note);

  if (!raw) return null;
  const known = MESSAGES[raw];
  if (!known) return null;

  const className =
    known.tone === 'good' ? 'pill-good' : known.tone === 'warn' ? 'pill-warn' : 'pill-bad';
  return (
    <div role="status" className={`${className} t-body-md px-4 py-2`}>
      {known.text}
    </div>
  );
}