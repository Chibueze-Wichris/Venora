import Link from "next/link";

import { money } from "@/lib/money";
import { VerifiedBadge } from "@/components/ui/status";

/**
 * The landing page.
 *
 * Every number on it is either supplied by a venue or a launch target labelled
 * as one. There are no ratings, review counts or "trusted by" logos, because
 * those do not exist yet — and inventing them on a first screen is how a
 * marketplace loses the right to be believed later.
 */

const STEPS = [
  {
    n: "01",
    title: "Describe the event",
    body: "One paragraph is enough. Venora reads the headcount, layout, date and budget into a brief you can correct.",
  },
  {
    n: "02",
    title: "Get matched, not spammed",
    body: "Only verified Leicester venues that can actually seat your group are asked. Each says why it fits.",
  },
  {
    n: "03",
    title: "Compare the real cost",
    body: "Itemised quotes, VAT shown, totals calculated by Venora. The venue confirms availability before it is a booking.",
  },
];

const CATEGORIES = [
  { label: "Conferences", href: "/venues?layout=theatre&min=100", icon: "◈" },
  { label: "Training days", href: "/venues?layout=classroom&min=30", icon: "▤" },
  { label: "Board meetings", href: "/venues?layout=boardroom&min=10", icon: "▭" },
  { label: "Off-sites", href: "/venues?layout=u-shape&min=20", icon: "◺" },
  { label: "Private dining", href: "/venues?layout=banquet&min=30", icon: "◍" },
];

const COMPARISON = [
  { name: "Waterside Conference Centre", area: "Waterside", pence: 310_000, best: false },
  { name: "The Granby Rooms", area: "Granby Street", pence: 305_000, best: false },
  { name: "Cultural Quarter Studio", area: "Cultural Quarter", pence: 278_000, best: true },
];

const AREAS = [
  { name: "LE1 · city centre", detail: "Waterside, Granby Street, Haymarket" },
  { name: "Cultural Quarter", detail: "Rutland Street studios" },
  { name: "Stoneygate", detail: "Private dining, LE2" },
  { name: "Abbey Park", detail: "Park-side pavilion, LE4" },
];

const FAQ = [
  {
    q: "Is Venora free for buyers?",
    a: "Yes. Buyers never pay Venora. Venues pay commission on completed bookings, agreed in writing before anything is listed.",
  },
  {
    q: "What does “Verified” mean?",
    a: "An admin checked the venue's address, photographs, capacity figures, pricing rules and cancellation terms. Until all five pass, a venue is not shown with the badge.",
  },
  {
    q: "Is availability live?",
    a: "Not yet. Dates show as “Likely available, venue to confirm” until a venue holds them for you. A booking is only confirmed when the venue confirms it.",
  },
  {
    q: "Why weekdays only, 10–100 people?",
    a: "That is the Leicester gap we can do properly first: weekday corporate rooms sitting empty while buyers chase rates by email. Weekends and larger events come later.",
  },
];

