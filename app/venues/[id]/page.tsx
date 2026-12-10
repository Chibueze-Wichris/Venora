"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import { PhotoPlaceholder } from "@/components/ui/photo-placeholder";
import { StatusChip, VerifiedBadge } from "@/components/ui/status";
import { InlineError, LoadingPanel } from "@/components/ui/states";
import { endpoints } from "@/lib/api/endpoints";
import { LAYOUT_LABELS, type Layout, type Space } from "@/lib/api/types";
import { money } from "@/lib/money";
import { useApi } from "@/lib/use-api";

const AMENITY_LABELS: Record<string, string> = {
  step_free: "Step-free access",
  projector: "Projector & screen",
  screen: "Screen",
  wifi: "Wi-Fi",
  catering: "On-site catering",
  parking: "Parking",
  natural_light: "Natural light",
  video_conf: "Video conferencing",
  whiteboard: "Whiteboard",
  licensed_bar: "Licensed bar",
  quiet: "Quiet",
};

const LAYOUTS: Layout[] = ["classroom", "theatre", "boardroom", "banquet", "u-shape", "standing"];

export default function VenueDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const [layout, setLayout] = useState<Layout>("classroom");
  const [selectedSpace, setSelectedSpace] = useState<string | null>(null);

  const { status, data, error, retry } = useApi(
    () => endpoints.venue(id as string),
    [id],
  );

  if (status === "loading") {
    return (
      <div className="mx-auto max-w-shell px-4 py-14 md:px-8">
        <LoadingPanel label="Loading venue" />
      </div>
    );
  }

  if (status === "error" || !data) {
    return (
      <div className="mx-auto max-w-shell px-4 py-14 md:px-8">
        {error ? <InlineError error={error} onRetry={retry} /> : null}
      </div>
    );
  }

  // The generated types are honest: a list field with a default *may* be absent.
  // Normalise once here rather than sprinkling guards through the markup.
  const spaces = data.spaces ?? [];
  const active = spaces.find((space) => space.id === selectedSpace) ?? spaces[0];

  return (
    <div className="mx-auto max-w-shell px-4 py-8 md:px-8 md:py-12">
      <nav aria-label="Breadcrumb" className="text-sm text-ink-muted">
        <Link href="/venues" className="hover:text-ink">
          Venues
        </Link>
        <span aria-hidden="true"> / </span>
        <span className="text-ink">{data.name}</span>
      </nav>

      <header className="mt-4 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-headline text-ink">{data.name}</h1>
            {data.verified ? <VerifiedBadge /> : null}
          </div>
          <p className="mt-2 text-sm text-ink-muted">
            {data.address_line ? `${data.address_line} · ` : ""}
            {data.area}
            {data.postcode ? ` · ${data.postcode}` : ""}
            {data.station_walk_minutes
              ? ` · ${data.station_walk_minutes} min walk from Leicester station`
              : ""}
          </p>
        </div>
        <Link
          href={`/briefs/new?venue=${data.id}`}
          className="btn btn-primary min-h-[48px] px-5"
        >
          Request a quote
        </Link>
      </header>

      {/* Photo grid: honest placeholders until real photography is verified */}
      <div className="mt-6 grid gap-2 md:grid-cols-3">
        <PhotoPlaceholder className="md:col-span-2" ratio="aspect-[16/9]" />
        <div className="grid gap-2">
          <PhotoPlaceholder ratio="aspect-[16/9]" label="Photos pending" />
          <PhotoPlaceholder ratio="aspect-[16/9]" label="Photos pending" />
        </div>
      </div>
      <p className="mt-2 text-caption text-ink-muted">
        No photography has been verified for this venue yet. We show a labelled placeholder rather
        than an image of a different room.
      </p>

      <div className="mt-10 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <section aria-labelledby="about">
            <h2 id="about" className="font-display text-3xl text-ink">
              About the venue
            </h2>
            <p className="mt-3 max-w-prose text-body leading-relaxed text-ink-muted">
              {data.summary}
            </p>
          </section>

          {/* Spaces */}
          <section className="mt-10" aria-labelledby="spaces">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <h2 id="spaces" className="font-display text-3xl text-ink">
                {spaces.length} rentable {spaces.length === 1 ? "space" : "spaces"}
              </h2>
              <div className="flex flex-wrap gap-1" role="group" aria-label="Seating layout">
                {LAYOUTS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setLayout(key)}
                    aria-pressed={layout === key}
                    className={`rounded-full px-3 py-1.5 text-caption uppercase tracking-wide transition-colors ${
                      layout === key
                        ? "bg-ink text-canvas"
                        : "border border-line text-ink-muted hover:text-ink"
                    }`}
                  >
                    {LAYOUT_LABELS[key]}
                  </button>
                ))}
              </div>
            </div>

            <ul className="mt-5 space-y-4">
              {spaces.map((space) => (
                <SpaceRow
                  key={space.id}
                  space={space}
                  layout={layout}
                  active={active?.id === space.id}
                  onSelect={() => setSelectedSpace(space.id)}
                />
              ))}
            </ul>
          </section>

          {/* Amenities */}
          <section className="mt-10" aria-labelledby="amenities">
            <h2 id="amenities" className="font-display text-3xl text-ink">
              What is included
            </h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {Array.from(new Set(spaces.flatMap((space) => space.amenities ?? []))).map((key) => (
                <li key={key}>
                  <StatusChip>{AMENITY_LABELS[key] ?? key}</StatusChip>
                </li>
              ))}
            </ul>
          </section>

          {/* Terms */}
          <section className="mt-10" aria-labelledby="terms">
            <h2 id="terms" className="font-display text-3xl text-ink">
              Booking terms
            </h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-line bg-surface p-4">
                <dt className="text-caption uppercase tracking-widest text-ink-muted">
                  Cancellation
                </dt>
                <dd className="mt-1 text-sm text-ink">{data.cancellation_terms ?? "Not supplied yet"}</dd>
              </div>
              <div className="rounded-lg border border-line bg-surface p-4">
                <dt className="text-caption uppercase tracking-widest text-ink-muted">Deposit</dt>
                <dd className="mt-1 text-sm text-ink">
                  {data.deposit_percent}% on confirmation
                </dd>
              </div>
              <div className="rounded-lg border border-line bg-surface p-4">
                <dt className="text-caption uppercase tracking-widest text-ink-muted">
                  Reply promise
                </dt>
                <dd className="mt-1 text-sm text-ink">Within {data.response_hours_target} hours</dd>
              </div>
              <div className="rounded-lg border border-line bg-surface p-4">
                <dt className="text-caption uppercase tracking-widest text-ink-muted">
                  Availability
                </dt>
                <dd className="mt-1 text-sm text-ink">
                  Likely available — the venue confirms the date
                </dd>
              </div>
            </dl>
          </section>
        </div>

        {/* Sticky quote card */}
        <aside className="lg:col-span-4">
          <div className="lg:sticky lg:top-24">
            <div className="card p-5">
              <p className="text-caption uppercase tracking-widest text-ink-muted">Your selection</p>
              <p className="mt-2 font-display text-2xl text-ink">{active?.name ?? "Choose a space"}</p>

              {active ? (
                <>
                  <dl className="mt-4 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-ink-muted">Seats {LAYOUT_LABELS[layout].toLowerCase()}</dt>
                      <dd className="font-mono tabular text-ink">
                        {active.capacities?.[layout] ?? "—"}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-ink-muted">Day rate</dt>
                      <dd className="font-mono tabular text-ink">{money(active.day_rate_pence)}</dd>
                    </div>
                    {active.min_spend_pence ? (
                      <div className="flex justify-between">
                        <dt className="text-ink-muted">Minimum spend</dt>
                        <dd className="font-mono tabular text-ink">
                          {money(active.min_spend_pence)}
                        </dd>
                      </div>
                    ) : null}
                    <div className="flex justify-between">
                      <dt className="text-ink-muted">Breakout rooms</dt>
                      <dd className="font-mono tabular text-ink">{active.breakout_rooms}</dd>
                    </div>
                  </dl>

                  <div className="mt-4 rounded-lg bg-surface-raised p-3">
                    <p className="text-caption uppercase tracking-widest text-ink-muted">
                      Estimated from
                    </p>
                    <p className="font-mono text-2xl tabular text-ink">
                      {money(active.min_spend_pence ?? active.day_rate_pence)}
                    </p>
                    <p className="mt-1 text-caption text-ink-muted">
                      Room only. Catering, AV and parking are itemised in the quote — this is not a
                      total.
                    </p>
                  </div>

                  <Link
                    href={`/briefs/new?venue=${data.id}&space=${active.id}`}
                    className="btn btn-primary mt-4 w-full"
                  >
                    Request a quote
                  </Link>
                  <Link href="/compare" className="btn btn-ghost mt-2 w-full">
                    See how quotes compare
                  </Link>
                </>
              ) : null}
            </div>

            <p className="mt-3 px-1 text-caption text-ink-muted">
              Prices are set by the venue. Venora does not add a buyer fee, and does not adjust a
              venue&apos;s prices.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function SpaceRow({
  space,
  layout,
  active,
  onSelect,
}: {
  space: Space;
  layout: Layout;
  active: boolean;
  onSelect: () => void;
}) {
  const capacity = space.capacities[layout] ?? 0;
  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={active}
        className={`w-full rounded-xl border p-5 text-left transition-colors ${
          active ? "border-cobalt bg-cobalt/5" : "border-line bg-surface hover:border-cobalt/40"
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="flex items-center gap-2">
              <span className="font-display text-xl text-ink">{space.name}</span>
              {active ? (
                <span className="chip border border-cobalt/25 bg-cobalt/10 text-cobalt">Selected</span>
              ) : null}
            </span>
            <span className="mt-1 block text-sm text-ink-muted">
              {space.size_sqm ? `${space.size_sqm} m² · ` : ""}
              {space.floor ? `${space.floor} floor · ` : ""}
              {space.step_free ? "Step-free" : "Not step-free"}
              {space.breakout_rooms ? ` · ${space.breakout_rooms} breakout` : " · no breakout"}
            </span>
          </div>
          <span className="text-right">
            <span className="block font-mono text-lg tabular text-ink">
              {money(space.day_rate_pence)}
            </span>
            <span className="text-caption text-ink-muted">per day</span>
          </span>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3 sm:grid-cols-6">
          {LAYOUTS.map((key) => {
            const seats = space.capacities[key];
            if (!seats) return null;
            return (
              <span key={key} className="text-caption">
                <span className="block text-ink-muted">{LAYOUT_LABELS[key]}</span>
                <span
                  className={`font-mono tabular ${
                    key === layout ? "text-base text-ink" : "text-sm text-ink-muted"
                  }`}
                >
                  {seats}
                </span>
              </span>
            );
          })}
        </div>

        {key(layout, capacity)}
      </button>
    </li>
  );
}

/** A capacity of 0 for the chosen layout is a real constraint, stated plainly. */
function key(layout: Layout, capacity: number) {
  if (capacity > 0) return null;
  return (
    <p className="mt-3 text-caption text-warning">
      Not set up for {LAYOUT_LABELS[layout].toLowerCase()} seating.
    </p>
  );
}
