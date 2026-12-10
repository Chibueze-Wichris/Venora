"use client";

import Link from "next/link";
import { useState } from "react";

import { RequireRole } from "@/components/require-role";
import { Button } from "@/components/ui/button";
import { Alert, StatusChip } from "@/components/ui/status";
import { EmptyState, InlineError, LoadingPanel } from "@/components/ui/states";
import { ApiError } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import type { AdminOverview, VerificationRow } from "@/lib/api/types";
import { longDate } from "@/lib/dates";
import { money } from "@/lib/money";
import { useApi } from "@/lib/use-api";

/**
 * The checks a venue must pass before the champagne badge appears.
 *
 * Kept in the UI only for labelling; the API owns the list and enforces it, so
 * a tampered client cannot verify a venue that has not done the work.
 */
const CHECK_LABELS: Record<string, { label: string; help: string }> = {
  info_address: { label: "Address & contact", help: "Real address, phone, and a named contact" },
  photos: { label: "Photographs", help: "At least three, of the actual rooms" },
  capacities: { label: "Capacities by layout", help: "Each room measured in the layouts it hosts" },
  pricing_rules: { label: "Pricing rules", help: "Day rate, hourly rate and any minimum spend" },
  cancellation_terms: {
    label: "Cancellation terms",
    help: "Written terms, not “get in touch”",
  },
};

export default function AdminPage() {
  return (
    <RequireRole allow={["admin"]} surface="Venora ops">
      <AdminView />
    </RequireRole>
  );
}

