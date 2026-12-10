import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Verification & trust · Venora",
  description:
    "What the Venora verified badge means, what it does not mean, and how pricing and availability are kept honest.",
};

const CLAIMS = [
  {
    claim: "Verified badge",
    means:
      "Ops has checked the venue's address and contact, at least three photographs, capacities per layout, published pricing rules and full cancellation terms.",
    not: "A quality rating. We have not scored the food or the service, and we do not pretend to.",
  },
  {
    claim: "“Likely available”",
    means:
      "No conflicting booking is recorded for that space and date in Venora, and the venue has not blocked it.",
    not: "A confirmed date. Only the venue can confirm one, and the booking shows as awaiting confirmation until they do.",
  },
  {
    claim: "Totals",
    means:
      "Calculated by Venora from the venue's own line items, with VAT separated. When a line changes, the total recalculates.",
    not: "A written offer. The quote's validity date is the venue's, and an expired quote cannot be accepted.",
  },
  {
    claim: "Lowest total",
    means: "The smallest gross total among the quotes on that brief, as of right now.",
    not: "A recommendation. We do not rank venues by preference, and we are not paid to.",
  },
];

export default function TrustPage() {
  return (
    <div className="mx-auto max-w-shell px-4 py-14 md:px-8">
      <header className="max-w-2xl">
        <p className="text-caption uppercase tracking-widest text-ink-muted">Verification & trust</p>
        <h1 className="mt-3 font-display text-display text-ink">
          Every claim on this site has a precise meaning.
        </h1>
        <p className="mt-4 text-body text-ink-muted">
          Trust is a set of specific promises, not a tone of voice. Below is what we check, what we
          refuse to imply, and where the limits are.
        </p>
      </header>

      <section className="mt-12" aria-labelledby="claims">
        <h2 id="claims" className="font-display text-3xl text-ink">
          What we say, and what it means
        </h2>
        <div className="mt-6 space-y-4">
          {CLAIMS.map((item) => (
            <div key={item.claim} className="grid gap-4 rounded-xl border border-line bg-surface p-6 md:grid-cols-12">
              <div className="md:col-span-3">
                <p className="font-display text-xl text-ink">{item.claim}</p>
              </div>
              <div className="md:col-span-5">
                <p className="text-caption uppercase tracking-widest text-success">Means</p>
                <p className="mt-1 text-sm text-ink">{item.means}</p>
              </div>
              <div className="md:col-span-4">
                <p className="text-caption uppercase tracking-widest text-ink-muted">
                  Does not mean
                </p>
                <p className="mt-1 text-sm text-ink-muted">{item.not}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-14 grid gap-6 md:grid-cols-2" aria-labelledby="rules">
        <div>
          <h2 id="rules" className="font-display text-3xl text-ink">
            Rules we hold ourselves to
          </h2>
          <ul className="mt-4 space-y-4">
            {[
              {
                title: "No reviews we do not have",
                body: "There are no star ratings on venue pages because nobody has run an event through Venora yet. A booking produces a review; until then the space is empty, deliberately.",
              },
              {
                title: "No sponsored placement",
                body: "The comparison table orders by price when you ask it to. No venue can pay to move up it.",
              },
              {
                title: "No invented availability",
                body: "We do not generate a green calendar. “Likely available” is a statement about what Venora knows, and it says so.",
              },
              {
                title: "Numbers that are targets say so",
                body: "Launch figures on the homepage are labelled as targets. We will not quote a savings percentage we have not measured.",
              },
            ].map((rule) => (
              <li key={rule.title} className="rounded-lg border border-line p-4">
                <p className="text-sm font-medium text-ink">{rule.title}</p>
                <p className="mt-1 text-sm text-ink-muted">{rule.body}</p>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="font-display text-3xl text-ink">Your data</h2>
          <div className="mt-4 space-y-4 rounded-xl border border-line bg-surface p-6">
            <div>
              <p className="text-sm font-medium text-ink">What a venue sees</p>
              <p className="mt-1 text-sm text-ink-muted">
                Your business name, your name, and the event details in your brief. Not your email
                until you accept a quote, and never your phone number before a booking exists.
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-ink">What we keep</p>
              <p className="mt-1 text-sm text-ink-muted">
                Briefs, quotes and bookings are retained for accounting and dispute purposes. Quotes
                are immutable records once accepted.
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-ink">What we do not do</p>
              <p className="mt-1 text-sm text-ink-muted">
                We do not sell enquiry data, and we do not pass your brief to venues you did not ask
                us to contact.
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-xl bg-surface-raised p-5 text-sm text-ink-muted">
            Questions about a specific claim?{" "}
            <a href="mailto:ops@venora.co.uk" className="text-cobalt hover:underline">
              Ask ops directly
            </a>
            .
          </div>
        </div>
      </section>

      <div className="mt-12 flex flex-col gap-3 sm:flex-row">
        <Link href="/venues" className="btn btn-primary">
          Browse verified venues
        </Link>
        <Link href="/how-it-works" className="btn btn-secondary">
          How it works
        </Link>
      </div>
    </div>
  );
}
