import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { QueryBanner } from '@/components/query-banner';
import { SubmitButton } from '@/components/submit-button';
import { KindBadge } from '@/components/status-pill';
import { venueImageFor } from '@/core/venue-images';
import { formatDateLong } from '@/core/dates';
import { formatCents } from '@/core/money';
import { getApp } from '@/server/context';
import { readSession } from '@/server/session-cookie';
import { submitEnquiryAction } from '@/server/venue-actions';

export const dynamic = 'force-dynamic';

type Search = { [key: string]: string | string[] | undefined };

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { service } = await getApp();
  const venue = await service.venue(id);
  return {
    title: venue ? `${venue.name} — ${venue.area}` : 'Venue',
    description: venue?.description.slice(0, 140),
  };
}

export default async function VenueDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Search>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const { service } = await getApp();
  const venue = await service.venue(id);
  if (!venue || venue.status !== 'live') notFound();

  const session = await readSession();
  const events = session
    ? await service.organiserEvents(session.email)
    : [];
  const openEvents = events.filter(
    (e) => e.status === 'sourcing' || e.status === 'draft',
  );

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-12">
      <Link
        href="/venues"
        className="t-caption text-ink-secondary hover:text-ink"
      >
        ← All venues
      </Link>

      <div className="relative mt-4 aspect-[21/9] w-full overflow-hidden rounded-xl bg-canvas-soft sm:aspect-[8/3]">
        <img
          src={venueImageFor(venue.kind)}
          alt={`${venue.name} — ${venue.area}, Manchester`}
          className="h-full w-full object-cover"
        />
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_360px]">
        {/* ── Left: the venue ─────────────────────────────────────── */}
        <div className="flex flex-col gap-8">
          <header className="flex flex-col gap-2">
            <div className="flex items-center gap-3">
              <h1 className="t-display-lg text-ink">{venue.name}</h1>
              <KindBadge kind={venue.kind} />
            </div>
            <p className="t-body-md text-ink-secondary">
              {venue.area}, Manchester · {venue.address}
            </p>
          </header>

          <section className="card grid gap-px overflow-hidden sm:grid-cols-4">
            <Spec label="Theatre style" value={venue.capacityTheatre} />
            <Spec label="Classroom" value={venue.capacityClassroom} />
            <Spec label="Standing" value={venue.capacityStanding} />
            <div className="flex flex-col gap-1 bg-canvas-soft p-4">
              <span className="t-micro-cap uppercase text-ink-secondary">
                From
              </span>
              <span className="t-display-md tnum text-ink">
                {formatCents(venue.dayRateCents)}
              </span>
              <span className="t-micro-cap text-ink-secondary">per day</span>
            </div>
          </section>

          <section>
            <h2 className="t-heading-sm text-ink">About this space</h2>
            <p className="t-body-md mt-3 leading-relaxed text-ink-secondary">
              {venue.description}
            </p>
          </section>

          {venue.facilities.length > 0 && (
            <section>
              <h2 className="t-heading-sm text-ink">Facilities</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {venue.facilities.map((f) => (
                  <span key={f} className="pill-mute">
                    {f}
                  </span>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* ── Right: sticky enquiry rail (Airbnb reservation-card pattern) ── */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card-lift flex flex-col gap-4 rounded-xl p-6">
            <div className="flex items-baseline justify-between">
              <span className="t-display-md tnum text-ink">
                {formatCents(venue.dayRateCents)}
              </span>
              <span className="t-caption text-ink-secondary">per day</span>
            </div>

            <QueryBanner params={query} />

            {!session ? (
              <div className="flex flex-col gap-3">
                <p className="t-caption text-ink-secondary">
                  Sign in to enquire about this space. New here? Any email
                  works in demo mode.
                </p>
                <Link
                  href={`/login?next=${encodeURIComponent(`/venues/${venue.id}`)}`}
                  className="btn-primary w-full"
                >
                  Sign in to enquire
                </Link>
              </div>
            ) : openEvents.length === 0 ? (
              <div className="flex flex-col gap-3">
                <p className="t-caption text-ink-secondary">
                  Enquiries run against an event brief. Create one — it takes
                  a minute.
                </p>
                <Link href="/events/new" className="btn-primary w-full">
                  Create event brief
                </Link>
              </div>
            ) : (
              <form
                action={submitEnquiryAction}
                className="flex flex-col gap-3"
              >
                <input type="hidden" name="venueId" value={venue.id} />
                <label className="flex flex-col gap-1">
                  <span className="label">Your event</span>
                  <select
                    className="input input-sm"
                    name="eventId"
                    required
                    defaultValue=""
                  >
                    <option value="" disabled>
                      Choose an event…
                    </option>
                    {openEvents.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name} · {formatDateLong(e.dateFrom)} · {e.headcount} pax
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="label">Message (optional)</span>
                  <textarea
                    className="input input-sm min-h-24 resize-y"
                    name="message"
                    maxLength={600}
                    placeholder="Room setup, AV needs, catering, timings…"
                  />
                </label>
                <SubmitButton className="btn-primary w-full" pendingLabel="Sending…">
                  Send enquiry
                </SubmitButton>
                <p className="t-micro text-ink-secondary">
                  The venue and our concierge team both receive it. You can
                  withdraw any time before a quote lands.
                </p>
              </form>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}

function Spec({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col gap-1 bg-canvas-soft p-4">
      <span className="t-micro-cap uppercase text-ink-secondary">{label}</span>
      <span className="t-display-md tnum text-ink">{value || '—'}</span>
      <span className="t-micro-cap text-ink-secondary">delegates</span>
    </div>
  );
}