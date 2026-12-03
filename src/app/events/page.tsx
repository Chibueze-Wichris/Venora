import type { Metadata } from 'next';
import Link from 'next/link';
import { QueryBanner } from '@/components/query-banner';
import { EventPill } from '@/components/status-pill';
import { formatDateShort } from '@/core/dates';
import { formatCents } from '@/core/money';
import { getApp } from '@/server/context';
import { readSession } from '@/server/session-cookie';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Events',
};

type Search = { [key: string]: string | string[] | undefined };

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const query = await searchParams;
  const session = await readSession();
  if (!session) return null; // middleware guarantees a session

  const { service } = await getApp();
  const events = await service.organiserEvents(session.email);
  const rows = await Promise.all(
    events.map(async (event) => {
      const enquiries = await service.enquiriesForEvent(event.id);
      return {
        event,
        enquiryCount: enquiries.length,
        liveCount: enquiries.filter(
          (e) => e.enquiry.status === 'sent' || e.enquiry.status === 'quoted',
        ).length,
        quotedCount: enquiries.filter((e) => e.enquiry.status === 'quoted').length,
      };
    }),
  );

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="t-micro-cap uppercase text-ink-secondary">
            Your event briefs
          </p>
          <h1 className="t-display-lg mt-1 text-ink">Events</h1>
        </div>
        <Link href="/events/new" className="btn-primary">
          New event brief
        </Link>
      </header>

      <QueryBanner params={query} />

      {rows.length === 0 ? (
        <div className="card-soft mt-8 p-10 text-center">
          <p className="t-heading-sm text-ink">No events yet.</p>
          <p className="t-caption mt-2 text-ink-secondary">
            Brief your first event and start collecting quotations.
          </p>
          <Link href="/events/new" className="btn-primary mt-4">
            Create event brief
          </Link>
        </div>
      ) : (
        <div className="card mt-8 divide-hairline overflow-hidden">
          {rows.map(({ event, enquiryCount, liveCount, quotedCount }) => (
            <Link
              key={event.id}
              href={`/events/${event.id}`}
              className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline px-6 py-4 first:border-t-0 hover:bg-canvas-soft"
            >
              <div className="min-w-0">
                <p className="t-body-md text-ink">{event.name}</p>
                <p className="t-caption text-ink-secondary">
                  {formatDateShort(event.dateFrom)}
                  {event.dateTo && event.dateTo !== event.dateFrom
                    ? ` – ${formatDateShort(event.dateTo)}`
                    : ''}{' '}
                  · <span className="tnum">{event.headcount}</span> delegates
                  {event.budgetCents !== null && (
                    <>
                      {' '}· budget <span className="tnum">{formatCents(event.budgetCents)}</span>
                    </>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {quotedCount > 0 && (
                  <span className="pill-warn tnum">
                    {quotedCount} quote{quotedCount === 1 ? '' : 's'} in
                  </span>
                )}
                {liveCount > 0 && quotedCount === 0 && (
                  <span className="t-caption text-ink-secondary tnum">
                    {liveCount} open
                  </span>
                )}
                {enquiryCount > 0 && (
                  <span className="t-caption text-ink-secondary tnum">
                    {enquiryCount} enquiries
                  </span>
                )}
                <EventPill status={event.status} />
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}