function AdminView() {
  const { status, data, error, retry } = useApi(() => endpoints.admin(), []);

  if (status === "loading") {
    return (
      <div className="mx-auto max-w-shell px-4 py-14 md:px-8">
        <LoadingPanel label="Loading ops" />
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

  return <AdminBody data={data} onChanged={retry} />;
}

function AdminBody({ data, onChanged }: { data: AdminOverview; onChanged: () => void }) {
  return (
    <div className="mx-auto max-w-shell px-4 py-10 md:px-8 md:py-14">
      <div className="flex flex-col justify-between gap-2 md:flex-row md:items-end">
        <div>
          <p className="text-caption uppercase tracking-widest text-ink-muted">Venora ops</p>
          <h1 className="mt-2 font-display text-headline text-ink">Supply & verification</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Leicester only, weekdays, 10–100 guests. The badge means the work below was done.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/venues" className="btn btn-secondary">
            All venues
          </Link>
        </div>
      </div>

      <dl className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Briefs this week" value={String(data.briefs_this_week)} />
        <Stat label="Briefs with quotes" value={String(data.quotes_ready)} />
        <Stat label="Bookings confirmed" value={String(data.bookings_confirmed)} />
        <Stat label="Commission accrued" value={money(data.commission_pence)} mono />
      </dl>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <section className="lg:col-span-7" aria-labelledby="queue">
          <h2 id="queue" className="font-display text-2xl text-ink">
            Verification queue
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            A venue cannot be verified until all five checks pass. The API enforces that, so this is a
            record of work — not a toggle.
          </p>

          {data.verification_queue.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                title="Queue is clear"
                body="Every listed venue has passed verification. New applications appear here as they arrive."
              />
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {data.verification_queue.map((venue) => (
                <VerificationCard key={venue.venue_id} venue={venue} onChanged={onChanged} />
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5" aria-labelledby="ledger">
          <h2 id="ledger" className="font-display text-2xl text-ink">
            Commission ledger
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Recorded against confirmed bookings only. Nothing is accrued on a quote.
          </p>

          {data.ledger.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-line p-6 text-sm text-ink-muted">
              No confirmed bookings yet. Commission starts when a venue accepts a booking, not when a
              quote is sent.
            </div>
          ) : (
            <div className="card mt-4 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="border-b border-line bg-surface-raised text-left">
                  <tr>
                    <th className="px-4 py-2 font-medium text-ink-muted">Booking</th>
                    <th className="px-4 py-2 text-right font-medium text-ink-muted">Rate</th>
                    <th className="px-4 py-2 text-right font-medium text-ink-muted">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.ledger.map((row) => (
                    <tr key={row.reference}>
                      <td className="px-4 py-3">
                        <p className="font-mono text-xs tabular text-ink">{row.reference}</p>
                        <p className="text-caption text-ink-muted">{row.venue_name}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular text-ink-muted">
                        {row.rate_percent}%
                      </td>
                      <td className="px-4 py-3 text-right">
                        <p className="font-mono tabular text-ink">{money(row.amount_pence)}</p>
                        <p className="text-caption capitalize text-ink-muted">{row.status}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-6 rounded-xl bg-surface-raised p-4 text-sm text-ink-muted">
            <p className="font-medium text-ink">On cancelling</p>
            <p className="mt-1">
              A cancelled booking reverses its commission line. The ledger shows the reversal rather
              than deleting the record.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

function VerificationCard({ venue, onChanged }: { venue: VerificationRow; onChanged: () => void }) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  const passed = new Set(venue.passed_checks);
  const complete = passed.size >= Object.keys(CHECK_LABELS).length;

  async function tick(key: string) {
    setBusyKey(key);
    setError(null);
    try {
      await endpoints.tickCheck(venue.venue_id, key, true);
      onChanged();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause : null);
    } finally {
      setBusyKey(null);
    }
  }

  async function verify() {
    setBusyKey("verify");
    setError(null);
    try {
      await endpoints.verifyVenue(venue.venue_id);
      onChanged();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause : null);
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-xl text-ink">{venue.venue_name}</h3>
          <p className="text-caption text-ink-muted">
            {venue.area} · {venue.checks_passed} of {venue.checks_total} checks passed
            {venue.submitted_at ? ` · applied ${longDate(venue.submitted_at)}` : ""}
          </p>
        </div>
        <StatusChip tone={complete ? "success" : "warning"}>
          {complete ? "Ready to verify" : `${venue.checks_total - venue.checks_passed} outstanding`}
        </StatusChip>
      </div>

      {error ? (
        <div className="mt-3">
          <Alert tone="danger" title={error.message} />
        </div>
      ) : null}

      <ul className="mt-4 space-y-2">
        {Object.entries(CHECK_LABELS).map(([key, meta]) => {
          const done = passed.has(key);
          return (
            <li
              key={key}
              className={`flex items-center justify-between gap-3 rounded-lg border p-3 ${
                done ? "border-success/25 bg-success-tint/30" : "border-line"
              }`}
            >
              <div className="flex items-start gap-3">
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] ${
                    done ? "bg-success text-white" : "border border-line text-ink-muted"
                  }`}
                  aria-hidden="true"
                >
                  {done ? "✓" : ""}
                </span>
                <div>
                  <p className="text-sm font-medium text-ink">{meta.label}</p>
                  <p className="text-caption text-ink-muted">{meta.help}</p>
                </div>
              </div>
              {!done ? (
                <button
                  type="button"
                  className="chip shrink-0 border border-line text-ink-muted hover:border-cobalt/40 hover:text-ink"
                  onClick={() => tick(key)}
                  disabled={busyKey !== null}
                >
                  {busyKey === key ? "Saving…" : "Mark passed"}
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
        <p className="text-caption text-ink-muted">
          {complete
            ? "All checks passed. Verifying publishes the badge."
            : "The badge stays hidden until every check passes."}
        </p>
        <Button onClick={verify} disabled={!complete || busyKey !== null} loading={busyKey === "verify"}>
          Verify venue
        </Button>
      </div>
    </div>
  );
}

function Stat({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-5">
      <dt className="text-caption uppercase tracking-widest text-ink-muted">{label}</dt>
      <dd className={`mt-1 text-2xl text-ink ${mono ? "font-mono tabular" : "font-display"}`}>
        {value}
      </dd>
    </div>
  );
}
