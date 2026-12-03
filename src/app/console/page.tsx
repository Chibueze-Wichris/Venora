import type { Metadata } from 'next';
import Link from 'next/link';
import { QueryBanner } from '@/components/query-banner';
import { SubmitButton } from '@/components/submit-button';
import {
  BookingPill,
  EnquiryPill,
  KindBadge,
  QuotePill,
} from '@/components/status-pill';
import { formatDateLong, todayISO } from '@/core/dates';
import { effectiveQuoteStatus } from '@/core/booking';
import { formatCents } from '@/core/money';
import { getApp } from '@/server/context';
import { operatesVenue } from '@/server/roles';
import { readSession } from '@/server/session-cookie';
import {
  cancelBookingAction,
  sendQuoteAction,
} from '@/server/venue-actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Venue console',
};

type Search = { [key: string]: string | string[] | undefined };

function first(v: string | string[] | undefined): string {
  return Array.isArray(v) ? (v[0] ?? '') : (v ?? '');
}

/**
 * Venue console — the operator side of the platform (PLAN §11). In demo
 * (memory) mode everyone signed in is a concierge and can operate any
 * venue; in production the console is limited to venues whose
 * `operatorEmail` matches the session (plus VENORA_CONCIERGE_EMAILS).
 */
export default async function ConsolePage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const query = await searchParams;
  const session = await readSession();
  if (!session) return null; // middleware guarantees a session

  const { store, service, mode } = await getApp();
  const allVenues = await service.directory({ includeNonLive: true });
  const myVenues = allVenues.filter((v) =>
    operatesVenue(session.email, v.operatorEmail, mode),
  );

  if (myVenues.length === 0) {
    return (
      <main className="mx-auto w-full max-w-3xl px-6 py-12">
        <h1 className="t-display-lg text-ink">Venue console</h1>
        <div className="card-soft mt-6 p-8 text-center">
          <p className="t-heading-sm text-ink">
            No venues are linked to your account.
          </p>
          <p className="t-caption mt-2 text-ink-secondary">
            Venues are onboarded by the Venora concierge team. Ask us to link
            your venue to <span className="tnum">{session.email}</span>.
          </p>
        </div>
      </main>
    );
  }

  const requested = first(query.venue);
  const venue =
    myVenues.find((v) => v.id === requested) ?? myVenues[0];
  const view = await service.consoleForVenue(venue.id);
  const today = todayISO();

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="t-micro-cap uppercase text-ink-secondary">
            Venue console
          </p>
          <h1 className="t-display-lg mt-1 text-ink">{venue.name}</h1>
          <div className="mt-2 flex items-center gap-2">
            <KindBadge kind={venue.kind} />
            <span className="t-caption text-ink-secondary">
              {venue.area} · from{' '}
              <span className="tnum">{formatCents(venue.dayRateCents)}</span>/day
            </span>
          </div>
        </div>
      </header>

      <QueryBanner params={query} />

      {myVenues.length > 1 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {myVenues.map((v) => (
            <Link
              key={v.id}
              href={`/console?venue=${v.id}`}
              className={`pill ${v.id === venue.id ? 'pill-indigo' : 'pill-mute'}`}
            >
              {v.name}
            </Link>
          ))}
        </div>
      )}

      {/* ── Enquiries inbox ──────────────────────────────────────── */}
      <section className="mt-10">
        <h2 className="t-heading-sm text-ink">
          Enquiries{' '}
          <span className="tnum text-ink-secondary">
            ({view.enquiries.length})
          </span>
        </h2>
        {view.enquiries.length === 0 ? (
          <p className="t-caption mt-2 text-ink-secondary">
            No enquiries yet. Keep the listing sharp — good facilities copy
            converts briefs into quotes.
          </p>
        ) : (
          <div className="mt-4 flex flex-col gap-4">
            {view.enquiries.map(({ enquiry, event, quotes }) => {
              const activeQuote = quotes.find(
                (q) => effectiveQuoteStatus(q, today) === 'sent',
              );
              return (
                <article key={enquiry.id} className="card p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="t-body-md text-ink">
                        {event?.name ?? 'Event'}
                        {event && (
                          <span className="text-ink-secondary">
                            {' '}
                            · <span className="tnum">{event.headcount}</span>{' '}
                            delegates
                          </span>
                        )}
                      </p>
                      <p className="t-caption text-ink-secondary">
                        {event
                          ? `${formatDateLong(event.dateFrom)}${
                              event.dateTo && event.dateTo !== event.dateFrom
                                ? ` – ${formatDateLong(event.dateTo)}`
                                : ''
                            }`
                          : '—'}
                        {event?.budgetCents != null && (
                          <>
                            {' '}
                            · budget{' '}
                            <span className="tnum">
                              {formatCents(event.budgetCents)}
                            </span>
                          </>
                        )}
                      </p>
                      {enquiry.message && (
                        <p className="t-caption mt-2 max-w-xl text-ink-secondary">
                          “{enquiry.message}”
                        </p>
                      )}
                    </div>
                    <EnquiryPill status={enquiry.status} />
                  </div>

                  {activeQuote && (
                    <p className="t-caption mt-3 text-ink-secondary">
                      Quoted <span className="tnum">{formatCents(activeQuote.priceCents)}</span>,
                      valid until {formatDateLong(activeQuote.validUntil)}.
                    </p>
                  )}

                  {enquiry.status === 'sent' && (
                    <form
                      action={sendQuoteAction}
                      className="mt-4 grid gap-3 rounded-lg border border-hairline bg-canvas-soft p-4 sm:grid-cols-4"
                    >
                      <input type="hidden" name="enquiryId" value={enquiry.id} />
                      <label className="flex flex-col gap-1">
                        <span className="label">Price (£)</span>
                        <input
                          className="input input-sm tnum"
                          name="price"
                          required
                          placeholder="4,100"
                          maxLength={20}
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="label">Valid until</span>
                        <input
                          className="input input-sm"
                          name="validUntil"
                          type="date"
                        />
                      </label>
                      <label className="flex flex-col gap-1 sm:col-span-2">
                        <span className="label">Inclusions</span>
                        <input
                          className="input input-sm"
                          name="inclusions"
                          placeholder="Rooms, AV, coffee breaks…"
                          maxLength={240}
                        />
                      </label>
                      <div className="sm:col-span-4">
                        <SubmitButton
                          className="btn-primary t-button-sm"
                          pendingLabel="Sending…"
                        >
                          Send quotation
                        </SubmitButton>
                      </div>
                    </form>
                  )}

                  {quotes
                    .filter((q) => !activeQuote || q.id !== activeQuote.id)
                    .map((q) => (
                      <p key={q.id} className="t-caption mt-2 text-ink-secondary">
                        <QuotePill status={effectiveQuoteStatus(q, today)} />{' '}
                        <span className="tnum">{formatCents(q.priceCents)}</span>{' '}
                        · {formatDateLong(q.validUntil)}
                      </p>
                    ))}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* ── Bookings ─────────────────────────────────────────────── */}
      <section className="mt-12">
        <h2 className="t-heading-sm text-ink">Bookings</h2>
        {view.bookings.length === 0 ? (
          <p className="t-caption mt-2 text-ink-secondary">
            Nothing booked yet — quote fast, quote complete.
          </p>
        ) : (
          <div className="card mt-4 divide-hairline overflow-hidden">
            {view.bookings.map((booking) => (
              <div
                key={booking.id}
                className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline px-6 py-4 first:border-t-0"
              >
                <div>
                  <p className="t-body-md text-ink">
                    {formatDateLong(booking.dateFrom)}
                    {booking.dateTo && booking.dateTo !== booking.dateFrom
                      ? ` – ${formatDateLong(booking.dateTo)}`
                      : ''}{' '}
                    · <span className="tnum">{booking.headcount}</span> delegates
                  </p>
                  <p className="t-caption tnum text-ink-secondary">
                    {formatCents(booking.priceCents)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <BookingPill status={booking.status} />
                  {booking.status === 'confirmed' && (
                    <form action={cancelBookingAction}>
                      <input
                        type="hidden"
                        name="bookingId"
                        value={booking.id}
                      />
                      <button
                        type="submit"
                        className="btn-danger t-button-sm"
                      >
                        Cancel
                      </button>
                    </form>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}