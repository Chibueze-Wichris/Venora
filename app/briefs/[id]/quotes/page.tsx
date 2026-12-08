"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import { VerifiedBadge } from "@/components/ui/status";
import { EmptyState, InlineError, LoadingPanel } from "@/components/ui/states";
import { endpoints } from "@/lib/api/endpoints";
import type { Quote } from "@/lib/api/types";
import { longDate } from "@/lib/dates";
import { money, moneyExact } from "@/lib/money";
import { useApi } from "@/lib/use-api";

export default function QuotesPage() {
  const params = useParams<{ id: string }>();
  const requestId = params?.id as string;
  const [differencesOnly, setDifferencesOnly] = useState(false);

  const { status, data, error, retry } = useApi(
    () => endpoints.quotes(requestId),
    [requestId],
  );

  if (status === "loading") {
    return (
      <div className="mx-auto max-w-shell px-4 py-14 md:px-8">
        <LoadingPanel label="Loading quotes" />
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

  const quotes = data.quotes ?? [];

  return (
    <div className="mx-auto max-w-shell px-4 py-10 md:px-8 md:py-14">
      <nav aria-label="Breadcrumb" className="text-sm text-ink-muted">
        <Link href="/dashboard" className="hover:text-ink">
          Dashboard
        </Link>
        <span aria-hidden="true"> / </span>
        <span className="text-ink">{data.request_title}</span>
      </nav>

      <header className="mt-4 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-caption uppercase tracking-widest text-ink-muted">
            {data.event_date ? longDate(data.event_date) : "Date to confirm"}
          </p>
          <h1 className="mt-2 font-display text-headline text-ink">
            {quotes.length} {quotes.length === 1 ? "quote" : "quotes"} to compare
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-muted">
            Every total below is the sum of what the venue entered, calculated by Venora. VAT is
            separated so finance can reconcile it. Availability is still subject to the venue
            confirming the date.
          </p>
        </div>
        {quotes.length > 0 ? (
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
            Download PDF
          </button>
        ) : null}
      </header>

      {quotes.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            title="No quotes yet"
            body="Venues have been asked and have 24 hours to reply. You will see each quote here as it arrives — there is nothing to refresh manually."
            action={
              <Link href="/dashboard" className="btn btn-secondary">
                Back to dashboard
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setDifferencesOnly((value) => !value)}
              aria-pressed={differencesOnly}
              className={`chip border ${
                differencesOnly
                  ? "border-cobalt bg-cobalt/10 text-cobalt"
                  : "border-line text-ink-muted"
              }`}
            >
              Highlight differences only
            </button>
            <p className="text-caption text-ink-muted">
              Cheapest is labelled because it is a fact. Nothing here is marked &ldquo;recommended&rdquo;.
            </p>
          </div>

          {/* Desktop table */}
          <div className="mt-5 hidden overflow-x-auto rounded-xl border border-line bg-surface md:block">
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">
                Quote comparison for {data.request_title}. Totals calculated by Venora from venue
                line items.
              </caption>
              <thead>
                <tr>
                  <th scope="col" className="w-48 border-b border-line p-4 align-bottom">
                    <span className="text-caption uppercase tracking-widest text-ink-muted">
                      Venue
                    </span>
                  </th>
                  {quotes.map((quote) => (
                    <th key={quote.id} scope="col" className="border-b border-l border-line p-4 align-bottom">
                      <span className="block font-display text-xl text-ink">{quote.venue_name}</span>
                      <span className="mt-0.5 block text-caption text-ink-muted">
                        {quote.venue_area}
                      </span>
                      <span className="mt-2 flex flex-wrap gap-1">
                        <VerifiedBadge compact />
                        {quote.label ? (
                          <span className="chip border border-champagne/50 bg-champagne-tint text-ink">
                            {quote.label}
                          </span>
                        ) : null}
                        {quote.expired ? (
                          <span className="chip border border-warning/25 bg-warning-tint text-warning">
                            Expired
                          </span>
                        ) : null}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="bg-surface-raised">
                  <th scope="row" className="p-4 text-sm font-medium text-ink">
                    Total
                  </th>
                  {quotes.map((quote) => (
                    <td key={quote.id} className="border-l border-line p-4">
                      <span className="block font-mono text-2xl tabular text-ink">
                        {money(quote.totals?.total_pence)}
                      </span>
                      <span className="text-caption uppercase tracking-widest text-ink-muted">
                        Calculated by Venora
                      </span>
                    </td>
                  ))}
                </tr>
                <ComparisonSection title="Price & terms" quotes={quotes} differencesOnly={differencesOnly} />
                <ComparisonRows quotes={quotes} differencesOnly={differencesOnly} />
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <ul className="mt-5 space-y-4 md:hidden">
            {quotes.map((quote) => (
              <li key={quote.id}>
                <QuoteCard quote={quote} />
              </li>
            ))}
          </ul>

          {quotes.length > 1 ? (
            <div className="mt-6 rounded-xl border border-line bg-surface-raised p-5">
              <p className="text-caption uppercase tracking-widest text-ink-muted">
                What the numbers do not say
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                The lowest total is the lowest total. It is not a recommendation, and it does not
                account for which room suits a strategy day better, how far guests will walk from
                the station, or whether the venue replied in four hours or four days. Those are your
                calls.
              </p>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

function ComparisonSection({
  title,
  quotes,
  differencesOnly,
}: {
  title: string;
  quotes: Quote[];
  differencesOnly: boolean;
}) {
  return (
    <tr>
      <th colSpan={quotes.length + 1} scope="colgroup" className="border-b border-line bg-canvas px-4 pb-2 pt-5 text-left">
        <span className="text-caption uppercase tracking-widest text-ink-muted">{title}</span>
      </th>
    </tr>
  );
}

type CompareRow = {
  label: string;
  render: (quote: Quote) => string;
  compare: (quote: Quote) => string | number | null | undefined;
};

function ComparisonRows({ quotes, differencesOnly }: { quotes: Quote[]; differencesOnly: boolean }) {
  const rows: CompareRow[] = [
    {
      label: "Subtotal",
      render: (quote: Quote) => money(quote.totals?.subtotal_pence),
      compare: (quote: Quote) => quote.totals?.subtotal_pence,
    },
    {
      label: "VAT (20%)",
      render: (quote: Quote) =>
        quote.vat_inclusive ? `${moneyExact(quote.totals?.vat_pence)} included` : `+ ${moneyExact(quote.totals?.vat_pence)}`,
      compare: (quote: Quote) => quote.totals?.vat_pence,
    },
    {
      label: "Deposit to confirm",
      render: (quote: Quote) => `${money(quote.deposit_pence)} (${quote.deposit_percent}%)`,
      compare: (quote: Quote) => quote.deposit_pence,
    },
    {
      label: "Quote valid until",
      render: (quote: Quote) => longDate(quote.valid_until),
      compare: (quote: Quote) => quote.valid_until,
    },
    {
      label: "Line items",
      render: (quote: Quote) => `${quote.lines?.length ?? 0}`,
      compare: (quote: Quote) => quote.lines?.length ?? 0,
    },
    {
      label: "Cancellation",
      render: (quote: Quote) => quote.cancellation_terms ?? "Not stated",
      compare: (quote: Quote) => quote.cancellation_terms,
    },
  ];

  return (
    <>
      {rows.map((row) => {
        const values = quotes.map(row.compare);
        const differs = new Set(values.map(String)).size > 1;
        if (differencesOnly && !differs) return null;
        return (
          <tr key={row.label} className="border-t border-line">
            <th scope="row" className="p-4 text-sm font-normal text-ink-muted">
              {row.label}
            </th>
            {quotes.map((quote) => (
              <td key={quote.id} className="border-l border-line p-4 font-mono text-sm tabular text-ink">
                {row.render(quote)}
              </td>
            ))}
          </tr>
        );
      })}

      {/* Itemised lines, grouped */}
      <tr>
        <th colSpan={quotes.length + 1} scope="colgroup" className="border-b border-t border-line bg-canvas px-4 pb-2 pt-5 text-left">
          <span className="text-caption uppercase tracking-widest text-ink-muted">
            Itemised lines
          </span>
        </th>
      </tr>
      {Array.from(
        new Set(quotes.flatMap((quote) => (quote.lines ?? []).map((line) => line.category))),
      ).map((category) => (
        <tr key={category} className="border-t border-line">
          <th scope="row" className="p-4 text-sm font-normal capitalize text-ink-muted">
            {category.replace("_", " ")}
          </th>
          {quotes.map((quote) => {
            const line = (quote.lines ?? []).find((item) => item.category === category);
            return (
              <td key={quote.id} className="border-l border-line p-4">
                {line ? (
                  <>
                    <span className="block font-mono text-sm tabular text-ink">
                      {money(line.line_total_pence)}
                    </span>
                    <span className="text-caption text-ink-muted">
                      {line.quantity} × {line.description}
                    </span>
                  </>
                ) : (
                  <span className="text-caption text-ink-muted">Not quoted</span>
                )}
              </td>
            );
          })}
        </tr>
      ))}

      <tr>
        <th scope="row" className="p-4">
          <span className="sr-only">Actions</span>
        </th>
        {quotes.map((quote) => (
          <td key={quote.id} className="border-l border-line p-4">
            <Link
              href={`/book/${quote.id}`}
              className={`btn w-full ${quote.label ? "btn-primary" : "btn-secondary"}`}
              aria-disabled={quote.expired}
            >
              {quote.expired ? "Quote expired" : "Accept & book"}
            </Link>
          </td>
        ))}
      </tr>
    </>
  );
}

function QuoteCard({ quote }: { quote: Quote }) {
  return (
    <article className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl text-ink">{quote.venue_name}</h2>
          <p className="text-caption text-ink-muted">{quote.venue_area}</p>
        </div>
        {quote.label ? (
          <span className="chip border border-champagne/50 bg-champagne-tint text-ink">
            {quote.label}
          </span>
        ) : null}
      </div>

      <div className="mt-4 rounded-lg bg-surface-raised p-3">
        <p className="font-mono text-2xl tabular text-ink">{money(quote.totals?.total_pence)}</p>
        <p className="text-caption uppercase tracking-widest text-ink-muted">Calculated by Venora</p>
      </div>

      <dl className="mt-3 space-y-1 text-sm">
        <div className="flex justify-between">
          <dt className="text-ink-muted">VAT</dt>
          <dd className="font-mono tabular text-ink">
            {quote.vat_inclusive ? "included" : "added"}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-ink-muted">Deposit</dt>
          <dd className="font-mono tabular text-ink">{money(quote.deposit_pence)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-ink-muted">Valid until</dt>
          <dd className="text-ink">{longDate(quote.valid_until)}</dd>
        </div>
      </dl>

      <details className="mt-3 border-t border-line pt-3">
        <summary className="cursor-pointer text-sm text-cobalt">Itemised lines</summary>
        <ul className="mt-2 space-y-1">
          {(quote.lines ?? []).map((line) => (
            <li key={line.id} className="flex justify-between gap-3 text-sm">
              <span className="text-ink-muted">
                {line.quantity} × {line.description}
              </span>
              <span className="font-mono tabular text-ink">{money(line.line_total_pence)}</span>
            </li>
          ))}
        </ul>
      </details>

      <Link href={`/book/${quote.id}`} className="btn btn-primary mt-4 w-full">
        {quote.expired ? "Quote expired" : "Accept & book"}
      </Link>
    </article>
  );
}
