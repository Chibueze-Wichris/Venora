"use client";

import Link from "next/link";

import { RequireRole } from "@/components/require-role";
import { StatusChip } from "@/components/ui/status";
import { EmptyState, InlineError, LoadingPanel } from "@/components/ui/states";
import { endpoints } from "@/lib/api/endpoints";
import type { Layout } from "@/lib/api/types";
import { LAYOUT_LABELS } from "@/lib/api/types";
import { money } from "@/lib/money";
import { useApi } from "@/lib/use-api";

const LAYOUT_ORDER: Layout[] = ["theatre", "classroom", "boardroom", "banquet", "u-shape", "standing"];

export default function ConsoleSpacesPage() {
  return (
    <RequireRole allow={["venue_manager"]} surface="your spaces">
      <Spaces />
    </RequireRole>
  );
}

function Spaces() {
  const { status, data, error, retry } = useApi(() => endpoints.spaces(), []);

  if (status === "loading") {
    return (
      <div className="mx-auto max-w-shell px-4 py-14 md:px-8">
        <LoadingPanel label="Loading your spaces" />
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

  return (
    <div className="mx-auto max-w-shell px-4 py-10 md:px-8 md:py-14">
      <Link href="/console" className="text-sm text-ink-muted hover:text-ink">
        ← Inbox
      </Link>

      <div className="mt-4 flex flex-col justify-between gap-2 md:flex-row md:items-end">
        <div>
          <p className="text-caption uppercase tracking-widest text-ink-muted">Venue console</p>
          <h1 className="mt-2 font-display text-headline text-ink">Your spaces</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-muted">
            {data.venue_name}. Each room is what a buyer compares — the capacities below decide which
            briefs reach you, so keep them in the layouts you actually host.
          </p>
        </div>
        <span className="chip border border-line text-ink-muted">
          {data.spaces.length} {data.spaces.length === 1 ? "space" : "spaces"}
        </span>
      </div>

      {data.spaces.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No spaces listed"
            body="A venue without rooms cannot be matched to a brief. Add each sellable room with its capacities, rates and accessibility."
          />
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {data.spaces.map((space) => {
            const capacities = space.capacities ?? {};
            const widest = Object.entries(capacities).sort((a, b) => b[1] - a[1])[0];
            return (
              <div key={space.id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl text-ink">{space.name}</h2>
                    <p className="mt-1 text-sm text-ink-muted">
                      {[space.floor, space.size_sqm ? `${space.size_sqm} m²` : null]
                        .filter(Boolean)
                        .join(" · ") || "Floor and size not recorded"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {space.step_free ? (
                      <StatusChip tone="success">Step-free</StatusChip>
                    ) : (
                      <StatusChip tone="warning">No step-free access</StatusChip>
                    )}
                    {space.breakout_rooms > 0 ? (
                      <StatusChip tone="neutral">
                        {space.breakout_rooms} breakout {space.breakout_rooms === 1 ? "room" : "rooms"}
                      </StatusChip>
                    ) : null}
                  </div>
                </div>

                <div className="mt-5 grid gap-6 md:grid-cols-12">
                  <div className="md:col-span-7">
                    <p className="text-caption uppercase tracking-widest text-ink-muted">
                      Capacities by layout
                    </p>
                    <ul className="mt-2 space-y-1.5">
                      {LAYOUT_ORDER.map((layout) => {
                        const capacity = capacities[layout];
                        return (
                          <li key={layout} className="flex items-center gap-3">
                            <span className="w-24 text-sm text-ink-muted">
                              {LAYOUT_LABELS[layout]}
                            </span>
                            <span
                              className="h-2 rounded-full bg-cobalt/70"
                              style={{
                                width: capacity ? `${Math.max(4, (capacity / 120) * 100)}%` : "0px",
                              }}
                              aria-hidden="true"
                            />
                            <span className="font-mono text-sm tabular text-ink">
                              {capacity ?? "—"}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                    {widest ? (
                      <p className="mt-3 text-caption text-ink-muted">
                        Largest configuration: {widest[1]} guests{" "}
                        {LAYOUT_LABELS[widest[0] as Layout] ?? widest[0]}. Venora never guesses a
                        layout you have not listed.
                      </p>
                    ) : null}
                  </div>

                  <div className="md:col-span-5">
                    <p className="text-caption uppercase tracking-widest text-ink-muted">Rates</p>
                    <dl className="mt-2 space-y-1.5 text-sm">
                      <div className="flex justify-between gap-3">
                        <dt className="text-ink-muted">Day rate</dt>
                        <dd className="font-mono tabular text-ink">
                          {space.day_rate_pence ? money(space.day_rate_pence) : "On request"}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-ink-muted">Hourly</dt>
                        <dd className="font-mono tabular text-ink">
                          {space.hourly_pence ? money(space.hourly_pence) : "On request"}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-ink-muted">Minimum spend</dt>
                        <dd className="font-mono tabular text-ink">
                          {space.min_spend_pence ? money(space.min_spend_pence) : "None"}
                        </dd>
                      </div>
                    </dl>

                    {(space.amenities ?? []).length > 0 ? (
                      <div className="mt-4">
                        <p className="text-caption uppercase tracking-widest text-ink-muted">
                          Amenities
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {(space.amenities ?? []).map((amenity) => (
                            <span
                              key={amenity}
                              className="rounded-full border border-line px-2 py-0.5 text-caption capitalize text-ink-muted"
                            >
                              {amenity.replace(/_/g, " ")}
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="mt-8 text-sm text-ink-muted">
        Need a room added or a capacity corrected?{" "}
        <a href="mailto:ops@venora.co.uk" className="text-cobalt hover:underline">
          Message Venora ops
        </a>{" "}
        — changes are made by a person, not a form, until we get this area right.
      </p>
    </div>
  );
}
