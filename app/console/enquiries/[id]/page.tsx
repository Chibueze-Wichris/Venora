"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { RequireRole } from "@/components/require-role";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status";
import { InlineError, LoadingPanel } from "@/components/ui/states";
import { ApiError } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import type { VenueEnquiryDetail, VenueQuote } from "@/lib/api/types";
import { addDays, dateInput, longDate, relativeTime } from "@/lib/dates";
import { money, parsePounds } from "@/lib/money";
import { useApi } from "@/lib/use-api";

const CATEGORIES = [
  { value: "space_hire", label: "Room hire" },
  { value: "catering", label: "Catering" },
  { value: "av", label: "AV & tech" },
  { value: "equipment", label: "Equipment" },
  { value: "parking", label: "Parking" },
  { value: "service", label: "Staffing & service" },
  { value: "discount", label: "Discount (negative)" },
] as const;

type Category = (typeof CATEGORIES)[number]["value"];

type DraftLine = {
  key: string;
  category: Category;
  description: string;
  quantity: string;
  unitPrice: string;
};

let nextKey = 0;
function newLine(partial: Partial<DraftLine> = {}): DraftLine {
  nextKey += 1;
  return {
    key: `line-${nextKey}`,
    category: "space_hire",
    description: "",
    quantity: "1",
    unitPrice: "",
    ...partial,
  };
}

function toDraft(quote: VenueQuote): DraftLine[] {
  return quote.lines
    .filter((line) => line.category !== "discount" || line.unit_price_pence < 0)
    .map((line) =>
      newLine({
        category: line.category as Category,
        description: line.description,
        quantity: String(line.quantity),
        unitPrice: (Math.abs(line.unit_price_pence) / 100).toFixed(2),
      }),
    );
}

export default function EnquiryPage() {
  return (
    <RequireRole allow={["venue_manager"]} surface="this enquiry">
      <EnquiryDetail />
    </RequireRole>
  );
}

