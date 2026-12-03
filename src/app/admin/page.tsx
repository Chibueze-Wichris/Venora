import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { QueryBanner } from '@/components/query-banner';
import { SubmitButton } from '@/components/submit-button';
import {
  EnquiryPill,
  EventPill,
  KindBadge,
  VenueStatusPill,
} from '@/components/status-pill';
import { formatCents } from '@/core/money';
import { getApp } from '@/server/context';
import { isConcierge } from '@/server/roles';
import { readSession } from '@/server/session-cookie';
import { VENUE_KINDS, VENUE_KIND_LABELS } from '@/core/types';
import { addVenueAction } from '@/server/venue-actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Concierge queue',
};

/**
 * Concierge queue — the Venora team's view of the whole marketplace:
 * supply, demand, and the transaction pipeline, plus the form that adds
 * curated supply. Gated by role (demo mode: any signed-in user).
 */
export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const session = await readSession();
  if (!session) redirect('/login?next=%2Fadmin');

  const { service, mode } = await getApp();
  if (!isConcierge(session.email, mode)) redirect('/dashboard');

  const queue = await service.conciergeQueue();
  const confirmed = queue.bookings.filter((b) => b.status === 'confirmed');
  const gmvCents = confirmed.reduce((sum, b) => sum + b.priceCents, 0);
  const openEnquiries = queue.enquiries.filter(
    (n) => n.status === 'sent' || n.status === 'quoted',
  );

  const venueName = (id: string) =>
    queue.venues.find((v) => v.id === id)?.name ?? '—';

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-12">
      <header>
        <p className="t-micro-cap uppercase text-ink-secondary">
          Venora team · concierge
        </p>
        <h1 className="t-display-lg mt-1 text-ink">Marketplace queue</h1>
      </header>

      <QueryBanner params={query} />

      {/* ── Pipeline stats — the intelligence layer's first readout ── */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AdminTile label="Live venues" value={String(queue.venues.filter((v) => v.status === 'live').length)} />
        <AdminTile label="Event briefs" value={String(queue.events.length)} />
        <AdminTile label="Open enquiries" value={String(openEnquiries.length)} />
        <AdminTile
          label="Confirmed GMV"
          value={formatCents(gmvCents)}
          tnum
        />
      </div>

      {/* ── Enquiry pipeline ─────────────────────────────────────── */}
      <section className="mt-12">
        <h2 className="t-heading-sm text-ink">
          Enquiries{' '}
          <span className="tnum text-ink-secondary">
            ({queue.enquiries.length})
          </span>
        </h2>
        {queue.enquiries.length === 0 ? (
          <p className="t-caption mt-2 text-ink-secondary">
            No enquiries yet — the marketplace is quiet.
          </p>
        ) : (
          <div className="card mt-4 divide-hairline overflow-hidden">
            {queue.enquiries.map((enquiry) => (
              <div
                key={enquiry.id}
                className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline px-6 py-3 first:border-t-0"
              >
                <div className="min-w-0">
                  <p className="t-body-md text-ink">{venueName(enquiry.venueId)}</p>
                  <p className="t-caption text-ink-secondary">
                    {queue.events.find((e) => e.id === enquiry.eventId)?.name ??
                      'Event'}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Link
                    href={`/events/${enquiry.eventId}`}
                    className="t-caption text-primary hover:underline"
                  >
                    Open event
                  </Link>
                  <EnquiryPill status={enquiry.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ── Supply table ─────────────────────────────────────────── */}
      <section className="mt-12">
        <h2 className="t-heading-sm text-ink">
          Supply{' '}
          <span className="tnum text-ink-secondary">
            ({queue.venues.length})
          </span>
        </h2>
        <div className="card mt-4 divide-hairline overflow-hidden">
          {queue.venues.map((venue) => (
            <div
              key={venue.id}
              className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline px-6 py-3 first:border-t-0"
            >
              <div className="flex min-w-0 items-center gap-2">
                <Link
                  href={`/venues/${venue.id}`}
                  className="t-body-md text-ink hover:text-primary"
                >
                  {venue.name}
                </Link>
                <KindBadge kind={venue.kind} />
              </div>
              <div className="flex items-center gap-3">
                <span className="t-caption tnum text-ink-secondary">
                  {formatCents(venue.dayRateCents)}/day
                </span>
                <span className="t-caption text-ink-secondary">
                  {venue.operatorEmail ?? 'no operator linked'}
                </span>
                <VenueStatusPill status={venue.status} />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Events table ─────────────────────────────────────────── */}
      <section className="mt-12">
        <h2 className="t-heading-sm text-ink">Demand</h2>
        <div className="card mt-4 divide-hairline overflow-hidden">
          {queue.events.length === 0 && (
            <p className="t-caption px-6 py-4 text-ink-secondary">
              No event briefs yet.
            </p>
          )}
          {queue.events.map((event) => (
            <div
              key={event.id}
              className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline px-6 py-3 first:border-t-0"
            >
              <div className="min-w-0">
                <Link
                  href={`/events/${event.id}`}
                  className="t-body-md text-ink hover:text-primary"
                >
                  {event.name}
                </Link>
                <p className="t-caption tnum text-ink-secondary">
                  {event.headcount} delegates · {event.organiserEmail}
                </p>
              </div>
              <EventPill status={event.status} />
            </div>
          ))}
        </div>
      </section>

      {/* ── Add supply (concierge) ───────────────────────────────── */}
      <section className="mt-12">
        <h2 className="t-heading-sm text-ink">Add a venue</h2>
        <p className="t-caption mt-1 text-ink-secondary">
          Supply is curated: the concierge team onboarded every listing. Fill
          this in after a venue call.
        </p>
        <form
          action={addVenueAction}
          className="card mt-4 grid gap-4 p-8 sm:grid-cols-2"
        >
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="label">Venue name</span>
            <input className="input" name="name" required minLength={2} maxLength={120} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="label">Kind</span>
            <select className="input" name="kind" defaultValue="conference_centre">
              {VENUE_KINDS.map((k) => (
                <option key={k} value={k}>
                  {VENUE_KIND_LABELS[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="label">Area</span>
            <input className="input" name="area" required placeholder="Ancoats" maxLength={80} />
          </label>
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="label">Address</span>
            <input
              className="input"
              name="address"
              required
              placeholder="14 Miller Street, Ancoats, Manchester M1"
              maxLength={200}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="label">Theatre capacity</span>
            <input className="input tnum" name="capacityTheatre" type="number" min={0} defaultValue={0} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="label">Classroom capacity</span>
            <input className="input tnum" name="capacityClassroom" type="number" min={0} defaultValue={0} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="label">Standing capacity</span>
            <input className="input tnum" name="capacityStanding" type="number" min={0} defaultValue={0} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="label">Day rate (£)</span>
            <input className="input tnum" name="dayRate" required placeholder="1,450" maxLength={20} />
          </label>
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="label">Facilities (comma-separated)</span>
            <input className="input" name="facilities" placeholder="AV, barista bar, breakout rooms" maxLength={240} />
          </label>
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="label">Description</span>
            <textarea className="input min-h-24 resize-y" name="description" required maxLength={600} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="label">Contact email</span>
            <input className="input" name="contactEmail" type="email" required maxLength={160} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="label">Operator email (console access)</span>
            <input
              className="input"
              name="operatorEmail"
              type="email"
              placeholder="ops@venue.example"
              maxLength={160}
            />
          </label>
          <div className="sm:col-span-2">
            <SubmitButton pendingLabel="Adding…">Add venue</SubmitButton>
          </div>
        </form>
      </section>
    </main>
  );
}

function AdminTile({
  label,
  value,
  tnum = false,
}: {
  label: string;
  value: string;
  tnum?: boolean;
}) {
  return (
    <div className="card flex flex-col gap-1 p-5">
      <span className={`t-display-md text-ink ${tnum ? 'tnum' : ''}`}>
        {value}
      </span>
      <span className="t-caption text-ink-secondary">{label}</span>
    </div>
  );
}