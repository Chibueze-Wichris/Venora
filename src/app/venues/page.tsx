import type { Metadata } from 'next';
import Link from 'next/link';
import { QueryBanner } from '@/components/query-banner';
import { VenueCard } from '@/components/venue-card';
import { parseMoneyToCents } from '@/core/money';
import {
  VENUE_KINDS,
  VENUE_KIND_LABELS,
  type VenueKind,
} from '@/core/types';
import { countByKind, type VenueSort } from '@/core/venues';
import { getApp } from '@/server/context';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Browse venues',
  description:
    'Curated event spaces across Manchester — hotels, conference centres, restaurants, coworking, galleries, and warehouses.',
};

type Search = { [key: string]: string | string[] | undefined };

const SORTS: { value: VenueSort; label: string }[] = [
  { value: 'name', label: 'Name' },
  { value: 'dayRateCents', label: 'Day rate' },
  { value: 'capacity', label: 'Capacity' },
];

function first(v: string | string[] | undefined): string {
  return Array.isArray(v) ? (v[0] ?? '') : (v ?? '');
}

export default async function VenuesPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const query = await searchParams;
  const area = first(query.area).trim();
  const kindRaw = first(query.kind);
  const kind = VENUE_KINDS.includes(kindRaw as VenueKind)
    ? (kindRaw as VenueKind)
    : undefined;
  const headcount = Number(first(query.headcount)) || undefined;
  const budgetRaw = first(query.budget).trim();
  const maxDayRateCents = budgetRaw ? (parseMoneyToCents(budgetRaw) ?? undefined) : undefined;
  const sortRaw = first(query.sort);
  const sort = SORTS.some((s) => s.value === sortRaw)
    ? (sortRaw as VenueSort)
    : 'name';

  const { service } = await getApp();
  const liveSupply = await service.directory();
  const venues = await service.directory(
    { area: area || undefined, kind, minHeadcount: headcount, maxDayRateCents },
    sort,
  );
  const counts = countByKind(liveSupply);

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-12">
      <header className="flex flex-col gap-2">
        <p className="t-micro-cap uppercase text-ink-secondary">
          Curated supply · Manchester
        </p>
        <h1 className="t-display-lg text-ink">Event spaces</h1>
        <p className="t-body-md max-w-2xl text-ink-secondary">
          Every venue is vetted by our team — capacities verified, rates
          honest. {counts && Object.values(counts).reduce((a, b) => a + (b ?? 0), 0)}{' '}
          live spaces across six kinds of room.
        </p>
      </header>

      {/* Filter bar — a GET form: filterable, shareable, no JS required */}
      <form
        method="get"
        className="card mt-8 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <label className="flex flex-col gap-1">
          <span className="label">Area</span>
          <input
            className="input input-sm"
            name="area"
            defaultValue={area}
            placeholder="Ancoats, Deansgate…"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="label">Kind</span>
          <select className="input input-sm" name="kind" defaultValue={kind ?? ''}>
            <option value="">All kinds</option>
            {VENUE_KINDS.map((k) => (
              <option key={k} value={k}>
                {VENUE_KIND_LABELS[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="label">Headcount</span>
          <input
            className="input input-sm tnum"
            name="headcount"
            type="number"
            min={1}
            defaultValue={first(query.headcount)}
            placeholder="45"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="label">Max £/day</span>
          <input
            className="input input-sm tnum"
            name="budget"
            defaultValue={budgetRaw}
            placeholder="2,000"
          />
        </label>
        <div className="flex items-end gap-2">
          <label className="flex flex-1 flex-col gap-1">
            <span className="label">Sort</span>
            <select className="input input-sm" name="sort" defaultValue={sort}>
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn-primary t-button-sm">
            Search
          </button>
        </div>
      </form>

      <QueryBanner params={query} />

      {venues.length === 0 ? (
        <div className="card-soft mt-8 p-10 text-center">
          <p className="t-heading-sm text-ink">No spaces match those filters.</p>
          <p className="t-caption mt-2 text-ink-secondary">
            Loosen the budget or headcount — or tell us what you need and the
            concierge team will source it.
          </p>
          <Link href="/" className="btn-secondary mt-4">
            Reset the search
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {venues.map((venue) => (
            <VenueCard key={venue.id} venue={venue} />
          ))}
        </div>
      )}

      <section className="card-cream mt-16 flex flex-col items-center gap-4 text-center">
        <h2 className="t-heading-lg text-ink">
          Found your room? Brief the event.
        </h2>
        <p className="t-body-md max-w-xl text-ink-secondary">
          Post one brief and let venues compete for it — quotations, validity,
          and booking all in one place.
        </p>
        <Link href="/login" className="btn-primary">
          Post an event
        </Link>
      </section>
    </main>
  );
}