function EnquiryDetail() {
  const params = useParams<{ id: string }>();
  const enquiryId = params?.id as string;
  const router = useRouter();

  const { status, data, error, retry } = useApi(() => endpoints.enquiry(enquiryId), [enquiryId]);

  return (
    <div className="mx-auto max-w-shell px-4 py-8 md:px-8 md:py-12">
      <Link href="/console" className="text-sm text-ink-muted hover:text-ink">
        ← Inbox
      </Link>

      {status === "loading" ? (
        <div className="mt-6">
          <LoadingPanel label="Loading the enquiry" />
        </div>
      ) : status === "error" || !data ? (
        <div className="mt-6">{error ? <InlineError error={error} onRetry={retry} /> : null}</div>
      ) : (
        <EnquiryBody
          detail={data}
          onSaved={() => {
            retry();
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

function EnquiryBody({
  detail,
  onSaved,
}: {
  detail: VenueEnquiryDetail;
  onSaved: () => void;
}) {
  const { enquiry } = detail;
  const spaces = detail.spaces ?? [];
  const existing = detail.quote;

  const [lines, setLines] = useState<DraftLine[]>(() =>
    existing ? toDraft(existing) : [newLine({ description: "Room hire" })],
  );
  const [vatInclusive, setVatInclusive] = useState(existing?.vat_inclusive ?? true);
  const [validUntil, setValidUntil] = useState(
    existing ? dateInput(existing.valid_until) : dateInput(addDays(new Date(), 14)),
  );
  const [depositPercent, setDepositPercent] = useState(String(existing?.deposit_percent ?? 25));
  const [cancellation, setCancellation] = useState(existing?.cancellation_terms ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [saving, setSaving] = useState<"draft" | "send" | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [sent, setSent] = useState(false);

  // Re-seed the editor if the underlying quote changes (e.g. after a refetch).
  useEffect(() => {
    if (!existing) return;
    setLines(toDraft(existing));
    setVatInclusive(existing.vat_inclusive);
    setValidUntil(dateInput(existing.valid_until));
    setDepositPercent(String(existing.deposit_percent));
    setCancellation(existing.cancellation_terms ?? "");
    setNotes(existing.notes ?? "");
  }, [existing?.id, existing?.valid_until]); // eslint-disable-line react-hooks/exhaustive-deps

  const suggestedSpace = spaces.find((space) => {
    const cap = space.capacities?.[enquiry.layout ?? ""] ?? null;
    return enquiry.headcount != null && cap != null && cap >= enquiry.headcount;
  });

  const netPence = lines.reduce((total, line) => {
    const quantity = Number(line.quantity) || 0;
    const unit = parsePounds(line.unitPrice) ?? 0;
    return total + quantity * unit;
  }, 0);
  const grossPence = vatInclusive ? netPence : Math.round(netPence * 1.2);
  const deposit = Math.round((grossPence * (Number(depositPercent) || 0)) / 100);

  function update(key: string, patch: Partial<DraftLine>) {
    setLines((current) =>
      current.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    );
  }

  function addSuggested(space: (typeof spaces)[number]) {
    const dayRate = space.day_rate_pence ?? 0;
    setLines((current) => [
      ...current,
      newLine({
        category: "space_hire",
        description: `${space.name} hire`,
        quantity: "1",
        unitPrice: dayRate ? (dayRate / 100).toFixed(2) : "",
      }),
    ]);
  }

  function addCatering() {
    const headcount = enquiry.headcount ?? 1;
    setLines((current) => [
      ...current,
      newLine({
        category: "catering",
        description: "Delegate lunch",
        quantity: String(headcount),
        unitPrice: "25.00",
      }),
    ]);
  }

  async function save(send: boolean) {
    setError(null);

    const payload = lines
      .filter((line) => line.description.trim().length > 0)
      .map((line) => {
        const quantity = Number(line.quantity) || 0;
        const unit = parsePounds(line.unitPrice) ?? 0;
        return {
          category: line.category,
          description: line.description.trim(),
          quantity,
          // Discounts are submitted as negative money so totals subtract.
          unit_price_pence: line.category === "discount" ? -Math.abs(unit) : unit,
        };
      });

    if (payload.length === 0) {
      setError(
        new ApiError(422, "empty_quote", "Add at least one line with a description before saving."),
      );
      return;
    }

    setSaving(send ? "send" : "draft");
    try {
      await endpoints.saveQuote(enquiry.enquiry_id, {
        lines: payload,
        vat_inclusive: vatInclusive,
        valid_until: validUntil,
        deposit_percent: Number(depositPercent) || 0,
        cancellation_terms: cancellation || null,
        notes: notes || null,
        send,
      });
      if (send) setSent(true);
      onSaved();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause : null);
    } finally {
      setSaving(null);
    }
  }

  if (sent) {
    return (
      <div className="mx-auto mt-10 max-w-prose">
        <div className="card p-8">
          <span className="chip border border-success/25 bg-success-tint text-success">
            Quote sent
          </span>
          <h1 className="mt-4 font-display text-headline text-ink">
            {enquiry.buyer_name} has your quote.
          </h1>
          <p className="mt-3 text-body text-ink-muted">
            {money(grossPence)} across {lines.filter((line) => line.description.trim()).length} lines.
            The buyer sees it beside every other venue&apos;s quote, itemised the same way, and the
            total is calculated on read — so any later change is reflected, never guessed.
          </p>
          <div className="mt-6 flex gap-2">
            <Link href="/console" className="btn btn-primary">
              Back to inbox
            </Link>
            <button type="button" className="btn btn-secondary" onClick={() => setSent(false)}>
              Edit this quote
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Header */}
      <div className="mt-4 flex flex-col justify-between gap-4 md:flex-row md:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusChip tone={enquiry.has_quote ? "info" : "warning"}>
              {enquiry.has_quote ? "Quote sent" : "Needs a quote"}
            </StatusChip>
            <span className="text-caption text-ink-muted">
              received {relativeTime(enquiry.received_at)}
            </span>
          </div>
          <h1 className="mt-2 font-display text-headline text-ink">{enquiry.request_title}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {enquiry.business_name} · {enquiry.buyer_name}
          </p>
        </div>
        {enquiry.overdue ? (
          <div className="rounded-lg border border-danger/30 bg-danger-tint px-4 py-3 text-sm text-danger">
            Past your reply window. Buyers usually book elsewhere after this.
          </div>
        ) : null}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Brief */}
        <aside className="lg:col-span-4">
          <div className="lg:sticky lg:top-24 space-y-4">
            <div className="card p-5">
              <h2 className="text-caption uppercase tracking-widest text-ink-muted">
                What they need
              </h2>
              <dl className="mt-3 space-y-2 text-sm">
                <Row label="Date">{longDate(enquiry.event_date)}</Row>
                <Row label="Guests">{enquiry.headcount ?? "—"}</Row>
                <Row label="Layout">
                  {enquiry.layout ? enquiry.layout.replace("-", " ") : "Not specified"}
                </Row>
                <Row label="Budget">
                  <span className="font-mono tabular">{money(enquiry.budget_pence)}</span>
                </Row>
                <Row label="Fit score">
                  <span className="font-mono tabular">{enquiry.fit_score ?? "—"}</span>
                </Row>
              </dl>
              {enquiry.notes ? (
                <div className="mt-4 rounded-lg bg-surface-raised p-3">
                  <p className="text-caption uppercase tracking-widest text-ink-muted">
                    Their notes
                  </p>
                  <p className="mt-1 text-sm text-ink">{enquiry.notes}</p>
                </div>
              ) : null}
            </div>

            <div className="card p-5">
              <h2 className="text-caption uppercase tracking-widest text-ink-muted">Your spaces</h2>
              {spaces.length === 0 ? (
                <p className="mt-2 text-sm text-ink-muted">
                  No spaces listed yet.{" "}
                  <Link href="/console/spaces" className="text-cobalt hover:underline">
                    Add your rooms
                  </Link>
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {spaces.map((space) => {
                    const capacity = space.capacities?.[enquiry.layout ?? ""] ?? null;
                    const fits = capacity != null && enquiry.headcount != null && capacity >= enquiry.headcount;
                    return (
                      <li
                        key={space.id}
                        className={`rounded-lg border p-3 ${
                          fits ? "border-success/30 bg-success-tint/40" : "border-line"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-medium text-ink">{space.name}</p>
                            <p className="text-caption text-ink-muted">
                              {capacity != null ? `${capacity} ${enquiry.layout ?? "seated"}` : "capacity n/a"}
                              {space.day_rate_pence ? ` · ${money(space.day_rate_pence)}/day` : ""}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => addSuggested(space)}
                            className="chip border border-line text-ink-muted hover:border-cobalt/40 hover:text-ink"
                          >
                            Add
                          </button>
                        </div>
                        {fits ? (
                          <p className="mt-1 text-caption text-success">Fits {enquiry.headcount} guests</p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-champagne-edge bg-champagne-tint p-4">
              <p className="text-sm font-medium text-ink">Priced to be compared</p>
              <p className="mt-1 text-sm text-ink-muted">
                Itemise honestly. Buyers see which venue adds a &ldquo;booking fee&rdquo; at the end —
                and it is usually the one they drop.
              </p>
            </div>
          </div>
        </aside>

        {/* Builder */}
        <div className="lg:col-span-8">
          {error ? (
            <div className="mb-4">
              <InlineError error={error} />
            </div>
          ) : null}

          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h2 className="font-display text-xl text-ink">
                  {existing ? "Your quote" : "Build your quote"}
                </h2>
                <p className="text-caption text-ink-muted">
                  Totals are calculated by Venora from these lines — never typed in.
                </p>
              </div>
              <div className="hidden text-right sm:block">
                <p className="text-caption uppercase tracking-widest text-ink-muted">Total</p>
                <p className="font-mono text-xl tabular text-ink">{money(grossPence)}</p>
              </div>
            </div>

            <div className="divide-y divide-line">
              {lines.map((line, index) => (
                <div key={line.key} className="grid gap-2 p-4 sm:grid-cols-12 sm:items-start">
                  <div className="sm:col-span-3">
                    <label className="sr-only" htmlFor={`cat-${line.key}`}>
                      Category
                    </label>
                    <select
                      id={`cat-${line.key}`}
                      className="field py-2 text-sm"
                      value={line.category}
                      onChange={(event) =>
                        update(line.key, { category: event.target.value as Category })
                      }
                    >
                      {CATEGORIES.map((category) => (
                        <option key={category.value} value={category.value}>
                          {category.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-4">
                    <label className="sr-only" htmlFor={`desc-${line.key}`}>
                      Description
                    </label>
                    <input
                      id={`desc-${line.key}`}
                      className="field py-2 text-sm"
                      placeholder="What it is"
                      value={line.description}
                      onChange={(event) => update(line.key, { description: event.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <label className="sr-only" htmlFor={`qty-${line.key}`}>
                      Quantity
                    </label>
                    <input
                      id={`qty-${line.key}`}
                      className="field py-2 text-right font-mono text-sm tabular"
                      inputMode="numeric"
                      placeholder="Qty"
                      value={line.quantity}
                      onChange={(event) => update(line.key, { quantity: event.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="sr-only" htmlFor={`price-${line.key}`}>
                      Unit price in pounds
                    </label>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-muted">
                        £
                      </span>
                      <input
                        id={`price-${line.key}`}
                        className="field py-2 pl-6 text-right font-mono text-sm tabular"
                        inputMode="decimal"
                        placeholder="0.00"
                        value={line.unitPrice}
                        onChange={(event) => update(line.key, { unitPrice: event.target.value })}
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2 sm:col-span-2">
                    <span className="font-mono text-sm tabular text-ink-muted">
                      {money(
                        (Number(line.quantity) || 0) * (parsePounds(line.unitPrice) ?? 0) *
                          (line.category === "discount" ? -1 : 1),
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => setLines((current) => current.filter((l) => l.key !== line.key))}
                      disabled={lines.length === 1}
                      className="rounded p-1 text-ink-muted hover:text-danger disabled:cursor-not-allowed disabled:text-line"
                      aria-label={`Remove line ${index + 1}`}
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 border-t border-line px-4 py-3">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setLines((current) => [...current, newLine()])}
              >
                + Add line
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={addCatering}>
                + Catering for {enquiry.headcount ?? "all"}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() =>
                  setLines((current) => [
                    ...current,
                    newLine({ category: "av", description: "AV package", unitPrice: "350.00" }),
                  ])
                }
              >
                + AV package
              </button>
            </div>
          </div>

          {/* Terms */}
          <div className="card mt-4 p-5">
            <h2 className="font-display text-lg text-ink">Terms</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="label">Prices</span>
                <select
                  className="field"
                  value={vatInclusive ? "inc" : "exc"}
                  onChange={(event) => setVatInclusive(event.target.value === "inc")}
                >
                  <option value="inc">Include VAT</option>
                  <option value="exc">Exclude VAT</option>
                </select>
              </label>
              <label className="block">
                <span className="label">Valid until</span>
                <input
                  type="date"
                  className="field"
                  value={validUntil}
                  onChange={(event) => setValidUntil(event.target.value)}
                />
              </label>
              <label className="block">
                <span className="label">Deposit %</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  className="field"
                  value={depositPercent}
                  onChange={(event) => setDepositPercent(event.target.value)}
                />
              </label>
              <div className="rounded-lg bg-surface-raised p-3">
                <p className="text-caption uppercase tracking-widest text-ink-muted">Deposit</p>
                <p className="mt-1 font-mono text-lg tabular text-ink">{money(deposit)}</p>
              </div>
              <label className="block sm:col-span-2">
                <span className="label">Cancellation terms</span>
                <textarea
                  className="field min-h-[70px]"
                  placeholder="Free cancellation up to 7 days before the event."
                  value={cancellation}
                  onChange={(event) => setCancellation(event.target.value)}
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="label">Notes to the buyer</span>
                <textarea
                  className="field min-h-[70px]"
                  placeholder="Anything they should know — access, parking, room quirks."
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                />
              </label>
            </div>
          </div>

          {/* Totals + actions */}
          <div className="card mt-4 p-5">
            <dl className="space-y-1 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-muted">
                  {vatInclusive ? "Total including VAT" : "Total excluding VAT"}
                </dt>
                <dd className="font-mono tabular text-ink">{money(netPence)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">
                  {vatInclusive ? "of which VAT" : "VAT at 20%"}
                </dt>
                <dd className="font-mono tabular text-ink">
                  {money(vatInclusive ? netPence - Math.round(netPence / 1.2) : Math.round(netPence * 0.2))}
                </dd>
              </div>
              <div className="flex justify-between border-t border-line pt-2 text-base">
                <dt className="font-medium text-ink">
                  {vatInclusive ? "Gross total" : "Gross total"}
                </dt>
                <dd className="font-mono tabular font-medium text-ink">{money(grossPence)}</dd>
              </div>
            </dl>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button
                variant="ghost"
                onClick={() => save(false)}
                loading={saving === "draft"}
                disabled={saving !== null}
              >
                Save draft
              </Button>
              <Button onClick={() => save(true)} loading={saving === "send"} disabled={saving !== null}>
                {existing?.status === "sent" ? "Send update" : "Send quote to buyer"}
              </Button>
            </div>
            <p className="mt-3 text-right text-caption text-ink-muted">
              The buyer can accept once. Sending an update keeps the same quote alive.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-right capitalize text-ink">{children}</dd>
    </div>
  );
}
