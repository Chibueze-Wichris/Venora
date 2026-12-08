"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";

import { PhotoPlaceholder } from "@/components/ui/photo-placeholder";
import { VerifiedBadge } from "@/components/ui/status";
import { EmptyState, InlineError, LoadingPanel } from "@/components/ui/states";
import { endpoints } from "@/lib/api/endpoints";
import type { VenueSummary } from "@/lib/api/types";
import { money, rate } from "@/lib/money";
import { useApi } from "@/lib/use-api";

const FILTERS = [
  { key: "all", label: "All venues" },
  { key: "classroom", label: "Classroom 60+" },
  { key: "theatre", label: "Theatre 100+" },
  { key: "boardroom", label: "Boardroom 12+" },
  { key: "banquet", label: "Dining 40+" },
] as const;

const CAPACITY: Record<string, number> = {
  classroom: 60,
  theatre: 100,
  boardroom: 12,
  banquet: 40,
};

const KIND_LABELS: Record<string, string> = {
  conference_centre: "Conference centre",
  event_venue: "Event venue",
  training_venue: "Training venue",
  restaurant: "Restaurant",
  coworking: "Coworking",
  hotel: "Hotel",
};

export default function VenuesPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-shell px-4 py-16 md:px-8"><LoadingPanel /></div>}>
      <VenuesView />
    </Suspense>
  );
}

