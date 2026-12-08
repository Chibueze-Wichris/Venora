import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "How it works · Venora",
  description:
    "Describe your event in a paragraph. Verified Leicester venues reply with itemised quotes you can compare line by line.",
};

const STEPS = [
  {
    number: "01",
    title: "Describe the event",
    body: "One paragraph is enough. “Strategy day for 60 in Leicester, classroom layout, 14 January, lunch, under £3,000.” Venora reads it into a structured brief — date, headcount, layout, catering, budget — and marks anything it inferred so you can correct it.",
    detail: "The parser never invents a date or a budget. If it is not in your words, the field stays empty.",
  },
  {
    number: "02",
    title: "Venora matches the rooms",
    body: "Matching uses capacity per layout, not a single headcount, plus the amenities you asked for. A room that seats 60 theatre-style but 30 classroom is not offered for a classroom day.",
    detail: "Every venue in the match list is verified by Venora ops before it can appear.",
  },
  {
    number: "03",
    title: "Venues quote, itemised",
    body: "Room hire, catering, AV, equipment, parking, service — each on its own line, VAT shown separately. The total is calculated by Venora from those lines, so no two venues can hide a figure in a lump sum.",
    detail: "Quotes carry their validity date. An expired quote cannot be accepted.",
  },
  {
    number: "04",
    title: "Compare, then book",
    body: "The comparison table lines venues up side by side and defaults to showing only what differs. Accept the one that fits; the venue confirms the date before anything is charged.",
    detail: "Cheapest is labelled “Lowest total”. We never call it “recommended”.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-shell px-4 py-14 md:px-8">
      <header className="max-w-2xl">
        <p className="text-caption uppercase tracking-widest text-ink-muted">How it works</p>
        <h1 className="mt-3 font-display text-display text-ink">
          From one paragraph to a priced, confirmed room.
        </h1>
        <p className="mt-4 text-body text-ink-muted">
          Corporate events in Leicester have a pricing problem, not a search problem. Venora exists to
          make the price visible before you commit — and to make the venue answer quickly.
        </p>
      </header>

      <ol className="mt-14 space-y-4">
        {STEPS.map((step, index) => (
          <li
            key={step.number}
            className="grid gap-6 rounded-2xl border border-line bg-surface p-6 md:grid-cols-12 md:p-8"
          >
            <div className="md:col-span-2">
              <span className="font-mono text-4xl tabular text-cobalt/40">{step.number}</span>
            </div>
            <div className="md:col-span-6">
              <h2 className="font-display text-2xl text-ink">{step.title}</h2>
              <p className="mt-2 text-body text-ink-muted">{step.body}</p>
            </div>
            <div className="md:col-span-4">
              <div className="rounded-lg bg-surface-raised p-4">
                <p className="text-caption uppercase tracking-widest text-ink-muted">Why it matters</p>
                <p className="mt-1 text-sm text-ink">{step.detail}</p>
              </div>
              {index === 0 ? (
                <Link href="/briefs/new" className="btn btn-primary mt-3 w-full">
                  Try it with your event
                </Link>
              ) : null}
            </div>
          </li>
        ))}
      </ol>

      <section className="mt-14 grid gap-6 md:grid-cols-3">
        <Principle title="Totals are calculated, not typed">
          Every price is the sum of its lines, computed on read. When a venue edits a line, the total
          moves with it — there is no second place for a number to live.
        </Principle>
        <Principle title="Availability is a venue answer">
          We show “Likely available — venue to confirm” until the venue confirms. No calendar is
          assumed to be right.
        </Principle>
        <Principle title="Verified means checked">
          The badge appears only after ops has confirmed the address, photographs, capacities,
          pricing rules and cancellation terms.
        </Principle>
      </section>

      <div className="mt-12 flex flex-col gap-3 sm:flex-row">
        <Link href="/briefs/new" className="btn btn-primary">
          Describe an event
        </Link>
        <Link href="/trust" className="btn btn-secondary">
          How verification works
        </Link>
      </div>
    </div>
  );
}

function Principle({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-line p-5">
      <h3 className="text-base font-medium text-ink">{title}</h3>
      <p className="mt-2 text-sm text-ink-muted">{children}</p>
    </div>
  );
}
