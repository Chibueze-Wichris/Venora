import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { QueryBanner } from '@/components/query-banner';
import { SubmitButton } from '@/components/submit-button';
import {
  BookingPill,
  EnquiryPill,
  EventPill,
  KindBadge,
  QuotePill,
} from '@/components/status-pill';
import { formatDateLong, todayISO } from '@/core/dates';
import { effectiveQuoteStatus } from '@/core/booking';
import { formatCents } from '@/core/money';
import { getApp } from '@/server/context';
import { isConcierge } from '@/server/roles';
import { readSession } from '@/server/session-cookie';
import {
  acceptQuoteAction,
  cancelBookingAction,
  declineQuoteAction,
  withdrawEnquiryAction,
} from '@/server/venue-actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Event',
};

export default async function EventDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const session = await readSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(`/events/${id}`)}`);

  const { store, service, mode } = await getApp();
  const event = await store.getEvent(id);
  if (!event) notFound();

  const owner = event.organiserEmail.toLowerCase() === session.email.toLowerCase();
  const concierge = isConcierge(session.email, mode);
  if (!owner && !concierge) redirect('/dashboard');

  const enquiries = await service.enquiriesForEvent(id);
  const bookings = (await store.listBookings({ eventId: id })).filter(
    (b) => b.status === 'confirmed',
  );
  const today = todayISO();

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-12">
      <Link href="/events" className="t-caption text-ink-secondary hover:text-ink">
        ← Events
      </Link>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="t-display-lg text-ink">{event.name}</h1>
            <EventPill status={event.status} />
          </div>
          <p className="t-body-md mt-1 text-ink-secondary">
            {formatDateLong(event.dateFrom)}
            {event.dateTo && event.dateTo !== event.dateFrom
              ? ` – ${formatDateLong(event.dateTo)}`
              : ''}{' '}
            · <span className="tnum">{event.headcount}</span> delegates
            {event.budgetCents !== null && (
              <>
                {' '}· budget{' '}
                <span className="tnum">{formatCents(event.budgetCents)}</span>
              </>
            )}
          </p>
          {event.description && (
            <p className="t-body-md mt-2 max-w-2xl text-ink-secondary">
              {event.description}
            </p>
          )}
          {event.requirements.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {event.requirements.map((r) => (
                <span key={r} className="pill-indigo">
                  {r}
                </span>
              ))}
            </div>
          )}
        </div>
      </header>

      <QueryBanner params={query} />

      {/* ── Confirmed booking (when awarded) ─────────────────────── */}
      {bookings.length > 0 && (
        <section className="card-lift mt-8 rounded-xl p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="t-heading-sm text-ink">Confirmed booking</h2>
            <BookingPill status={bookings[0].status} />
          </div>
          {(() => {
            const booking = bookings[0];
            return (
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <BookingFact label="Venue">
                  <Link
                    href={`/venues/${booking.venueId}`}
                    className="text-primary hover:underline"
                  >
                    {enquiries.find((e) => e.enquiry.id === booking.enquiryId)?.venue?.name ??
                      'Venue'}
                  </Link>
                </BookingFact>
                <BookingFact label="Window">
                  {formatDateLong(booking.dateFrom)}
                  {booking.dateTo && booking.dateTo !== booking.dateFrom
                    ? ` – ${formatDateLong(booking.dateTo)}`
                    : ''}
                </BookingFact>
                <BookingFact label="Agreed price" tnum>
                  {formatCents(booking.priceCents)}
                </BookingFact>
              </div>
            );
          })()}
          {!owner && concierge && (
            <p className="t-caption mt-4 text-ink-secondary">
              Concierge view — cancelling is a venue-console operation; the
              organiser controls booking changes on this event.
            </p>
          )}
        </section>
      )}

      {/* ── Enquiry pipeline ─────────────────────────────────────── */}
      <section className="mt-10">
        <h2 className="t-heading-sm text-ink">
          Enquiries{' '}
          <span className="tnum text-ink-secondary">({enquiries.length})</span>
        </h2>

        {enquiries.length === 0 ? (
          <div className="card-soft mt-4 p-8 text-center">
            <p className="t-caption text-ink-secondary">
              No enquiries yet. Browse the marketplace and send your brief to
              the venues that fit.
            </p>
            <Link href="/venues" className="btn-secondary mt-4">
              Browse venues
            </Link>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-4">
            {enquiries.map(({ enquiry, venue, quotes }) => {
              const liveQuote = quotes.find(
                (q) => effectiveQuoteStatus(q, today) === 'sent',
              );
              const anyQuote = quotes[quotes.length - 1];
              return (
                <article key={enquiry.id} className="card p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {venue ? (
                          <Link
                            href={`/venues/${venue.id}`}
                            className="t-body-md text-ink hover:text-primary"
                          >
                            {venue.name}
                          </Link>
                        ) : (
                          <span className="t-body-md text-ink">Venue</span>
                        )}
                        {venue && <KindBadge kind={venue.kind} />}
                      </div>
                      {enquiry.message && (
                        <p className="t-caption mt-1 max-w-xl text-ink-secondary">
                          “{enquiry.message}”
                        </p>
                      )}
                    </div>
                    <EnquiryPill status={enquiry.status} />
                  </div>

                  {anyQuote && (
                    <div className="mt-4 rounded-lg border border-hairline bg-canvas-soft p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <span className="t-display-md tnum text-ink">
                            {formatCents(anyQuote.priceCents)}
                          </span>
                          <span className="t-caption ml-2 text-ink-secondary">
                            valid until {formatDateLong(anyQuote.validUntil)}
                          </span>
                        </div>
                        <QuotePill
                          status={effectiveQuoteStatus(anyQuote, today)}
                        />
                      </div>
                      {anyQuote.inclusions && (
                        <p className="t-caption mt-2 text-ink-secondary">
                          Includes: {anyQuote.inclusions}
                        </p>
                      )}
                      {anyQuote.notes && (
                        <p className="t-caption mt-1 text-ink-secondary">
                          Note: {anyQuote.notes}
                        </p>
                      )}

                      {owner &&
                        liveQuote &&
                        enquiry.status === 'quoted' &&
                        event.status !== 'awarded' && (
                          <div className="mt-4 flex flex-wrap items-center gap-2">
                            <form action={acceptQuoteAction}>
                              <input
                                type="hidden"
                                name="quoteId"
                                value={liveQuote.id}
                              />
                              <SubmitButton
                                className="btn-primary t-button-sm"
                                pendingLabel="Booking…"
                              >
                                Accept &amp; book
                              </SubmitButton>
                            </form>
                            <form action={declineQuoteAction}>
                              <input
                                type="hidden"
                                name="quoteId"
                                value={liveQuote.id}
                              />
                              <button
                                type="submit"
                                className="btn-secondary t-button-sm"
                              >
                                Decline
                              </button>
                            </form>
                          </div>
                        )}
                    </div>
                  )}

                  {owner &&
                    (enquiry.status === 'sent' || enquiry.status === 'quoted') && (
                      <form
                        action={withdrawEnquiryAction}
                        className="mt-3 flex items-center gap-3"
                      >
                        <input
                          type="hidden"
                          name="enquiryId"
                          value={enquiry.id}
                        />
                        <button
                          type="submit"
                          className="t-caption text-ink-secondary underline-offset-2 hover:text-ink hover:underline"
                        >
                          Withdraw enquiry
                        </button>
                        {!anyQuote && (
                          <span className="t-caption text-ink-secondary">
                            — no quotation yet; the concierge team is chasing.
                          </span>
                        )}
                      </form>
                    )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

function BookingFact({
  label,
  children,
  tnum = false,
}: {
  label: string;
  children: React.ReactNode;
  tnum?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="t-micro-cap uppercase text-ink-secondary">{label}</span>
      <span className={`${tnum ? 't-body-tabular' : 't-body-md'} text-ink`}>
        {children}
      </span>
    </div>
  );
}