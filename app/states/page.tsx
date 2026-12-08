import Link from "next/link";
import type { Metadata } from "next";

import { PhotoPlaceholder } from "@/components/ui/photo-placeholder";
import { Alert, StatusChip } from "@/components/ui/status";
import { EmptyState } from "@/components/ui/states";

export const metadata: Metadata = {
  title: "Design states · Venora",
  description: "The loading, empty, error and edge states every screen in Venora must handle.",
};

/**
 * A living page rather than a document: every state below renders the real
 * component the product uses, so a change to a component shows up here too.
 */
export default function StatesPage() {
  return (
    <div className="mx-auto max-w-shell px-4 py-14 md:px-8">
      <header className="max-w-2xl">
        <p className="text-caption uppercase tracking-widest text-ink-muted">Design states</p>
        <h1 className="mt-3 font-display text-display text-ink">
          Every screen has four states. These are all of them.
        </h1>
        <p className="mt-4 text-body text-ink-muted">
          A product that only designs the happy path ships a product that lies when the network
          fails. These are the real components, rendered live.
        </p>
      </header>

      <Section title="Status" note="Colour is never the only signal — every state has a dot and a word.">
        <div className="flex flex-wrap gap-2">
          <StatusChip tone="neutral">Draft</StatusChip>
          <StatusChip tone="info">Quote sent</StatusChip>
          <StatusChip tone="warning">Awaiting venue</StatusChip>
          <StatusChip tone="success">Confirmed</StatusChip>
          <StatusChip tone="danger">Cancelled</StatusChip>
        </div>
      </Section>

      <Section title="Messages" note="Specific, actionable, and never blaming the person reading it.">
        <div className="grid gap-3 md:grid-cols-2">
          <Alert tone="info" title="Likely available — venue to confirm">
            No conflicting booking is recorded. Only the venue can confirm the date.
          </Alert>
          <Alert tone="warning" title="Quote expires on 8 January">
            After that the venue's prices may change and the quote cannot be accepted.
          </Alert>
          <Alert tone="success" title="Booking confirmed">
            Waterside accepted your request. The deposit invoice follows.
          </Alert>
          <Alert tone="danger" title="This quote has expired">
            Ask the venue to refresh pricing — an expired quote cannot be accepted.
          </Alert>
        </div>
      </Section>

      <Section title="Empty" note="An empty state explains what would fill it, not that something went wrong.">
        <div className="grid gap-4 md:grid-cols-2">
          <EmptyState
            title="No quotes yet"
            body="Venues have 24 hours to reply. You will see each quote here, itemised, as it arrives."
            action={
              <Link href="/venues" className="btn btn-secondary">
                Browse venues meanwhile
              </Link>
            }
          />
          <EmptyState
            title="No briefs yet"
            body="A brief is one description of your event. Venora turns it into a request that verified Leicester venues can answer."
          />
        </div>
      </Section>

      <Section
        title="Photograph placeholder"
        note="Venues without photographs show an honest placeholder — never a stock room they do not own."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <PhotoPlaceholder label="Main Hall" ratio="16/9" />
          <PhotoPlaceholder label="Canal Room" ratio="16/9" />
          <PhotoPlaceholder label="Breakout 2" ratio="16/9" />
        </div>
        <p className="mt-3 text-caption text-ink-muted">
          The placeholder says “Photo not supplied”. It does not imply a photograph exists.
        </p>
      </Section>

      <Section title="Skeleton" note="Loading keeps the shape of the content so nothing jumps when it arrives.">
        <div className="card p-6">
          <div className="skeleton h-4 w-24 rounded" />
          <div className="skeleton mt-3 h-8 w-2/3 rounded" />
          <div className="skeleton mt-2 h-4 w-1/2 rounded" />
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <div className="skeleton h-24 rounded-lg" />
            <div className="skeleton h-24 rounded-lg" />
            <div className="skeleton h-24 rounded-lg" />
          </div>
        </div>
      </Section>

      <Section title="Money & dates" note="Pence in, pounds out. A missing figure is a dash, never a zero.">
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Figure label="Total">£3,100</Figure>
          <Figure label="Exact (VAT)">£516.67</Figure>
          <Figure label="Unknown">—</Figure>
          <Figure label="Date to confirm">—</Figure>
        </dl>
      </Section>

      <Section
        title="Content rules"
        note="The things that must never appear, written down so a future change has to argue with them."
      >
        <ul className="grid gap-3 md:grid-cols-2">
          {[
            "No star ratings or review counts until a booking produces one",
            "No “recommended” label — the cheapest is “Lowest total”",
            "No green availability calendar — only “likely available, venue to confirm”",
            "No savings percentages that were not measured",
            "No stock imagery presented as a venue's room",
            "No champagne badge on an unverified venue",
          ].map((rule) => (
            <li key={rule} className="flex gap-3 rounded-lg border border-line p-3 text-sm text-ink">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-danger" aria-hidden="true" />
              {rule}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

function Section({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-12 border-t border-line pt-8">
      <div className="flex flex-col justify-between gap-1 md:flex-row md:items-baseline">
        <h2 className="font-display text-2xl text-ink">{title}</h2>
        <p className="max-w-lg text-sm text-ink-muted md:text-right">{note}</p>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Figure({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-line p-4">
      <dt className="text-caption uppercase tracking-widest text-ink-muted">{label}</dt>
      <dd className="mt-1 font-mono text-xl tabular text-ink">{children}</dd>
    </div>
  );
}
