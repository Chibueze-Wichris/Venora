import type { Metadata } from 'next';
import Link from 'next/link';
import { BookingPill } from '@/components/status-pill';
import { formatDateLong } from '@/core/dates';
import { formatCents } from '@/core/money';
import { getApp } from '@/server/context';
import { readSession } from '@/server/session-cookie';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Dashboard',
};

export default async function DashboardPage() {
  const session = await readSession();
  if (!session) return null; // middleware guarantees a session

  const { store, service } = await getApp();
  const dash = await service.organiserDashboard(session.email);

  // Venue names for the open-quotes list (one lookup each; bounded supply).
  const openQuoteRows = await Promise.all(
    dash.openQuotes.map(async (quote) => {
      const enquiry = await store.getEnquiry(quote.enquiryId);
      const venue = enquiry ? await store.getVenue(enquiry.venueId) : null;
      const event = enquiry ? await store.getEvent(enquiry.eventId) : null;
      return { quote, venue, event };
    }),
  );

  const openEnquiries = dash.enquiries.filter(
    (n) => n.status === 'sent' || n.status === 'quoted',
  );
  const firstName = (session.name ?? session.email).split(' ')[0];

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-12">
      <header>
        <p className="t-micro-cap uppercase text-ink-secondary">
          {session.company ?? 'Your workspace'}
        </p>
        <h1 className="t-display-lg mt-1 text-ink">
          Good day, {firstName}.
        </h1>
      </header>

      {/* ── Stat tiles ───────────────────────────────────────────── */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Events" value={dash.events.length} href="/events" />
        <StatTile
          label="Open enquiries"
          value={openEnquiries.length}
          href="/events"
        />
        <StatTile
          label="Quotes to review"
          value={dash.openQuotes.length}
          href="/events"
          highlight={dash.openQuotes.length > 0}
        />
        <StatTile
          label="Confirmed bookings"
          value={dash.bookings.length}
          href="/events"
        />
      </div>

      {/* ── Quotes awaiting decision ─────────────────────────────── */}
      <section className="mt-12">
        <h2 className="t-heading-sm text-ink">Quotes awaiting your decision</h2>
        {openQuoteRows.length === 0 ? (
          <p className="t-caption mt-2 text-ink-secondary">
            Nothing pending. New quotations appear here the moment a venue
            (or our concierge team) responds.
          </p>
        ) : (
          <div className="card mt-4 divide-hairline overflow-hidden">
            {openQuoteRows.map(({ quote, venue, event }) => (
              <div
                key={quote.id}
                className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline px-6 py-4 first:border-t-0"
              >
                <div className="min-w-0">
                  <p className="t-body-md text-ink">
                    {venue?.name ?? 'Venue'}
                    {event && (
                      <span className="text-ink-secondary"> · {event.name}</span>
                    )}
                  </p>
                  <p className="t-caption text-ink-secondary">
                    valid until {formatDateLong(quote.validUntil)}
                    {quote.inclusions ? ` · ${quote.inclusions}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="t-display-md tnum text-ink">
                    {formatCents(quote.priceCents)}
                  </span>
                  {event && (
                    <Link
                      href={`/events/${event.id}`}
                      className="btn-secondary t-button-sm"
                    >
                      Review
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ── Upcoming bookings ────────────────────────────────────── */}
      <section className="mt-12">
        <h2 className="t-heading-sm text-ink">Confirmed bookings</h2>
        {dash.bookings.length === 0 ? (
          <div className="card-soft mt-4 flex flex-wrap items-center justify-between gap-4 p-6">
            <p className="t-caption text-ink-secondary">
              No bookings yet. Browse curated Manchester spaces and send your
              first brief.
            </p>
            <Link href="/venues" className="btn-primary t-button-sm">
              Browse venues
            </Link>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {(await Promise.all(
              dash.bookings.map(async (booking) => {
                const venue = await store.getVenue(booking.venueId);
                return (
                  <article key={booking.id} className="card p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="t-body-md text-ink">
                          {venue?.name ?? 'Venue'}
                        </p>
                        <p className="t-caption text-ink-secondary">
                          {formatDateLong(booking.dateFrom)}
                          {booking.dateTo && booking.dateTo !== booking.dateFrom
                            ? ` – ${formatDateLong(booking.dateTo)}`
                            : ''}{' '}
                          · <span className="tnum">{booking.headcount}</span>{' '}
                          delegates
                        </p>
                      </div>
                      <BookingPill status={booking.status} />
                    </div>
                    <p className="t-display-md tnum mt-3 text-ink">
                      {formatCents(booking.priceCents)}
                    </p>
                  </article>
                );
              }),
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function StatTile({
  label,
  value,
  href,
  highlight = false,
}: {
  label: string;
  value: number;
  href: string;
  highlight?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`card flex flex-col gap-1 p-5 transition-colors hover:border-hairline-input ${
        highlight ? 'ring-1 ring-primary/30' : ''
      }`}
    >
      <span className="t-display-md tnum text-ink">{value}</span>
      <span className="t-caption text-ink-secondary">{label}</span>
    </Link>
  );
}