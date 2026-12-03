import type { Metadata } from 'next';
import Link from 'next/link';
import { MeshBackdrop } from '@/components/mesh-backdrop';
import { formatCents } from '@/core/money';
import { VENUE_KIND_LABELS, type VenueKind } from '@/core/types';

export const metadata: Metadata = {
  title: 'Venora — Find the right room in Manchester',
  description:
    'Venora connects corporate event organisers with hotels, conference centres, restaurants, and creative spaces. Brief your event, receive quotations, book with confidence — a human closes every transaction.',
};

/**
 * Marketing landing page — the Stripe marketing system (contrast-hardened:
 * see PR #5) re-pointed at venue procurement. Mesh hero, 300-weight display
 * type, one filled pill per band, cream interlude, deep-navy thesis band,
 * tnum on every figure, and a composited product mockup instead of stock
 * photography: the product IS the argument.
 */
export default function LandingPage() {
  return (
    <>
      {/* ── Hero: mesh band + one filled CTA ─────────────────────────── */}
      <section className="relative overflow-hidden">
        <MeshBackdrop className="pointer-events-none absolute inset-x-0 top-0 h-[420px] w-full" />
        <div className="relative mx-auto flex max-w-6xl flex-col items-center px-6 pb-20 pt-24 text-center sm:pt-32">
          <p className="t-micro-cap uppercase text-ink-secondary">
            Venue sourcing, intelligent
          </p>
          <h1 className="t-display-xxl mt-4 max-w-3xl text-ink">
            Find the right room in Manchester.
          </h1>
          <p className="t-body-lg mt-6 max-w-2xl text-ink-secondary">
            Venora connects corporate event organisers with hotels, conference
            centres, restaurants, and creative spaces. Brief your event once —
            venues and our concierge team respond with real quotations, and
            you book the one that fits. A human closes every transaction.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <Link href="/venues" className="btn-primary">
              Browse venues
            </Link>
            <Link href="/login" className="btn-secondary">
              Post an event
            </Link>
          </div>
          <p className="t-caption mt-4 text-ink-secondary">
            Demo workspace — any email signs you in. No card, no setup.
          </p>

          {/* Composited product mockup: brief → quotes → one accept. */}
          <div className="relative mt-16 w-full max-w-4xl">
            <div className="card-lift overflow-hidden rounded-xl">
              <div className="flex items-center gap-1.5 border-b border-hairline bg-canvas-soft px-4 py-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-bad-line" />
                <span className="h-2.5 w-2.5 rounded-full bg-warn-line" />
                <span className="h-2.5 w-2.5 rounded-full bg-good-line" />
                <span className="t-micro-cap ml-3 text-ink-secondary">
                  venora — Q1 leadership offsite · 45 delegates
                </span>
              </div>
              <div className="space-y-3 p-6 text-left">
                <MockQuote
                  venue="Kingsloft @ Ancoats"
                  meta="Coworking · Ancoats · 200 cap"
                  price={formatCents(410000)}
                  state="Accepted"
                  tone="good"
                />
                <MockQuote
                  venue="Northgate Conference Centre"
                  meta="Conference centre · Castlefield · 400 cap"
                  price={formatCents(520000)}
                  state="Declined"
                  tone="bad"
                />
                <MockQuote
                  venue="The Ashenrow Hotel"
                  meta="Hotel · Deansgate · 350 cap"
                  price={formatCents(380000)}
                  state="Quoted"
                  tone="warn"
                />
              </div>
            </div>
            {/* Floating quotation card — the decision moment */}
            <div className="card-lift absolute -bottom-8 -right-4 hidden w-72 rounded-lg p-4 text-left sm:block lg:-right-16">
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
      </section>

      {/* ── How it works: canvas-soft feature band ───────────────────── */}
      <section id="how-it-works" className="border-y border-hairline bg-canvas-soft">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <p className="t-micro-cap uppercase text-ink-secondary">How it works</p>
          <h2 className="t-display-lg mt-3 max-w-2xl text-ink">
            Four steps. No inbox archaeology.
          </h2>
          <div className="mt-12 grid gap-6 md:grid-cols-4">
            <StepCard
              n="01"
              title="Brief your event"
              body="Dates, headcount, budget, requirements — hybrid AV, catering, accessibility. One brief, posted once."
            />
            <StepCard
              n="02"
              title="Venues respond"
              body="Hotels, conference centres, restaurants, and creative spaces quote real prices. Our concierge team chases the gaps while you wait."
            />
            <StepCard
              n="03"
              title="Compare side by side"
              body="Every quotation lands in one place: price, inclusions, validity. Expired offers read as expired — nothing goes stale silently."
            />
            <StepCard
              n="04"
              title="Accept one — booked"
              body="Accepting confirms the booking, closes the event, and politely declines the rest. The venue takes care of you from there."
            />
          </div>
        </div>
      </section>

      {/* ── Two sides, one platform (persona routing) ────────────────── */}
      <section className="bg-canvas">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <p className="t-micro-cap uppercase text-ink-secondary">
            Two sides, one platform
          </p>
          <h2 className="t-display-lg mt-3 max-w-2xl text-ink">
            The brief is the product. Both sides work from it.
          </h2>
          <p className="t-body-lg mt-4 max-w-2xl text-ink-secondary">
            One transaction record — brief, enquiry, quote, booking — that both
            sides trust. Organisers get selection and real prices; venues get
            demand without the hunt. Same mechanism, both promises true.
          </p>

          <div className="mt-12 grid gap-6 lg:grid-cols-2">
            <AudienceCard
              id="organisers"
              eyebrow="For event organisers"
              headline="Brief once. Compare real quotes. Book in a day."
              points={[
                'Curated Manchester spaces, filtered by headcount, budget and requirements — no cold emails, no inbox archaeology.',
                'Every quotation carries price, inclusions and a validity window. Expired reads expired.',
                'Accept one quote and the booking confirms while the rest close politely. One decision, one record.',
              ]}
              primary={{ label: 'Open the organiser side', href: '/login' }}
              secondary={{ label: 'Browse the marketplace', href: '/venues' }}
            />
            <AudienceCard
              id="venues"
              eyebrow="For venue operators"
              headline="Your enquiry inbox is the console."
              points={[
                'Every brief arrives with headcount, dates and budget attached — quote against real requirements, not guesses.',
                'Price, inclusions and a validity window in one form. Validity is computed for you; stale quotes can never be accepted.',
                'Confirmed bookings and GMV in a single view. The concierge team chases slow movers while you quote.',
              ]}
              primary={{ label: 'Open the venue side', href: '/login' }}
              secondary={{ label: 'See how quoting works', href: '/#how-it-works' }}
            />
          </div>
        </div>
      </section>

      {/* ── Curated supply: cream interlude ──────────────────────────── */}
      <section className="bg-canvas-cream">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <div aria-hidden className="mb-4 h-1 w-10 rounded-pill bg-sherbet" />
          <p className="t-micro-cap uppercase text-ink-secondary">
            The supply
          </p>
          <h2 className="t-display-lg mt-3 max-w-2xl text-ink">
            Six kinds of room. One standard.
          </h2>
          <p className="t-body-lg mt-4 max-w-2xl text-ink-secondary">
            Venora is not an open directory. Every venue is curated by our
            team — capacities verified, rates honest, facilities described in
            plain language. If it&rsquo;s listed, it&rsquo;s bookable.
          </p>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(Object.keys(VENUE_KIND_LABELS) as VenueKind[]).map((kind) => (
              <div key={kind} className="card flex flex-col gap-2 p-6">
                <span className="pill-indigo w-fit">
                  {VENUE_KIND_LABELS[kind]}
                </span>
                <p className="t-caption text-ink-secondary">
                  {KIND_BLURBS[kind]}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Dark band: the thesis ────────────────────────────────────── */}
      <section className="bg-navy">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-24 lg:grid-cols-2">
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
        </div>
      </section>

      {/* ── Closing CTA ──────────────────────────────────────────────── */}
      <section className="border-t border-hairline bg-canvas">
        <div className="mx-auto flex max-w-6xl flex-col items-center px-6 py-24 text-center">
          <h2 className="t-display-lg max-w-2xl text-ink">
            Start with one event.
          </h2>
          <p className="t-body-lg mt-4 max-w-xl text-ink-secondary">
            Sign in, brief your event, and watch real quotations arrive from
            real Manchester spaces.
          </p>
          <Link href="/login" className="btn-primary mt-8">
            Post an event
          </Link>
        </div>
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

/* ── Static mockup primitives (product-UI composite, not interactivity) ── */

function MockQuote({
  venue,
  meta,
  price,
  state,
  tone,
}: {
  venue: string;
  meta: string;
  price: string;
  state: string;
  tone: 'good' | 'warn' | 'bad';
}) {
  const pillClass =
    tone === 'good' ? 'pill-good' : tone === 'warn' ? 'pill-warn' : 'pill-bad';
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-hairline px-4 py-3">
      <div className="min-w-0">
        <p className="t-body-md truncate text-ink">{venue}</p>
        <p className="t-micro-cap truncate text-ink-secondary">{meta}</p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span className="t-body-tabular text-ink">{price}</span>
        <span className={`pill ${pillClass}`}>{state}</span>
      </div>
    </div>
  );
}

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

function StepCard({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <div className="card p-6">
      <span className="t-display-md tnum text-primary-deep">{n}</span>
      <h3 className="t-heading-md mt-3 text-ink">{title}</h3>
      <p className="t-body-md mt-2 text-ink-secondary">{body}</p>
    </div>
  );
}

/**
 * Persona card for the dual-side landing section: one named role, one value
 * line, three concrete promises, one primary path. The `id` is the nav
 * anchor (/​#organisers, /​#venues) so logged-out visitors can route
 * themselves to the side that is theirs.
 */
function AudienceCard({
  id,
  eyebrow,
  headline,
  points,
  primary,
  secondary,
}: {
  id: string;
  eyebrow: string;
  headline: string;
  points: string[];
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
}) {
  return (
    <article
      id={id}
      className="card flex scroll-mt-24 flex-col gap-5 p-8 sm:p-10"
    >
      <div>
        <p className="t-micro-cap uppercase text-ink-secondary">{eyebrow}</p>
        <h3 className="t-display-md mt-2 text-ink">{headline}</h3>
      </div>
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
      <div className="mt-auto flex flex-wrap gap-3 pt-2">
        <Link href={primary.href} className="btn-primary">
          {primary.label}
        </Link>
        <Link href={secondary.href} className="btn-secondary">
          {secondary.label}
        </Link>
      </div>
    </article>
  );
}