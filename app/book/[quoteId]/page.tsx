"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Alert, VerifiedBadge } from "@/components/ui/status";
import { InlineError, LoadingPanel } from "@/components/ui/states";
import { ApiError } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import type { Booking } from "@/lib/api/types";
import { longDate } from "@/lib/dates";
import { money, moneyExact } from "@/lib/money";
import { useApi } from "@/lib/use-api";

type Step = 1 | 2 | 3;

export default function BookingPage() {
  const params = useParams<{ quoteId: string }>();
  const quoteId = params?.quoteId as string;
  const router = useRouter();

  const [step, setStep] = useState<Step>(1);
  const [method, setMethod] = useState<"invoice" | "card">("invoice");
  const [poNumber, setPoNumber] = useState("");
  const [attendees, setAttendees] = useState<string>("");
  const [dietary, setDietary] = useState("");
  const [contact, setContact] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);

  const { status, data: quote, error: loadError, retry } = useApi(
    () => endpoints.quote(quoteId),
    [quoteId],
  );

  async function confirm() {
    setSubmitting(true);
    setError(null);
    try {
      const created = await endpoints.book({
        quote_id: quoteId,
        payment_method: method,
        po_number: poNumber || null,
        attendees: attendees ? Number(attendees) : null,
        dietary: dietary || null,
        on_the_day_contact: contact || null,
      });
      setBooking(created);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause : null);
    } finally {
      setSubmitting(false);
    }
  }

  if (status === "loading") {
    return (
      <div className="mx-auto max-w-shell px-4 py-14 md:px-8">
        <LoadingPanel label="Loading your quote" />
      </div>
    );
  }

  if (status === "error" || !quote) {
    return (
      <div className="mx-auto max-w-shell px-4 py-14 md:px-8">
        {loadError ? <InlineError error={loadError} onRetry={retry} /> : null}
      </div>
    );
  }

  if (booking) {
    return <Confirmation booking={booking} />;
  }

  const total = quote.totals?.total_pence ?? 0;
  const deposit = quote.deposit_pence;

  return (
    <div className="mx-auto max-w-shell px-4 py-10 md:px-8 md:py-14">
      <p className="text-caption uppercase tracking-widest text-ink-muted">Booking request</p>
      <h1 className="mt-2 font-display text-headline text-ink">{quote.venue_name}</h1>
      <p className="mt-2 text-sm text-ink-muted">
        {quote.space_name ? `${quote.space_name} · ` : ""}
        {quote.event_date ? longDate(quote.event_date) : "Date to confirm"} · {quote.venue_area}
      </p>

      {error ? (
        <div className="mt-6">
          <Alert tone="danger" title={error.message}>
            {error.code === "quote_expired"
              ? "Ask the venue to refresh pricing — an expired quote cannot be accepted."
              : null}
          </Alert>
        </div>
      ) : null}

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {/* Steps */}
          <ol className="flex items-center gap-2 text-sm" aria-label="Progress">
            {[
              { n: 1, label: "Review terms" },
              { n: 2, label: "Invoice & details" },
              { n: 3, label: "Deposit" },
            ].map((item, index) => (
              <li key={item.n} className="flex items-center gap-2">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full font-mono text-xs ${
                    step === item.n
                      ? "bg-cobalt text-white"
                      : step > item.n
                        ? "bg-success-tint text-success"
                        : "border border-line text-ink-muted"
                  }`}
                  aria-current={step === item.n ? "step" : undefined}
                >
                  {step > item.n ? "✓" : item.n}
                </span>
                <span className={step === item.n ? "text-ink" : "text-ink-muted"}>{item.label}</span>
                {index < 2 ? <span className="mx-1 h-px w-6 bg-line" aria-hidden="true" /> : null}
              </li>
            ))}
          </ol>

          <div className="card mt-5 p-6">
            {step === 1 ? (
              <div>
                <h2 className="font-display text-2xl text-ink">What you are agreeing to</h2>
                <dl className="mt-4 space-y-3 text-sm">
                  <Term label="Event date">
                    {quote.event_date ? longDate(quote.event_date) : "Date to confirm"}
                  </Term>
                  <Term label="Space">{quote.space_name ?? "Space to confirm"}</Term>
                  <Term label="Total, VAT inclusive">
                    <span className="font-mono tabular">{money(total)}</span>
                  </Term>
                  <Term label="VAT">{moneyExact(quote.totals?.vat_pence)}</Term>
                  <Term label="Deposit on confirmation">
                    {money(deposit)} ({quote.deposit_percent}%)
                  </Term>
                  <Term label="Quote valid until">{longDate(quote.valid_until)}</Term>
                  <Term label="Cancellation">
                    {quote.cancellation_terms ?? "Ask the venue before booking"}
                  </Term>
                </dl>

                <div className="mt-5 rounded-lg border border-champagne-edge bg-champagne-tint p-4">
                  <p className="text-sm font-medium text-ink">The venue confirms availability</p>
                  <p className="mt-1 text-sm text-ink-muted">
                    Sending this request does not book the room. The venue has 24 hours to confirm
                    the date; until then the booking sits as “awaiting venue”. You are not charged
                    before that.
                  </p>
                </div>

                <div className="mt-5 flex justify-end">
                  <Button onClick={() => setStep(2)}>Continue</Button>
                </div>
              </div>
            ) : null}

            {step === 2 ? (
              <div>
                <h2 className="font-display text-2xl text-ink">Invoice or card</h2>
                <fieldset className="mt-4 space-y-3">
                  <legend className="sr-only">Payment method</legend>
                  {[
                    {
                      value: "invoice" as const,
                      title: "Invoice my company",
                      body: "A VAT invoice goes to your finance team. The deposit is due on the invoice date.",
                    },
                    {
                      value: "card" as const,
                      title: "Pay the deposit by card",
                      body: "The deposit is taken when the venue confirms. Card details are not stored by Venora.",
                    },
                  ].map((option) => (
                    <label
                      key={option.value}
                      className={`flex cursor-pointer gap-3 rounded-lg border p-4 ${
                        method === option.value ? "border-cobalt bg-cobalt/5" : "border-line"
                      }`}
                    >
                      <input
                        type="radio"
                        name="method"
                        value={option.value}
                        checked={method === option.value}
                        onChange={() => setMethod(option.value)}
                        className="mt-1 accent-cobalt"
                      />
                      <span>
                        <span className="block text-sm font-medium text-ink">{option.title}</span>
                        <span className="mt-0.5 block text-sm text-ink-muted">{option.body}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="label">PO number (optional)</span>
                    <input
                      className="field"
                      placeholder="PO-4471"
                      value={poNumber}
                      onChange={(event) => setPoNumber(event.target.value)}
                    />
                  </label>
                  <label className="block">
                    <span className="label">Attendees</span>
                    <input
                      type="number"
                      className="field"
                      placeholder="60"
                      value={attendees}
                      onChange={(event) => setAttendees(event.target.value)}
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="label">Dietary requirements</span>
                    <input
                      className="field"
                      placeholder="e.g. 3 vegetarian, 1 gluten-free"
                      value={dietary}
                      onChange={(event) => setDietary(event.target.value)}
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="label">On-the-day contact</span>
                    <input
                      className="field"
                      placeholder="Name and mobile"
                      value={contact}
                      onChange={(event) => setContact(event.target.value)}
                    />
                  </label>
                </div>

                <div className="mt-6 flex justify-between">
                  <Button variant="ghost" onClick={() => setStep(1)}>
                    Back
                  </Button>
                  <Button onClick={() => setStep(3)}>Continue</Button>
                </div>
              </div>
            ) : null}

            {step === 3 ? (
              <div>
                <h2 className="font-display text-2xl text-ink">Confirm the request</h2>
                <div className="mt-4 rounded-lg bg-surface-raised p-4">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm text-ink-muted">Deposit due</span>
                    <span className="font-mono text-2xl tabular text-ink">{money(deposit)}</span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between text-sm">
                    <span className="text-ink-muted">Balance on completion</span>
                    <span className="font-mono tabular text-ink">{money(total - deposit)}</span>
                  </div>
                  <p className="mt-3 border-t border-line pt-3 text-caption text-ink-muted">
                    Method: {method === "invoice" ? "Invoice" : "Card"}. Totals calculated by Venora
                    from the venue&apos;s line items.
                  </p>
                </div>

                <p className="mt-4 text-sm text-ink-muted">
                  By sending this request you agree to the venue&apos;s cancellation terms above. The
                  booking is not confirmed until the venue accepts it.
                </p>

                <div className="mt-6 flex justify-between">
                  <Button variant="ghost" onClick={() => setStep(2)}>
                    Back
                  </Button>
                  <Button onClick={confirm} loading={submitting}>
                    Send booking request
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Sidebar summary */}
        <aside className="lg:col-span-5">
          <div className="lg:sticky lg:top-24">
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <p className="text-caption uppercase tracking-widest text-ink-muted">
                  Quote summary
                </p>
                <VerifiedBadge compact />
              </div>
              <p className="mt-2 font-display text-2xl text-ink">{quote.venue_name}</p>
              <p className="text-caption text-ink-muted">{quote.space_name}</p>

              <ul className="mt-4 divide-y divide-line border-y border-line">
                {(quote.lines ?? []).map((line) => (
                  <li key={line.id} className="flex items-baseline justify-between gap-3 py-2">
                    <span className="text-sm text-ink-muted">
                      {line.quantity > 1 ? `${line.quantity} × ` : ""}
                      {line.description}
                    </span>
                    <span className="font-mono text-sm tabular text-ink">
                      {money(line.line_total_pence)}
                    </span>
                  </li>
                ))}
              </ul>

              <dl className="mt-3 space-y-1 text-sm">
                <div className="flex justify-between">
                  <dt className="text-ink-muted">Net of VAT</dt>
                  <dd className="font-mono tabular text-ink">{money(quote.totals?.net_pence)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-ink-muted">VAT</dt>
                  <dd className="font-mono tabular text-ink">
                    {moneyExact(quote.totals?.vat_pence)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-line pt-2 text-base">
                  <dt className="font-medium text-ink">Total</dt>
                  <dd className="font-mono tabular font-medium text-ink">{money(total)}</dd>
                </div>
              </dl>
              <p className="mt-2 text-caption uppercase tracking-widest text-ink-muted">
                Calculated by Venora
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Term({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line pb-2">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-right text-ink">{children}</dd>
    </div>
  );
}

function Confirmation({ booking }: { booking: Booking }) {
  return (
    <div className="mx-auto max-w-prose px-4 py-16 md:px-8">
      <div className="card p-8">
        <span className="chip border border-warning/25 bg-warning-tint text-warning">
          Awaiting venue confirmation
        </span>
        <h1 className="mt-4 font-display text-headline text-ink">
          Request sent. The venue confirms next.
        </h1>
        <p className="mt-3 text-body text-ink-muted">
          {booking.venue_name} has been asked to confirm {booking.request_title} on{" "}
          {booking.event_date ? longDate(booking.event_date) : "the agreed date"}. They usually
          reply within 24 hours. Your dashboard shows this booking as awaiting confirmation until
          they do.
        </p>

        <dl className="mt-6 grid gap-4 border-y border-line py-4 sm:grid-cols-2">
          <div>
            <dt className="text-caption uppercase tracking-widest text-ink-muted">Reference</dt>
            <dd className="mt-1 font-mono text-lg tabular text-ink">{booking.reference}</dd>
          </div>
          <div>
            <dt className="text-caption uppercase tracking-widest text-ink-muted">Total</dt>
            <dd className="mt-1 font-mono text-lg tabular text-ink">{money(booking.total_pence)}</dd>
          </div>
          <div>
            <dt className="text-caption uppercase tracking-widest text-ink-muted">Deposit</dt>
            <dd className="mt-1 font-mono tabular text-ink">{money(booking.deposit_pence)}</dd>
          </div>
          <div>
            <dt className="text-caption uppercase tracking-widest text-ink-muted">Payment</dt>
            <dd className="mt-1 text-ink">
              {booking.payment_method === "card" ? "Card" : "Invoice"}
            </dd>
          </div>
        </dl>

        <div className="mt-6 rounded-lg bg-surface-raised p-4">
          <p className="text-sm font-medium text-ink">What happens next</p>
          <ol className="mt-2 space-y-1 text-sm text-ink-muted">
            <li>1. The venue confirms the room is available on that date.</li>
            <li>2. You get an email and a dashboard update the moment they do.</li>
            <li>3. The deposit invoice — or card receipt — follows confirmation.</li>
          </ol>
        </div>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <Link href="/dashboard" className="btn btn-primary">
            Go to dashboard
          </Link>
          <Link href="/venues" className="btn btn-secondary">
            Browse more venues
          </Link>
        </div>
      </div>
    </div>
  );
}
