"use client";

import Link from "next/link";

import { RequireRole } from "@/components/require-role";
import { StatusChip } from "@/components/ui/status";
import { EmptyState, InlineError, LoadingPanel } from "@/components/ui/states";
import { endpoints } from "@/lib/api/endpoints";
import type { EnquiryCard } from "@/lib/api/types";
import { longDate, relativeTime } from "@/lib/dates";
import { money } from "@/lib/money";
import { useApi } from "@/lib/use-api";

export default function ConsolePage() {
  return (
    <RequireRole allow={["venue_manager"]} surface="the venue console">
      <Inbox />
    </RequireRole>
  );
}

function Inbox() {
  const { status, data, error, retry } = useApi(() => endpoints.inbox(), []);

  if (status === "loading") {
    return (
      <div className="mx-auto max-w-shell px-4 py-14 md:px-8">
        <LoadingPanel label="Loading the inbox" />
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

  const overdue = data.enquiries.filter((enquiry) => enquiry.overdue);

  return (
    <div className="mx-auto max-w-shell px-4 py-10 md:px-8 md:py-14">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
        <div>
          <p className="text-caption uppercase tracking-widest text-ink-muted">Venue console</p>
          <h1 className="mt-2 font-display text-headline text-ink">{data.venue_name}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Enquiries sent to your rooms. Reply with a priced quote — the buyer compares it line by
            line.
          </p>
        </div>
        <Link href="/console/bookings" className="btn btn-secondary shrink-0">
          Confirmed bookings
        </Link>
      </div>

      <dl className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Metric label="New" value={data.new_count} tone={data.new_count > 0 ? "info" : undefined} />
        <Metric
          label="Awaiting your reply"
          value={data.awaiting_reply}
          tone={data.awaiting_reply > 0 ? "warning" : undefined}
        />
        <Metric label="Quotes out" value={data.quotes_out} />
        <Metric label="Confirmed" value={data.confirmed} tone={data.confirmed > 0 ? "success" : undefined} />
        <Metric label="Revenue won" value={money(data.revenue_pence)} mono />
      </dl>

      <div className="mt-6 rounded-lg border border-line bg-surface-raised px-4 py-3 text-sm text-ink-muted">
        <span className="font-mono tabular text-ink">{data.conversion_percent}%</span> of enquiries
        turn into confirmed bookings. Reply rate and speed both count — a late quote is a lost one.
      </div>

      {overdue.length > 0 ? (
        <section className="mt-8" aria-labelledby="overdue">
          <h2 id="overdue" className="flex items-center gap-2 font-display text-xl text-ink">
            Overdue
            <StatusChip tone="danger">{overdue.length}</StatusChip>
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Past your reply window. Buyers move on — these need an answer today.
          </p>
          <div className="mt-4 space-y-3">
            {overdue.map((enquiry) => (
              <EnquiryRow key={enquiry.enquiry_id} enquiry={enquiry} urgent />
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-10" aria-labelledby="inbox">
        <h2 id="inbox" className="font-display text-2xl text-ink">
          Enquiries
        </h2>
        {data.enquiries.length === 0 ? (
          <div className="mt-3">
            <EmptyState
              title="No enquiries yet"
              body="When a buyer's brief matches your rooms, the enquiry lands here with their headcount, layout and budget."
            />
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {data.enquiries.map((enquiry) => (
              <EnquiryRow key={enquiry.enquiry_id} enquiry={enquiry} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Metric({
  label,
  value,
  mono = false,
  tone,
}: {
  label: string;
  value: number | string;
  mono?: boolean;
  tone?: "info" | "warning" | "success";
}) {
  const ring =
    tone === "warning"
      ? "border-warning/30 bg-warning-tint/40"
      : tone === "success"
        ? "border-success/25 bg-success-tint/40"
        : tone === "info"
          ? "border-cobalt/25 bg-cobalt/5"
          : "border-line bg-surface";
  return (
    <div className={`rounded-xl border p-4 ${ring}`}>
      <dt className="text-caption uppercase tracking-widest text-ink-muted">{label}</dt>
      <dd className={`mt-1 text-2xl text-ink ${mono ? "font-mono tabular" : "font-display"}`}>
        {value}
      </dd>
    </div>
  );
}

function EnquiryRow({ enquiry, urgent = false }: { enquiry: EnquiryCard; urgent?: boolean }) {
  return (
    <Link
      href={`/console/enquiries/${enquiry.enquiry_id}`}
      className={`block rounded-xl border bg-surface p-5 transition-colors hover:border-cobalt/40 ${
        urgent ? "border-danger/30" : "border-line"
      }`}
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <StatusChip
              tone={
                enquiry.booking_status === "confirmed" || enquiry.booking_status === "completed"
                  ? "success"
                  : enquiry.booking_status === "cancelled"
                    ? "danger"
                    : enquiry.status === "declined"
                      ? "danger"
                      : enquiry.status === "withdrawn"
                        ? "neutral"
                        : enquiry.has_quote
                          ? "info"
                          : "warning"
              }
            >
              {enquiry.booking_status === "confirmed"
                ? "Booking confirmed"
                : enquiry.booking_status === "completed"
                  ? "Completed"
                  : enquiry.booking_status === "cancelled"
                    ? "Booking cancelled"
                    : enquiry.booking_status === "awaiting_confirmation"
                      ? "Awaiting your confirmation"
                      : enquiry.status === "declined"
                        ? "Declined"
                        : enquiry.status === "withdrawn"
                          ? "Withdrawn"
                          : enquiry.has_quote
                            ? "Quote sent"
                            : "Needs a quote"}
            </StatusChip>
            {enquiry.overdue ? <StatusChip tone="danger">Overdue</StatusChip> : null}
            {enquiry.booking_reference ? (
              <span className="font-mono text-caption tabular text-ink-muted">
                {enquiry.booking_reference}
              </span>
            ) : null}
            <span className="text-caption text-ink-muted">
              received {relativeTime(enquiry.received_at)}
            </span>
          </div>
          <p className="mt-2 truncate font-display text-xl text-ink">{enquiry.request_title}</p>
          <p className="mt-0.5 text-sm text-ink-muted">
            {enquiry.business_name} · {enquiry.buyer_name} · {enquiry.headcount ?? "—"} guests ·{" "}
            {enquiry.layout ? enquiry.layout.replace("-", " ") : "layout open"}
          </p>
        </div>

        <dl className="grid shrink-0 grid-cols-2 gap-x-6 gap-y-1 text-right sm:grid-cols-1">
          <div>
            <dt className="text-caption text-ink-muted">Date</dt>
            <dd className="text-sm text-ink">{longDate(enquiry.event_date)}</dd>
          </div>
          <div>
            <dt className="text-caption text-ink-muted">Budget</dt>
            <dd className="font-mono text-sm tabular text-ink">{money(enquiry.budget_pence)}</dd>
          </div>
          {enquiry.has_quote ? (
            <div>
              <dt className="text-caption text-ink-muted">Your quote</dt>
              <dd className="font-mono text-sm tabular text-ink">
                {money(enquiry.quote_total_pence)}
              </dd>
            </div>
          ) : null}
        </dl>
      </div>
    </Link>
  );
}