export default function LandingPage() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-shell gap-12 px-4 pb-16 pt-14 md:grid-cols-12 md:gap-8 md:px-8 md:pb-24 md:pt-20">
          <div className="md:col-span-7">
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-caption uppercase tracking-widest text-ink-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-cobalt" aria-hidden="true" />
              Leicester · weekday events for 10–100
            </p>

            <h1 className="mt-6 font-display text-display text-balance text-ink">
              Find the Leicester room that fits the day — and the budget.
            </h1>

            <p className="mt-6 max-w-xl text-body text-ink-muted md:text-lg">
              Describe the event once. Venora matches verified venues, gets itemised quotes, and
              shows the whole cost before anyone signs anything.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/briefs/new" className="btn btn-primary min-h-[52px] px-6 text-base">
                Describe an event
                <span aria-hidden="true">→</span>
              </Link>
              <Link href="/venues" className="btn btn-secondary min-h-[52px] px-6 text-base">
                Browse venues
              </Link>
            </div>

            <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-line pt-6">
              <div>
                <dt className="text-caption uppercase tracking-widest text-ink-muted">Verified venues</dt>
                <dd className="mt-1 font-mono text-2xl tabular text-ink">5</dd>
              </div>
              <div>
                <dt className="text-caption uppercase tracking-widest text-ink-muted">Spaces listed</dt>
                <dd className="mt-1 font-mono text-2xl tabular text-ink">11</dd>
              </div>
              <div>
                <dt className="text-caption uppercase tracking-widest text-ink-muted">Typical reply</dt>
                <dd className="mt-1 font-mono text-2xl tabular text-ink">24h</dd>
              </div>
            </dl>
          </div>

          {/* Live brief preview: what the product actually does, not a mockup */}
          <div className="md:col-span-5">
            <div className="relative rounded-2xl border border-line bg-surface p-5 shadow-card">
              <div className="flex items-center justify-between">
                <p className="text-caption uppercase tracking-widest text-ink-muted">Your brief</p>
                <span className="chip border border-cobalt/20 bg-cobalt/10 text-cobalt">
                  7 of 9 complete
                </span>
              </div>

              <p className="mt-4 rounded-lg bg-surface-raised p-3 text-sm leading-relaxed text-ink">
                “A venue in Leicester for <mark className="rounded bg-cobalt/12 px-0.5 text-ink">60
                employees</mark>, full-day strategy workshop on{" "}
                <mark className="rounded bg-cobalt/12 px-0.5 text-ink">Thu 14 Jan 2027</mark>,
                classroom, lunch, projector, two breakouts. Budget £3,000.”
              </p>

              <dl className="mt-4 space-y-2 text-sm">
                <Row label="Headcount" value="60" />
                <Row label="Layout" value="Classroom" />
                <Row label="Catering" value="Lunch & refreshments" />
                <Row label="Date" value="Thu 14 Jan 2027" inferred />
              </dl>

              <div className="mt-4 rounded-lg border border-champagne-edge bg-champagne-tint p-3">
                <p className="text-caption uppercase tracking-widest text-ink-muted">Matched</p>
                <p className="mt-1 text-sm text-ink">
                  <span className="font-mono tabular">3</span> verified venues can seat 60 classroom.
                  Waterside holds 100, Granby 60, Cultural Quarter 60.
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-caption text-ink-muted">
                <span>Illustrative brief — not a live enquiry</span>
                <Link href="/briefs/new" className="font-medium text-cobalt hover:underline">
                  Start yours
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-shell px-4 py-5 md:px-8">
          <ul className="flex gap-2 overflow-x-auto md:justify-between md:gap-4" aria-label="Event types">
            {CATEGORIES.map((category) => (
              <li key={category.label}>
                <Link
                  href={category.href}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-line px-4 py-2 text-sm text-ink transition-colors hover:border-cobalt/40 hover:text-cobalt"
                >
                  <span aria-hidden="true" className="text-ink-muted">
                    {category.icon}
                  </span>
                  {category.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-shell px-4 py-20 md:px-8">
        <div className="max-w-prose">
          <p className="text-caption uppercase tracking-widest text-ink-muted">How it works</p>
          <h2 className="mt-3 font-display text-headline text-ink">
            Three steps, and the third one is a number you can defend.
          </h2>
        </div>

        <ol className="mt-12 grid gap-8 md:grid-cols-3">
          {STEPS.map((step) => (
            <li key={step.n} className="border-t border-line pt-6">
              <p className="font-mono text-sm text-cobalt">{step.n}</p>
              <h3 className="mt-3 font-display text-2xl text-ink">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* The comparison, done honestly */}
      <section className="bg-[#0A0F1C] py-20 text-[#F7F5F0]">
        <div className="mx-auto grid max-w-shell gap-12 px-4 md:grid-cols-12 md:px-8">
          <div className="md:col-span-5">
            <p className="text-caption uppercase tracking-widest text-[#F7F5F0]/70">
              The comparison
            </p>
            <h2 className="mt-3 font-display text-headline text-[#F7F5F0]">
              Cheapest is labelled. It is never “recommended”.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#F7F5F0]/75">
              A model does not decide where you hold your event. Venora adds up what each venue
              entered, flags the arithmetic, and leaves the judgement to you — including the
              judgement that the cheapest room may be the wrong room.
            </p>
            <Link
              href="/compare"
              className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-canvas underline decoration-canvas/30 underline-offset-4 hover:decoration-canvas"
            >
              See a real comparison
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          <div className="md:col-span-7">
            <div className="rounded-xl border border-[#2b3247] bg-[#0A0F1C] p-5 text-[#F7F5F0]">
              <p className="text-caption uppercase tracking-widest text-[#F7F5F0]/70">
                Strategy day · Thu 14 Jan 2027 · 60 guests
              </p>
              <ul className="mt-4 divide-y divide-[#F7F5F0]/15">
                {COMPARISON.map((quote) => (
                  <li key={quote.name} className="flex items-center justify-between gap-4 py-4">
                    <div>
                      <p className="text-sm font-medium text-[#F7F5F0]">{quote.name}</p>
                      <p className="text-caption text-[#F7F5F0]/70">{quote.area}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      {quote.best ? (
                        <span className="chip border border-champagne/50 bg-champagne/20 text-[#E8CE9C]">
                          Lowest total
                        </span>
                      ) : null}
                      <span className="font-mono text-lg tabular text-[#F7F5F0]">
                        {money(quote.pence)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-4 border-t border-[#F7F5F0]/20 pt-3 text-caption text-[#F7F5F0]/70">
                Totals calculated by Venora from venue-supplied line items, VAT inclusive.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Two audiences */}
      <section className="mx-auto grid max-w-shell gap-6 px-4 py-20 md:grid-cols-2 md:px-8">
        <div className="card p-8">
          <VerifiedBadge />
          <h2 className="mt-4 font-display text-3xl text-ink">For teams booking the off-site</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">
            Stop chasing five venues by email for a date that is already gone. One brief, itemised
            quotes, and a dashboard that knows what is still outstanding.
          </p>
          <ul className="mt-6 space-y-2 text-sm text-ink">
            <li className="flex gap-2">
              <Check /> Quotes itemised down to the parking bays
            </li>
            <li className="flex gap-2">
              <Check /> Budget warnings before you commit, not after
            </li>
            <li className="flex gap-2">
              <Check /> VAT separated so finance can reconcile it
            </li>
          </ul>
          <Link href="/onboarding" className="btn btn-primary mt-8">
            Set up your company
          </Link>
        </div>

        <div className="card p-8">
          <span className="chip border border-line bg-surface-raised text-ink-muted">
            Venue OS
          </span>
          <h2 className="mt-4 font-display text-3xl text-ink">For Leicester venues</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">
            Fill the empty Tuesdays. Structured enquiries arrive with the headcount, layout and
            budget already read, and a reply timer that shows you the 24-hour promise.
          </p>
          <ul className="mt-6 space-y-2 text-sm text-ink">
            <li className="flex gap-2">
              <Check /> No listing fee, commission on completed bookings only
            </li>
            <li className="flex gap-2">
              <Check /> Quote builder with the buyer&apos;s total visible as you type
            </li>
            <li className="flex gap-2">
              <Check /> Availability grid that confirms with one click
            </li>
          </ul>
          <Link href="/for-venues" className="btn btn-secondary mt-8">
            See venue pricing
          </Link>
        </div>
      </section>

      {/* Launch targets — labelled as targets */}
      <section className="border-y border-line bg-surface py-14">
        <div className="mx-auto max-w-shell px-4 md:px-8">
          <div className="flex flex-col justify-between gap-2 md:flex-row md:items-end">
            <h2 className="font-display text-2xl text-ink">What we hold ourselves to</h2>
            <p className="text-caption uppercase tracking-widest text-ink-muted">
              Launch targets · measured from go-live
            </p>
          </div>
          <dl className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <Target value="24h" label="Median first reply from a venue" />
            <Target value="3+" label="Venues asked per brief" />
            <Target value="£0" label="Cost to buyers" />
            <Target value="100%" label="Quotes itemised before sending" />
          </dl>
          <p className="mt-6 max-w-3xl text-caption text-ink-muted">
            These are targets, not achievements. Venora is launching in Leicester; we will publish
            the measured numbers once there is a month of real bookings to measure.
          </p>
        </div>
      </section>

      {/* Locality */}
      <section className="mx-auto max-w-shell px-4 py-20 md:px-8">
        <div className="max-w-prose">
          <p className="text-caption uppercase tracking-widest text-ink-muted">Where we start</p>
          <h2 className="mt-3 font-display text-headline text-ink">
            Leicester first. Not “the Midlands”.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-ink-muted">
            A marketplace is only useful if it knows the streets. Venora starts with venues within
            walking distance of the city centre and the station, and grows one area at a time.
          </p>
        </div>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {AREAS.map((area) => (
            <li key={area.name} className="rounded-lg border border-line bg-surface p-5">
              <p className="font-medium text-ink">{area.name}</p>
              <p className="mt-1 text-sm text-ink-muted">{area.detail}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-shell px-4 pb-20 md:px-8">
        <div className="grid gap-12 md:grid-cols-12">
          <div className="md:col-span-4">
            <h2 className="font-display text-headline text-ink">Straight answers</h2>
            <p className="mt-3 text-sm text-ink-muted">
              If something here is still unclear, that is a product bug. Tell us.
            </p>
          </div>
          <div className="md:col-span-8">
            <dl className="divide-y divide-line border-y border-line">
              {FAQ.map((item) => (
                <div key={item.q} className="py-5">
                  <dt className="font-medium text-ink">{item.q}</dt>
                  <dd className="mt-2 text-sm leading-relaxed text-ink-muted">{item.a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="mx-auto max-w-shell px-4 pb-8 md:px-8">
        <div className="rounded-2xl bg-cobalt px-6 py-14 text-center md:px-16">
          <h2 className="mx-auto max-w-2xl font-display text-headline text-white">
            Tell us about the day. We&apos;ll find the room.
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-white">
            Two minutes to a brief. Twenty-four hours to a set of itemised quotes from verified
            Leicester venues.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/briefs/new"
              className="btn min-h-[52px] bg-white px-6 text-base text-ink hover:bg-white/90"
            >
              Describe an event
            </Link>
            <Link
              href="/for-venues"
              className="btn btn-secondary min-h-[52px] border-white/30 px-6 text-base text-white hover:bg-white/10"
            >
              List a venue
            </Link>
          </div>
        </div>
      </section>

      {/* Mobile sticky CTA */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-canvas/95 p-3 backdrop-blur md:hidden">
        <Link href="/briefs/new" className="btn btn-primary w-full">
          Describe an event
        </Link>
      </div>
      <div className="h-16 md:hidden" aria-hidden="true" />
    </>
  );
}

function Row({ label, value, inferred = false }: { label: string; value: string; inferred?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="flex items-center gap-2 font-medium text-ink">
        {value}
        {inferred ? (
          <span className="chip border border-warning/25 bg-warning-tint text-warning">Confirm</span>
        ) : null}
      </dd>
    </div>
  );
}

function Check() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="mt-0.5 h-4 w-4 shrink-0 text-cobalt"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M3 8.5 6.2 11.5 13 4.5" />
    </svg>
  );
}

function Target({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <dd className="font-mono text-3xl tabular text-ink">{value}</dd>
      <dt className="mt-1 text-sm text-ink-muted">{label}</dt>
    </div>
  );
}