function VenuesView() {
  const params = useSearchParams();
  const initial = params.get("layout") ?? "all";
  const [layout, setLayout] = useState<string>(initial);
  const [budget, setBudget] = useState<number | null>(null);
  const [selected, setSelected] = useState<string[]>([]);

  const query = useMemo(() => {
    if (layout === "all") return {};
    return { layout, min_capacity: CAPACITY[layout] ?? undefined, budget_pence: budget ?? undefined };
  }, [layout, budget]);

  const { status, data, error, retry } = useApi(
    () => endpoints.venues(query),
    [layout, budget],
  );

  function toggle(id: string) {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  return (
    <div className="mx-auto max-w-shell px-4 py-10 md:px-8 md:py-14">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-caption uppercase tracking-widest text-ink-muted">Leicester</p>
          <h1 className="mt-2 font-display text-headline text-ink">Verified venues</h1>
          <p className="mt-2 max-w-xl text-sm text-ink-muted">
            Every venue here has passed the five-point check: address, photographs, capacities,
            pricing rules and cancellation terms.
          </p>
        </div>
        <Link href="/briefs/new" className="btn btn-primary">
          Describe an event instead
        </Link>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Filter rail */}
        <aside className="lg:col-span-3" aria-label="Filters">
          <div className="rounded-xl border border-line bg-surface p-5">
            <p className="text-caption uppercase tracking-widest text-ink-muted">Room use</p>
            <div className="mt-3 flex flex-wrap gap-2 lg:flex-col lg:items-start">
              {FILTERS.map((filter) => (
                <button
                  key={filter.key}
                  type="button"
                  onClick={() => setLayout(filter.key)}
                  aria-pressed={layout === filter.key}
                  className={`rounded-full px-3 py-2 text-sm transition-colors lg:w-full lg:rounded-md lg:text-left ${
                    layout === filter.key
                      ? "bg-cobalt text-white"
                      : "text-ink-muted hover:bg-surface-raised hover:text-ink"
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>

            <div className="mt-6 border-t border-line pt-5">
              <label htmlFor="budget" className="label">
                Maximum day rate
              </label>
              <input
                id="budget"
                type="range"
                min={20000}
                max={150000}
                step={5000}
                value={budget ?? 150000}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  setBudget(value >= 150000 ? null : value);
                }}
                className="mt-3 w-full accent-cobalt"
              />
              <p className="mt-2 font-mono text-sm tabular text-ink">
                {budget ? `Up to ${money(budget)}` : "Any budget"}
              </p>
            </div>

            <p className="mt-6 border-t border-line pt-5 text-caption text-ink-muted">
              Capacity filters use the layout&apos;s real seat count, not a headline maximum. A room
              that seats 180 theatre but 60 classroom is not shown for a 100-seat workshop.
            </p>
          </div>
        </aside>

        {/* Results */}
        <div className="lg:col-span-9">
          {status === "loading" ? <LoadingPanel label="Loading venues" /> : null}
          {status === "error" && error ? <InlineError error={error} onRetry={retry} /> : null}

          {status === "ready" && data ? (
            (data.venues ?? []).length === 0 ? (
              <EmptyState
                title="No venue matches those filters"
                body="Try a wider layout or a higher day rate. Nothing is hidden to make the list look fuller."
                action={
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setLayout("all");
                      setBudget(null);
                    }}
                  >
                    Clear filters
                  </button>
                }
              />
            ) : (
              <>
                <div className="mb-4 flex items-center justify-between">
                  <p className="text-sm text-ink-muted">
                    <span className="font-mono tabular text-ink">{data.total}</span> venues
                    {selected.length > 0 ? (
                      <>
                        {" "}
                        · <span className="font-mono tabular text-ink">{selected.length}</span>{" "}
                        selected
                      </>
                    ) : null}
                  </p>
                  <p className="text-caption uppercase tracking-widest text-ink-muted">
                    Likely availability · venue to confirm
                  </p>
                </div>

                <ul className="grid gap-5 sm:grid-cols-2">
                  {(data.venues ?? []).map((venue) => (
                    <VenueCard
                      key={venue.id}
                      venue={venue}
                      selected={selected.includes(venue.id)}
                      onToggle={() => toggle(venue.id)}
                    />
                  ))}
                </ul>
              </>
            )
          ) : null}
        </div>
      </div>

      {selected.length > 0 ? (
        <div className="sticky bottom-4 z-20 mt-8">
          <div className="mx-auto flex max-w-3xl flex-col items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4 shadow-pop sm:flex-row">
            <p className="text-sm text-ink">
              <span className="font-mono tabular">{selected.length}</span>{" "}
              {selected.length === 1 ? "venue" : "venues"} selected for a quote
            </p>
            <div className="flex gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => setSelected([])}>
                Clear
              </button>
              <Link
                href={`/briefs/new?venues=${selected.join(",")}`}
                className="btn btn-primary"
              >
                Continue to brief
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function VenueCard({
  venue,
  selected,
  onToggle,
}: {
  venue: VenueSummary;
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <li className="group">
      <article className="card h-full overflow-hidden">
        <PhotoPlaceholder ratio="aspect-[16/9]" className="rounded-none border-0 border-b" />
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl leading-tight text-ink">
                <Link href={`/venues/${venue.id}`} className="hover:text-cobalt">
                  {venue.name}
                </Link>
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                {KIND_LABELS[venue.kind] ?? venue.kind} · {venue.area}
                {venue.station_walk_minutes ? ` · ${venue.station_walk_minutes} min from station` : ""}
              </p>
            </div>
            {venue.verified ? <VerifiedBadge compact /> : null}
          </div>

          <p className="mt-3 line-clamp-2 text-sm text-ink-muted">{venue.summary}</p>

          <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4">
            <div>
              <dt className="text-caption uppercase tracking-widest text-ink-muted">From</dt>
              <dd className="mt-1 font-mono text-lg tabular text-ink">
                {rate(venue.min_day_rate_pence)}
              </dd>
            </div>
            <div>
              <dt className="text-caption uppercase tracking-widest text-ink-muted">
                Seats (classroom)
              </dt>
              <dd className="mt-1 font-mono text-lg tabular text-ink">
                {venue.max_classroom ?? "—"}
              </dd>
            </div>
          </dl>

          <div className="mt-4 flex items-center justify-between gap-2">
            <Link href={`/venues/${venue.id}`} className="btn btn-secondary flex-1">
              View spaces
            </Link>
            <button
              type="button"
              onClick={onToggle}
              aria-pressed={selected}
              className={`btn ${selected ? "btn-primary" : "btn-secondary"} flex-1`}
            >
              {selected ? "Selected" : "Compare"}
            </button>
          </div>
        </div>
      </article>
    </li>
  );
}
