import type { Metadata } from 'next';
import Link from 'next/link';
import { OnboardingChecklist } from '@/components/onboarding-checklist';
import { BookingPill, EventPill } from '@/components/status-pill';
import { formatDateLong, formatDateShort } from '@/core/dates';
import {
  checklistComplete,
  firstBookingChecklist,
} from '@/core/onboarding';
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

  // Per-event rollups for the pipeline table — the CRM read of the ladder:
  // open enquiries, live quotes and confirmed spend, grouped by brief.
  const enquiryEventById = new Map(dash.enquiries.map((n) => [n.id, n.eventId]));
  const openEnquiriesByEvent = new Map<string, number>();
  const openQuotesByEvent = new Map<string, number>();
  const spendByEvent = new Map<string, number>();
  for (const n of dash.enquiries) {
    if (n.status === 'sent' || n.status === 'quoted') {
      openEnquiriesByEvent.set(
        n.eventId,
        (openEnquiriesByEvent.get(n.eventId) ?? 0) + 1,
      );
    }
  }
  for (const q of dash.openQuotes) {
    const eventId = enquiryEventById.get(q.enquiryId);
    if (eventId) {
      openQuotesByEvent.set(eventId, (openQuotesByEvent.get(eventId) ?? 0) + 1);
    }
  }
  for (const b of dash.bookings) {
    spendByEvent.set(b.eventId, (spendByEvent.get(b.eventId) ?? 0) + b.priceCents);
  }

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

      {/* ── First-booking checklist (self-retiring onboarding) ───── */}
      {(() => {
        const steps = firstBookingChecklist({
          events: dash.events.length,
          enquiries: dash.enquiries.length,
          bookings: dash.bookings.length,
        });
        return checklistComplete(steps) ? null : (
          <OnboardingChecklist steps={steps} />
        );
      })()}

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

      {/* ── Sourcing pipeline (CRM read of the ladder) ───────────── */}
      <section className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="t-heading-sm text-ink">Sourcing pipeline</h2>
          <div className="flex items-center gap-3">
            <Link
              href="/events"
              className="t-caption text-ink-secondary hover:text-ink"
            >
              All briefs →
            </Link>
            <Link href="/events/new" className="btn-secondary t-button-sm">
              New brief
            </Link>
          </div>
        </div>
        {dash.events.length === 0 ? (
          <div className="card-soft mt-4 flex flex-wrap items-center justify-between gap-4 p-6">
            <p className="t-caption text-ink-secondary">
              No briefs yet. The pipeline fills as you brief events — each one
              tracks enquiries, quotes and spend in a single row.
            </p>
            <Link href="/events/new" className="btn-primary t-button-sm">
              Brief your first event
            </Link>
          </div>
        ) : (
          <div className="card mt-4 divide-hairline overflow-hidden">
            {dash.events.map((event) => {
              const openN = openEnquiriesByEvent.get(event.id) ?? 0;
              const openQ = openQuotesByEvent.get(event.id) ?? 0;
              const spend = spendByEvent.get(event.id) ?? 0;
              return (
                <Link
                  key={event.id}
                  href={`/events/${event.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline px-6 py-4 first:border-t-0 hover:bg-canvas-soft"
                >
                  <div className="min-w-0">
                    <p className="t-body-md text-ink">{event.name}</p>
                    <p className="t-caption tnum text-ink-secondary">
                      {formatDateShort(event.dateFrom)}
                      {event.dateTo && event.dateTo !== event.dateFrom
                        ? ` – ${formatDateShort(event.dateTo)}`
                        : ''}{' '}
                      · {event.headcount} delegates
                      {event.budgetCents != null && (
                        <>
                          {' '}
                          · budget {formatCents(event.budgetCents)}
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-4">
                    {openN > 0 && (
                      <span className="t-caption tnum text-ink-secondary">
                        {openN} open
                      </span>
                    )}
                    {openQ > 0 && (
                      <span className="pill-warn tnum">
                        {openQ} quote{openQ === 1 ? '' : 's'} in
                      </span>
                    )}
                    {spend > 0 && (
                      <span className="t-body-tabular tnum text-ink">
                        {formatCents(spend)} committed
                      </span>
                    )}
                    <EventPill status={event.status} />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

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