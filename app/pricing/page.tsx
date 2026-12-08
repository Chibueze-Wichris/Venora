import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pricing · Venora",
  description:
    "Free for buyers. Venues pay commission on confirmed bookings only — no listing fee, no subscription.",
};

const BUYER = [
  "Describing an event and receiving quotes is free",
  "Comparing quotes side by side is free",
  "You pay the venue's price, nothing on top",
  "No card is taken until a booking is confirmed",
];

const VENUE = [
  "Listing and verification are free",
  "Sending quotes is free",
  "Commission is charged on confirmed bookings only",
  "A cancellation reverses its commission line",
];

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-shell px-4 py-14 md:px-8">
      <header className="max-w-2xl">
        <p className="text-caption uppercase tracking-widest text-ink-muted">Pricing</p>
        <h1 className="mt-3 font-display text-display text-ink">
          Free for buyers. Venues pay when they win.
        </h1>
        <p className="mt-4 text-body text-ink-muted">
          We think a marketplace should not earn on activity it has not delivered. Nothing is charged
          for a brief, a quote or a comparison — only for a booking a venue has confirmed.
        </p>
      </header>

      <div className="mt-12 grid gap-6 md:grid-cols-2">
        <section className="card p-8" aria-labelledby="buyers">
          <p className="text-caption uppercase tracking-widest text-ink-muted">For buyers</p>
          <h2 id="buyers" className="mt-2 font-display text-4xl text-ink">
            £0
          </h2>
          <p className="mt-1 text-sm text-ink-muted">Always. You pay the venue's quoted price.</p>
          <ul className="mt-6 space-y-3 border-t border-line pt-6">
            {BUYER.map((item) => (
              <li key={item} className="flex gap-3 text-sm">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-success" aria-hidden="true" />
                <span className="text-ink">{item}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-caption text-ink-muted">
            The quote you accept is the price you pay. There is no Venora booking fee on top, and the
            total you compared is the total on the invoice.
          </p>
          <Link href="/briefs/new" className="btn btn-primary mt-6 w-full">
            Describe an event
          </Link>
        </section>

        <section className="card border-cobalt/30 p-8" aria-labelledby="venues">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-caption uppercase tracking-widest text-ink-muted">For venues</p>
              <h2 id="venues" className="mt-2 font-display text-4xl text-ink">
                8% <span className="text-lg font-normal text-ink-muted">+ VAT</span>
              </h2>
              <p className="mt-1 text-sm text-ink-muted">of the venue total, on confirmed bookings.</p>
            </div>
            <span className="chip border border-champagne/50 bg-champagne-tint text-ink">
              No listing fee
            </span>
          </div>
          <ul className="mt-6 space-y-3 border-t border-line pt-6">
            {VENUE.map((item) => (
              <li key={item} className="flex gap-3 text-sm">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cobalt" aria-hidden="true" />
                <span className="text-ink">{item}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-caption text-ink-muted">
            Commission is computed on the booking total recorded at confirmation and shown in your
            ledger. Disputed lines are visible, not silently adjusted.
          </p>
          <Link href="/for-venues" className="btn btn-secondary mt-6 w-full">
            What listing involves
          </Link>
        </section>
      </div>

      <section className="mt-10 rounded-xl border border-line bg-surface-raised p-6" aria-labelledby="worked">
        <h2 id="worked" className="font-display text-2xl text-ink">
          A worked example
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          A 60-person strategy day at £3,100 including VAT, confirmed.
        </p>
        <dl className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-caption uppercase tracking-widest text-ink-muted">Buyer pays</dt>
            <dd className="mt-1 font-mono text-2xl tabular text-ink">£3,100</dd>
            <dd className="text-caption text-ink-muted">the quoted total, no additions</dd>
          </div>
          <div>
            <dt className="text-caption uppercase tracking-widest text-ink-muted">Venue commission</dt>
            <dd className="mt-1 font-mono text-2xl tabular text-ink">£248</dd>
            <dd className="text-caption text-ink-muted">8% of the venue total</dd>
          </div>
          <div>
            <dt className="text-caption uppercase tracking-widest text-ink-muted">Venue receives</dt>
            <dd className="mt-1 font-mono text-2xl tabular text-ink">£2,852</dd>
            <dd className="text-caption text-ink-muted">before VAT treatment on commission</dd>
          </div>
        </dl>
      </section>

      <p className="mt-8 max-w-2xl text-sm text-ink-muted">
        Launch scope is Leicester, weekday events for 10–100 guests. We have not priced a national
        rollout because we have not done one — any figure for it would be invented.
      </p>
    </div>
  );
}
