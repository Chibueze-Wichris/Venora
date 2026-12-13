"use client";

import Link from "next/link";
import { useMemo } from "react";

import { RequireRole } from "@/components/require-role";
import { useSession } from "@/components/session-provider";
import { StatusChip } from "@/components/ui/status";
import { EmptyState, InlineError, LoadingPanel } from "@/components/ui/states";
import { endpoints } from "@/lib/api/endpoints";
import type { Brief } from "@/lib/api/types";
import { countdown, longDate, relativeTime } from "@/lib/dates";
import { money } from "@/lib/money";
import { useApi } from "@/lib/use-api";

const STAGES = [
  { key: "draft", label: "Draft" },
  { key: "sent", label: "Sent to venues" },
  { key: "quotes_in", label: "Quotes in" },
  { key: "booked", label: "Booked" },
] as const;

export default function DashboardPage() {
  return (
    <RequireRole allow={["buyer"]} surface="your dashboard">
      <DashboardView />
    </RequireRole>
  );
}

function DashboardView() {
  const { session } = useSession();
  const dashboard = useApi(() => endpoints.dashboard(), []);
  const briefs = useApi(() => endpoints.briefs(), []);

  const byStage = useMemo(() => {
    const groups: Record<string, Brief[]> = { draft: [], sent: [], quotes_in: [], booked: [] };
    for (const brief of briefs.data?.briefs ?? []) {
      groups[brief.status]?.push(brief);
    }
    return groups;
  }, [briefs.data]);

  if (dashboard.status === "loading") {
    return (
      <div className="mx-auto max-w-shell px-4 py-14 md:px-8">
        <LoadingPanel label="Loading your dashboard" />
      </div>
    );
  }

  if (dashboard.status === "error" || !dashboard.data) {
    return (
      <div className="mx-auto max-w-shell px-4 py-14 md:px-8">
        {dashboard.error ? (
          <InlineError error={dashboard.error} onRetry={dashboard.retry} />
        ) : null}
      </div>
    );
  }

  const data = dashboard.data;
  // The brief list is already ordered by updated_at desc, so the first brief
  // with quotes is the one most recently acted on. Picking any brief with
  // quotes silently pointed the banner at a seeded demo brief while the brief
  // the buyer had just written sat at "0 quotes" above it.
  const quoteBriefs = (briefs.data?.briefs ?? []).filter((brief) => brief.quoted_count > 0);
  const firstQuoteBrief = quoteBriefs[0];
  const othersWithQuotes = quoteBriefs.length - 1;

  return (
    <div className="mx-auto max-w-shell px-4 py-10 md:px-8 md:py-14">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
        <div>
          <p className="text-caption uppercase tracking-widest text-ink-muted">
            {data.business_name || "Your workspace"}
          </p>
          <h1 className="mt-2 font-display text-headline text-ink">
            Good to see you, {data.buyer_name.split(" ")[0]}.
          </h1>
        </div>
        <Link href="/briefs/new" className="btn btn-primary">
          New brief
        </Link>
      </div>

      {/* Attention */}
      {data.quotes_ready > 0 && firstQuoteBrief ? (
        <div className="mt-8 rounded-xl border border-cobalt/30 bg-cobalt/5 p-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <StatusChip tone="info">
                {data.quotes_ready} {data.quotes_ready === 1 ? "quote" : "quotes"} ready
              </StatusChip>
              <p className="mt-2 font-display text-2xl text-ink">
                &ldquo;{firstQuoteBrief.title}&rdquo; has quotes to compare
              </p>
              <p className="mt-1 text-sm text-ink-muted">
                {firstQuoteBrief.quoted_count} {firstQuoteBrief.quoted_count === 1 ? "venue" : "venues"} replied
                {firstQuoteBrief.fields?.event_date
                  ? ` for ${longDate(firstQuoteBrief.fields.event_date)}`
                  : ""}
                . Totals are calculated, VAT separated.
                {othersWithQuotes > 0
                  ? ` ${othersWithQuotes} other ${othersWithQuotes === 1 ? "brief has" : "briefs have"} quotes too.`
                  : ""}
              </p>
            </div>
            <Link href={`/briefs/${firstQuoteBrief.id}/quotes`} className="btn btn-primary shrink-0">
              Compare quotes
            </Link>
          </div>
        </div>
      ) : null}

      {/* Numbers */}
      <dl className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Open briefs" value={String(data.open_briefs)} />
        <Stat label="Quotes ready" value={String(data.quotes_ready)} />
        <Stat label="Confirmed bookings" value={String(data.confirmed_bookings)} />
        <Stat label="Committed spend" value={money(data.committed_pence)} mono />
      </dl>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {/* Upcoming */}
          <section aria-labelledby="upcoming">
            <h2 id="upcoming" className="font-display text-2xl text-ink">
              Next event
            </h2>
            {data.next_booking ? (
              <div className="card mt-3 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <StatusChip
                      tone={
                        data.next_booking.status === "confirmed"
                          ? "success"
                          : data.next_booking.status === "cancelled"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {data.next_booking.status === "confirmed"
                        ? "Confirmed"
                        : data.next_booking.status === "cancelled"
                          ? "Cancelled"
                          : "Awaiting venue"}
                    </StatusChip>
                    <p className="mt-2 font-display text-2xl text-ink">
                      {data.next_booking.request_title}
                    </p>
                    <p className="mt-1 text-sm text-ink-muted">
                      {data.next_booking.venue_name} ·{" "}
                      {longDate(data.next_booking.event_date)} ·{" "}
                      {data.next_booking.headcount ?? "—"} guests
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-2xl tabular text-ink">
                      {money(data.next_booking.total_pence)}
                    </p>
                    <p className="text-caption text-ink-muted">
                      {countdown(data.next_booking.event_date)}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-3">
                <EmptyState
                  title="No event booked yet"
                  body="Once you accept a quote and the venue confirms, the event appears here with its reference and deposit."
                  action={
                    <Link href="/briefs/new" className="btn btn-secondary">
                      Describe an event
                    </Link>
                  }
                />
              </div>
            )}
          </section>

          {/* Pipeline */}
          <section className="mt-10" aria-labelledby="pipeline">
            <h2 id="pipeline" className="font-display text-2xl text-ink">
              Your briefs
            </h2>
            {briefs.status === "loading" ? (
              <div className="mt-3">
                <LoadingPanel label="Loading briefs" />
              </div>
            ) : (briefs.data?.briefs ?? []).length === 0 ? (
              <div className="mt-3">
                <EmptyState
                  title="No briefs yet"
                  body="A brief is one description of your event. Venora turns it into a request that verified Leicester venues can answer."
                  action={
                    <Link href="/briefs/new" className="btn btn-primary">
                      Write your first brief
                    </Link>
                  }
                />
              </div>
            ) : (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {STAGES.map((stage) => (
                  <div key={stage.key} className="rounded-xl border border-line bg-surface-raised p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-caption uppercase tracking-widest text-ink-muted">
                        {stage.label}
                      </p>
                      <span className="font-mono text-sm tabular text-ink">
                        {byStage[stage.key]?.length ?? 0}
                      </span>
                    </div>
                    <ul className="mt-3 space-y-2">
                      {(byStage[stage.key] ?? []).map((brief) => (
                        <li key={brief.id}>
                          <Link
                            href={`/briefs/${brief.id}/quotes`}
                            className="block rounded-lg border border-line bg-surface p-3 hover:border-cobalt/40"
                          >
                            <p className="text-sm font-medium text-ink">{brief.title}</p>
                            <p className="mt-0.5 text-caption text-ink-muted">
                              {brief.enquiry_count} asked · {brief.quoted_count} quoted ·{" "}
                              {brief.fields?.event_date ? longDate(brief.fields.event_date) : "no date"}
                            </p>
                          </Link>
                        </li>
                      ))}
                      {(byStage[stage.key] ?? []).length === 0 ? (
                        <li className="rounded-lg border border-dashed border-line p-3 text-caption text-ink-muted">
                          Nothing here
                        </li>
                      ) : null}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="lg:col-span-4">
          <section aria-labelledby="activity">
            <h2 id="activity" className="font-display text-2xl text-ink">
              Activity
            </h2>
            <ol className="mt-3 space-y-3">
              {data.activity.length === 0 ? (
                <li className="rounded-lg border border-dashed border-line p-4 text-sm text-ink-muted">
                  Nothing has happened yet. Sending your first brief starts the trail.
                </li>
              ) : (
                data.activity.map((item, index) => (
                  <li key={`${item.at}-${index}`} className="flex gap-3">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cobalt"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-sm text-ink">{item.text}</p>
                      <p className="text-caption text-ink-muted">{relativeTime(item.at)}</p>
                    </div>
                  </li>
                ))
              )}
            </ol>
          </section>

          <section className="card mt-8 p-5">
            <h2 className="font-display text-xl text-ink">Rebook the usual</h2>
            <p className="mt-1 text-sm text-ink-muted">
              Your quarterly strategy day, one click to repeat the brief.
            </p>
            <Link href="/briefs/new" className="btn btn-secondary mt-3 w-full">
              Start from a previous brief
            </Link>
          </section>
        </aside>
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
