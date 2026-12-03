import type { Metadata } from 'next';
import Link from 'next/link';
import { MeshBackdrop } from '@/components/mesh-backdrop';
import { Reveal } from '@/components/reveal';
import { formatCents } from '@/core/money';
import { venueImageFor } from '@/core/venue-images';
import { VENUE_KIND_LABELS, type VenueKind } from '@/core/types';

export const metadata: Metadata = {
  title: 'Venora — Find the right room in Manchester',
  description:
    'Venora connects corporate event organisers with hotels, conference centres, restaurants, and creative spaces. Brief your event, receive quotations, book with confidence — a human closes every transaction.',
};

/**
 * Marketing landing page — the Stripe marketing system (contrast-hardened:
 * see PR #5) re-pointed at venue procurement, with editorial photography
 * (PLAN §13). The two sides — people hosting events vs people renting out
 * spaces — are the first thing a visitor meets after the hero: image-topped
 * persona cards with anchors #organisers / #venues that the top nav routes
 * to. Everything downstream (two-track how-it-works, photographed supply,
 * FAQ) keeps one primary path per audience.
 */
export default function LandingPage() {
  return (
    <>
      {/* ── Hero: mesh band, one filled CTA, editorial photo ─────────── */}
      <section className="relative overflow-hidden">
        <MeshBackdrop className="pointer-events-none absolute inset-x-0 top-0 h-[420px] w-full" />
        <div className="relative mx-auto flex max-w-6xl flex-col items-center px-6 pb-24 pt-24 text-center sm:pt-32">
          {/* Staggered entrance: eyebrow → headline → copy → actions → photo.
              `motion-safe` keeps reduced-motion visitors on an instant page. */}
          <p className="t-micro-cap uppercase text-ink-secondary motion-safe:animate-fade-up">
            Venue sourcing, intelligent
          </p>
          <h1
            className="t-display-xxl mt-4 max-w-3xl text-ink motion-safe:animate-fade-up"
            style={{ animationDelay: '90ms' }}
          >
            Find the right room in Manchester.
          </h1>
          <p
            className="t-body-lg mt-6 max-w-2xl text-ink-secondary motion-safe:animate-fade-up"
            style={{ animationDelay: '180ms' }}
          >
            Venora connects corporate event organisers with hotels, conference
            centres, restaurants, and creative spaces. Brief your event once —
            venues and our concierge team respond with real quotations, and
            you book the one that fits. A human closes every transaction.
          </p>
          <div
            className="mt-10 flex flex-wrap items-center justify-center gap-3 motion-safe:animate-fade-up"
            style={{ animationDelay: '270ms' }}
          >
            <Link href="/venues" className="btn-primary">
              Browse venues
            </Link>
            <Link href="/login" className="btn-secondary">
              Post an event
            </Link>
          </div>
          <p
            className="t-caption mt-4 text-ink-secondary motion-safe:animate-fade-up"
            style={{ animationDelay: '340ms' }}
          >
            Demo workspace — any email signs you in. No card, no setup.
          </p>

          {/* Hero photograph with the decision moment floating over it. */}
          <div
            className="relative mt-16 w-full max-w-5xl motion-safe:animate-fade-up"
            style={{ animationDelay: '420ms' }}
          >
            <div className="card-lift overflow-hidden rounded-xl">
              <img
                src="/landing/hero.jpg"
                alt="A corporate reception in a restored Manchester warehouse event space at dusk"
                className="aspect-[16/9] w-full object-cover motion-safe:animate-ken-burns"
              />
            </div>
            <div
              className="absolute -bottom-8 -right-4 hidden sm:block lg:-right-16 motion-safe:animate-fade-up"
              style={{ animationDelay: '700ms' }}
            >
              <div className="card-lift w-72 rounded-lg p-4 text-left motion-safe:animate-float">
                <div className="flex items-center gap-2">
                  <span className="pill-warn">Quotation</span>
                  <span className="t-caption text-ink-secondary">Kingsloft</span>
                </div>
                <p className="t-display-md tnum mt-2 text-ink">
                  {formatCents(410000)}
                </p>
                <div className="mt-2 space-y-1">
                  <MockField label="Window" value="Feb 10–11, 2027" />
                  <MockField label="Inclusions" value="Rooms, AV, dinner hire" />
                  <MockField label="Valid until" value="Jan 31, 2027" />
                </div>
                <div className="mt-3 flex gap-2">
                  <span className="btn-primary t-button-sm px-3 py-1.5">Accept</span>
                  <span className="btn-secondary t-button-sm px-3 py-1.5">Decline</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Two sides, one platform — persona routing, photographed ──── */}
      <section className="border-t border-hairline bg-canvas">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <Reveal>
            <p className="t-micro-cap uppercase text-ink-secondary">
              Two sides, one platform
            </p>
            <h2 className="t-display-lg mt-3 max-w-2xl text-ink">
              Hosting an event? Or renting out your space? Start on your side.
            </h2>
            <p className="t-body-lg mt-4 max-w-2xl text-ink-secondary">
              One transaction record — brief, enquiry, quote, booking — that both
              sides trust. Organisers get selection and real prices; venues get
              demand without the hunt. Same mechanism, both promises true.
            </p>
          </Reveal>

          <div className="mt-12 grid gap-6 lg:grid-cols-2">
            <Reveal>
              <SideCard
              id="organisers"
              image="/landing/organiser.jpg"
              imageAlt="Three colleagues planning a company event around a table with a printed floor plan"
              badge="For event organisers"
              headline="You’re hosting. Brief once — the rooms come to you."
              points={[
                'Curated Manchester spaces, filtered by headcount, budget and requirements — no cold emails, no inbox archaeology.',
                'Every quotation carries price, inclusions and a validity window. Expired reads expired.',
                'Accept one quote and the booking confirms while the rest close politely. One decision, one record.',
              ]}
              example={{
                label: 'In practice',
                body: `A Q1 leadership offsite — 45 delegates — drew three quotations and booked at ${formatCents(410000)}.`,
              }}
              primary={{ label: 'Open the organiser side', href: '/login' }}
              secondary={{ label: 'Browse the marketplace', href: '/venues' }}
              />
            </Reveal>
            <Reveal delay={120}>
              <SideCard
                id="venues"
              image="/landing/venue.jpg"
              imageAlt="A hospitality professional setting a ballroom table before a conference"
              badge="For venue operators"
              headline="You rent out the space. Every brief arrives ready to quote."
              points={[
                'Every brief arrives with headcount, dates and budget attached — quote against real requirements, not guesses.',
                'Price, inclusions and a validity window in one form. Validity is computed for you; stale quotes can never be accepted.',
                'Confirmed bookings and GMV in a single view. The concierge team chases slow movers while you quote.',
              ]}
              example={{
                label: 'In practice',
                body: 'One February brief → a quote that afternoon → rooms, AV and dinner hire confirmed from one console.',
              }}
              primary={{ label: 'Open the venue side', href: '/login' }}
              secondary={{ label: 'See how quoting works', href: '/#how-it-works' }}
              />
            </Reveal>
          </div>
        </div>
      </section>

      {/* ── How it works: one brief, two journeys, one concierge ─────── */}
      <section
        id="how-it-works"
        className="scroll-mt-24 border-y border-hairline bg-canvas-soft"
      >
        <div className="mx-auto max-w-6xl px-6 py-24">
          <Reveal>
            <p className="t-micro-cap uppercase text-ink-secondary">How it works</p>
            <h2 className="t-display-lg mt-3 max-w-2xl text-ink">
              One brief. Two journeys. A human closes every deal.
            </h2>
            <p className="t-body-lg mt-4 max-w-2xl text-ink-secondary">
              The same transaction seen from each side — so you always know who
              is doing what, and where you are in it.
            </p>
          </Reveal>

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            <Reveal>
              <TrackCard
                badge="For organisers"
              steps={[
                {
                  n: '01',
                  title: 'Brief your event',
                  body: 'Dates, headcount, budget, requirements — hybrid AV, catering, accessibility. One form, posted once.',
                },
                {
                  n: '02',
                  title: 'Compare real quotes',
                  body: 'Every quotation lands in one ladder: price, inclusions, validity. Expired offers read as expired.',
                },
                {
                  n: '03',
                  title: 'Accept one — booked',
                  body: 'Accepting confirms the booking, closes the event, and politely declines the rest.',
                },
              ]}
              />
            </Reveal>
            <Reveal delay={120}>
              <TrackCard
                badge="For venue operators"
              steps={[
                {
                  n: '01',
                  title: 'Briefs land in your console',
                  body: 'Headcount, dates and budget attached — no discovery calls to reconstruct the ask.',
                },
                {
                  n: '02',
                  title: 'Quote with confidence',
                  body: 'Price, inclusions and a computed validity window in one form. Stale quotes can never be accepted.',
                },
                {
                  n: '03',
                  title: 'Confirm and host',
                  body: 'Bookings and GMV in one view. The concierge chases slow movers while you keep quoting.',
                },
              ]}
              />
            </Reveal>
          </div>

          {/* The concierge — the shared mechanism, photographed. */}
          <Reveal>
            <div className="card mt-6 flex flex-col gap-8 overflow-hidden p-8 sm:flex-row sm:items-center sm:p-10">
            <div className="w-full shrink-0 overflow-hidden rounded-lg sm:w-56">
              <img
                src="/landing/concierge.jpg"
                alt="A Venora concierge reviewing event quotations at a desk"
                loading="lazy"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
            <div>
              <p className="t-micro-cap uppercase text-ink-secondary">
                The concierge
              </p>
              <h3 className="t-display-md mt-2 text-ink">
                Behind every brief, a person.
              </h3>
              <p className="t-body-md mt-3 max-w-xl text-ink-secondary">
                Our team verifies every venue, chases slow quotes, and closes
                every transaction by hand — until the software has earned the
                automation. That&rsquo;s why a quotation on Venora is a promise,
                not a placeholder.
              </p>
              <Link
                href="#supply"
                className="t-body-md mt-4 inline-flex items-center gap-1.5 text-primary transition-colors hover:text-primary-deep"
              >
                See how venues are chosen <span aria-hidden>→</span>
              </Link>
            </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Curated supply: cream interlude, photographed kinds ──────── */}
      <section id="supply" className="scroll-mt-24 bg-canvas-cream">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <div aria-hidden className="mb-4 h-1 w-10 rounded-pill bg-sherbet" />
          <Reveal>
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <p className="t-micro-cap uppercase text-ink-secondary">
                  The supply
                </p>
                <h2 className="t-display-lg mt-3 text-ink">
                  Six kinds of room. One standard.
                </h2>
                <p className="t-body-lg mt-4 text-ink-secondary">
                  Venora is not an open directory. Every venue is curated by our
                  team — capacities verified, rates honest, facilities described
                  in plain language. If it&rsquo;s listed, it&rsquo;s bookable.
                </p>
              </div>
              <Link href="/venues" className="btn-secondary shrink-0">
                Browse the marketplace
              </Link>
            </div>
          </Reveal>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(Object.keys(VENUE_KIND_LABELS) as VenueKind[]).map((kind, i) => (
              <Reveal key={kind} delay={(i % 3) * 90}>
                <div className="card card-lift group flex h-full flex-col overflow-hidden">
                <div className="aspect-[3/2] w-full overflow-hidden bg-canvas-soft">
                  <img
                    src={venueImageFor(kind)}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="flex flex-1 flex-col gap-2 p-6">
                  <span className="pill-indigo w-fit">
                    {VENUE_KIND_LABELS[kind]}
                  </span>
                  <p className="t-caption text-ink-secondary">
                    {KIND_BLURBS[kind]}
                  </p>
                </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Dark band: the thesis ────────────────────────────────────── */}
      <section className="bg-navy">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-24 lg:grid-cols-2">
          <Reveal>
            <div>
              <p className="t-micro-cap uppercase text-primary-subdued">
              Not a directory
            </p>
            <h2 className="t-display-lg mt-3 text-on-primary">
              Marketplace, operating software, and intelligence — one platform.
            </h2>
            <p className="t-body-lg mt-6 text-on-primary">
              Organisers get sourcing without the spreadsheet archaeology.
              Venues get enquiries, quotations, and bookings in one console.
              And every transaction sharpens the platform&rsquo;s understanding
              of Manchester&rsquo;s supply and corporate demand.
            </p>
            <ul className="mt-8 space-y-3">
              {[
                'Concierge-first: a human closes every booking until the software has earned the automation',
                'Quotation validity is computed at read time — expired offers can never be accepted',
                'Money is integer pence, dates are UTC day counts, every figure uses tabular numerals',
                'Accepting one quote closes the whole ladder — no orphaned enquiries, no double-bookings',
              ].map((line) => (
                <li key={line} className="flex items-start gap-3">
                  <span
                    aria-hidden
                    className="mt-1.5 inline-block h-2 w-2 shrink-0 rotate-45 rounded-[2px] bg-primary-soft"
                  />
                  <span className="t-body-md text-on-primary">{line}</span>
                </li>
              ))}
            </ul>
            </div>
          </Reveal>
          <Reveal delay={120}>
            <div className="card-lift rounded-xl bg-navy p-6 ring-1 ring-on-primary/10">
            <div className="flex items-center justify-between">
              <span className="t-micro-cap uppercase text-on-primary/75">
                Transaction ladder
              </span>
              <span className="t-micro-cap inline-flex items-center rounded-pill bg-on-primary/15 px-2.5 py-1 uppercase text-on-primary">
                Live
              </span>
            </div>
            <div className="mt-4 space-y-3">
              <MockDarkRow step="Brief" detail="Q1 offsite · 45 delegates · Feb 10–11" />
              <MockDarkRow step="Enquiries" detail="3 venues · 2 responded" />
              <MockDarkRow step="Quotations" detail={`${formatCents(380000)} – ${formatCents(520000)}`} />
              <MockDarkRow step="Booked" detail={`Kingsloft · ${formatCents(410000)}`} money />
            </div>
            <div className="mt-5 flex items-center gap-2">
              <span className="btn-primary t-button-sm px-3 py-1.5">
                Accept quotation
              </span>
              <span className="t-caption text-on-primary/75">
                closes the ladder
              </span>
            </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── FAQ: answers before commitment ───────────────────────────── */}
      <section className="border-t border-hairline bg-canvas">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 py-24 lg:grid-cols-[1fr_1.5fr]">
          <Reveal>
            <div>
              <p className="t-micro-cap uppercase text-ink-secondary">
                Questions
              </p>
              <h2 className="t-display-lg mt-3 text-ink">
                Clear before you commit.
              </h2>
              <p className="t-body-md mt-4 text-ink-secondary">
                The five things people ask before their first brief or first
                quote. Anything else, the concierge answers within a day.
              </p>
            </div>
          </Reveal>
          <Reveal delay={120}>
            <dl className="divide-y divide-hairline">
              {FAQS.map((faq) => (
                <div key={faq.q} className="py-5 first:pt-0 last:pb-0">
                  <dt className="t-heading-sm text-ink">{faq.q}</dt>
                  <dd className="t-body-md mt-2 text-ink-secondary">{faq.a}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>
      </section>

      {/* ── Closing CTA: one path per side ───────────────────────────── */}
      <section className="border-t border-hairline bg-canvas-soft">
        <Reveal className="mx-auto flex max-w-6xl flex-col items-center px-6 py-24 text-center">
          <h2 className="t-display-lg max-w-2xl text-ink">
            Start with one event.
          </h2>
          <p className="t-body-lg mt-4 max-w-xl text-ink-secondary">
            Brief your event and watch real quotations arrive — or list your
            space and let the briefs come to you.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href="/login" className="btn-primary">
              Post an event
            </Link>
            <Link href="/login" className="btn-secondary">
              I rent out a space
            </Link>
          </div>
          <p className="t-caption mt-4 text-ink-secondary">
            Demo workspace — any email signs you in. No card, no setup.
          </p>
        </Reveal>
      </section>
    </>
  );
}

const KIND_BLURBS: Record<VenueKind, string> = {
  hotel: 'Ballrooms and breakout suites for conferences that need bedrooms too.',
  conference_centre: 'Purpose-built halls, full AV crews, and honest day rates.',
  restaurant: 'Private dining for board dinners, launches, and working lunches.',
  coworking: 'Flat-floor studios and hybrid-ready rooms in the city’s best buildings.',
  gallery: 'White cubes and licensed squares for evenings that need to impress.',
  warehouse: 'Rawbrick halls with rigging points for launches and showcases.',
};

const FAQS: { q: string; a: string }[] = [
  {
    q: 'Do I need an account to browse?',
    a: 'No — the marketplace is open to everyone. You only sign in when you’re ready to post a brief or quote against one.',
  },
  {
    q: 'Are the quotations real?',
    a: 'Every quotation carries a venue’s real price, inclusions, and a validity window. The demo workspace runs on sample data so you can explore the whole flow end to end.',
  },
  {
    q: 'How does a booking close?',
    a: 'Accept one quotation and the booking confirms, the event closes, and the remaining offers decline themselves. No ghosting, no double-bookings.',
  },
  {
    q: 'What happens to stale quotes?',
    a: 'Validity is computed at read time. An expired offer can never be accepted — it reads as expired everywhere, on both sides.',
  },
  {
    q: 'How are venues chosen?',
    a: 'Nothing is auto-listed. Our team verifies capacity, rates, and facilities in plain language before a venue goes live on the marketplace.',
  },
];

/* ── Static mockup primitives (product-UI composite, not interactivity) ── */

function MockField({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="t-caption text-ink-secondary">{label}</span>
      <span className="t-body-tabular text-ink">{value}</span>
    </div>
  );
}

function MockDarkRow({
  step,
  detail,
  money = false,
}: {
  step: string;
  detail: string;
  money?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-md bg-on-primary/5 px-3 py-2">
      <span className="t-caption text-on-primary/75">{step}</span>
      <span className={`${money ? 't-body-tabular' : 't-body-md'} text-on-primary`}>
        {detail}
      </span>
    </div>
  );
}

/**
 * Persona card for the dual-side section: photograph on top, one named role,
 * a headline written in that audience's own voice, three concrete promises,
 * one worked example, and one primary path. The `id` is the nav anchor
 * (/#organisers, /#venues) so logged-out visitors can route themselves to
 * the side that is theirs.
 */
function SideCard({
  id,
  image,
  imageAlt,
  badge,
  headline,
  points,
  example,
  primary,
  secondary,
}: {
  id: string;
  image: string;
  imageAlt: string;
  badge: string;
  headline: string;
  points: string[];
  example: { label: string; body: string };
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
}) {
  return (
    <article
      id={id}
      className="card card-lift group flex scroll-mt-24 flex-col overflow-hidden"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-canvas-soft">
        <img
          src={image}
          alt={imageAlt}
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
        />
        <span className="t-micro-cap absolute left-4 top-4 rounded-pill bg-canvas/95 px-3 py-1.5 uppercase text-ink backdrop-blur-sm">
          {badge}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-5 p-8">
        <h3 className="t-display-md text-ink">{headline}</h3>
        <ul className="flex flex-col gap-3">
          {points.map((point) => (
            <li key={point} className="flex gap-3">
              <span
                aria-hidden
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-pill bg-primary"
              />
              <span className="t-body-md text-ink-secondary">{point}</span>
            </li>
          ))}
        </ul>
        <div className="rounded-lg bg-canvas-soft p-4">
          <p className="t-micro-cap uppercase text-ink-secondary">
            {example.label}
          </p>
          <p className="t-body-md tnum mt-1 text-ink">{example.body}</p>
        </div>
        <div className="mt-auto flex flex-wrap gap-3 pt-2">
          <Link href={primary.href} className="btn-primary">
            {primary.label}
          </Link>
          <Link href={secondary.href} className="btn-secondary">
            {secondary.label}
          </Link>
        </div>
      </div>
    </article>
  );
}

/** One audience's three-step journey through the same transaction. */
function TrackCard({
  badge,
  steps,
}: {
  badge: string;
  steps: { n: string; title: string; body: string }[];
}) {
  return (
    <div className="card p-8">
      <span className="pill-indigo">{badge}</span>
      <ol className="mt-6 space-y-6">
        {steps.map((step) => (
          <li key={step.n} className="flex gap-5">
            <span className="t-display-md tnum shrink-0 text-primary-deep">
              {step.n}
            </span>
            <div>
              <h3 className="t-heading-md text-ink">{step.title}</h3>
              <p className="t-body-md mt-1.5 text-ink-secondary">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}