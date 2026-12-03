import type { Metadata } from 'next';
import Link from 'next/link';
import { MeshBackdrop } from '@/components/mesh-backdrop';
import { StatusPill } from '@/components/status-pill';
import { EXPIRY_WARN_DAYS } from '@/core/compliance';
import { formatCents } from '@/core/money';

export const metadata: Metadata = {
  title: 'Venora — Know your vendors before you pay them',
  description:
    'Venora tracks W-9s, certificates of insurance, and invoices, extracts the fields that matter, and keeps every vendor in one of four compliance states. Nothing changes without a human apply.',
};

/**
 * Marketing landing page — Stripe's marketing system applied to Venora:
 * gradient-mesh hero (the signature depth medium), thin 300-weight display
 * type with negative tracking, ONE filled indigo pill per band, cream
 * interlude, deep-navy feature band, tnum for every numeral, and a
 * composited product-UI mockup instead of stock photography.
 */
export default function LandingPage() {
  return (
    <>
      {/* ── Hero: mesh band + one filled CTA ─────────────────────────── */}
      <section className="relative overflow-hidden">
        <MeshBackdrop className="pointer-events-none absolute inset-x-0 top-0 h-[420px] w-full" />
        <div className="relative mx-auto flex max-w-6xl flex-col items-center px-6 pb-20 pt-24 text-center sm:pt-32">
          <p className="t-micro-cap uppercase text-ink-secondary">
            Vendor compliance hub
          </p>
          <h1 className="t-display-xxl mt-4 max-w-3xl text-ink">
            Know your vendors before you pay them.
          </h1>
          <p className="t-body-lg mt-6 max-w-2xl text-ink-secondary">
            Venora collects the paperwork that decides whether a vendor is
            payable — W-9s, certificates of insurance, invoices — extracts the
            fields that matter, and holds every vendor in one of four plain
            states. Extraction proposes; humans dispose.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <Link href="/login" className="btn-primary">
              Get started
            </Link>
            <Link href="#how-it-works" className="btn-secondary">
              See how it works
            </Link>
          </div>
          <p className="t-caption mt-4 text-ink-secondary">
            Demo workspace — any email signs you in. No card, no setup.
          </p>

          {/* Composited product mockup — the brand's argument is "look at
              the actual product". Static composite, real tokens. */}
          <div className="relative mt-16 w-full max-w-4xl">
            <div className="card-lift overflow-hidden rounded-xl">
              <div className="flex items-center gap-1.5 border-b border-hairline bg-canvas-soft px-4 py-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-bad-line" />
                <span className="h-2.5 w-2.5 rounded-full bg-warn-line" />
                <span className="h-2.5 w-2.5 rounded-full bg-good-line" />
                <span className="t-micro-cap ml-3 text-ink-secondary">
                  venora — compliance dashboard
                </span>
              </div>
              <div className="grid gap-4 p-6 sm:grid-cols-3">
                <MockStat label="Good standing" value="3" pill="good" />
                <MockStat label="COI expiring" value="1" pill="warn" sub={`≤ ${EXPIRY_WARN_DAYS} days`} />
                <MockStat label="Action needed" value="1" pill="bad" />
              </div>
              <div className="border-t border-hairline px-6 pb-6">
                <table className="w-full text-left">
                  <thead>
                    <tr className="t-micro-cap uppercase text-ink-secondary">
                      <th className="py-2 font-normal">Vendor</th>
                      <th className="py-2 font-normal">Status</th>
                      <th className="py-2 text-right font-normal">Confirmed invoiced</th>
                    </tr>
                  </thead>
                  <tbody>
                    <MockRow name="Bluewater Logistics LLC" pill="good" money={formatCents(1380250)} />
                    <MockRow name="Meridian Freight Co." pill="warn" money={formatCents(421500)} />
                    <MockRow name="Northline Electrical LLC" pill="bad" money="—" />
                  </tbody>
                </table>
              </div>
            </div>
            {/* Floating review card — the human-in-the-loop moment */}
            <div className="card-lift absolute -bottom-8 -right-4 hidden w-72 rounded-lg p-4 text-left sm:block lg:-right-16">
              <div className="flex items-center gap-2">
                <span className="pill-warn">In review</span>
                <span className="t-caption text-ink-secondary">COI · Meridian</span>
              </div>
              <p className="t-body-md mt-2 text-ink">Renewed COI (2026–27)</p>
              <div className="mt-2 space-y-1">
                <MockField label="Expiration" value="2027-11-21" />
                <MockField label="Insurer" value="Great Lakes Mutual" />
                <MockField label="Confidence" value="100%" />
              </div>
              <div className="mt-3 flex gap-2">
                <span className="btn-primary t-button-sm px-3 py-1.5">Apply</span>
                <span className="btn-secondary t-button-sm px-3 py-1.5">Reject</span>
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
            Four steps. No spreadsheet archaeology.
          </h2>
          <div className="mt-12 grid gap-6 md:grid-cols-4">
            <StepCard
              n="01"
              title="Attach paperwork"
              body="W-9s, COIs, invoices, bank letters. PDFs and text are read automatically; image scans queue for manual entry."
            />
            <StepCard
              n="02"
              title="Fields get extracted"
              body="Deterministic rules parse EINs, policy numbers, expiry dates, and totals. An optional AI layer adds vision for scans — rules remain the floor."
            />
            <StepCard
              n="03"
              title="You review, you apply"
              body="Every extraction lands as a proposal with confidence and notes. Nothing touches a vendor record until a human edits and applies it."
            />
            <StepCard
              n="04"
              title="Status stays true"
              body="Compliance is computed at read time from confirmed records — it can never go stale between writes, and it never lies about what you confirmed."
            />
          </div>
        </div>
      </section>

      {/* ── The four states: cream interlude ─────────────────────────── */}
      <section className="bg-canvas-cream">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <div aria-hidden className="mb-4 h-1 w-10 rounded-pill bg-sherbet" />
          <p className="t-micro-cap uppercase text-ink-secondary">
            The status model
          </p>
          <h2 className="t-display-lg mt-3 max-w-2xl text-ink">
            One status per vendor. Four, total.
          </h2>
          <p className="t-body-lg mt-4 max-w-2xl text-ink-secondary">
            A strict priority ladder — no ambiguous dashboards, no 17-state
            workflows. Every vendor is exactly one of these, and the reasons
            are always written out in plain language.
          </p>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StateCard
              status="incomplete"
              title="Incomplete"
              body="No confirmed W-9 yet. Onboarding isn't finished — Venora says so until it is."
            />
            <StateCard
              status="action_needed"
              title="Action needed"
              body="W-9 confirmed, but the COI is missing, unreadable, or expired. Do not pay this vendor."
            />
            <StateCard
              status="expiring"
              title="COI expiring"
              body={`Insurance runs out within ${EXPIRY_WARN_DAYS} days. Time to request the renewal.`}
            />
            <StateCard
              status="good"
              title="Good standing"
              body="W-9 confirmed and COI valid beyond the warn window. Pay with confidence."
            />
          </div>
        </div>
      </section>

      {/* ── Dark band: the differentiator ────────────────────────────── */}
      <section className="bg-navy">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-24 lg:grid-cols-2">
          <div>
            <p className="t-micro-cap uppercase text-primary-subdued">
              Human-in-the-loop by design
            </p>
            <h2 className="t-display-lg mt-3 text-on-primary">
              Extraction proposes. You dispose.
            </h2>
            <p className="t-body-lg mt-6 text-on-primary">
              Most tools guess and hope. Venora treats every parsed field as a
              proposal with a confidence score and review notes — and only a
              human apply changes a compliance record. Money is integer cents,
              dates are UTC day counts, and every number on screen uses
              tabular figures.
            </p>
            <ul className="mt-8 space-y-3">
              {[
                'Proposals carry confidence + anomaly notes (name mismatches, unreadable dates)',
                'Edit any field before applying — your edit is what gets stored',
                'Reject a proposal and the document is marked, nothing else changes',
                'Manual entry for scans machines cannot read',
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
                Review queue · proposal
              </span>
              <span className="t-micro-cap inline-flex items-center rounded-pill bg-on-primary/15 px-2.5 py-1 uppercase text-on-primary">
              Rules
            </span>
            </div>
            <div className="mt-4 space-y-3">
              <MockDarkField label="Invoice number" value="MF-2026-1180" />
              <MockDarkField label="Invoice date" value="2026-11-24" />
              <MockDarkField label="Total" value={formatCents(421500)} tnum />
              <MockDarkField label="Issuer match" value="Meridian Freight Co. ✓" />
            </div>
            <div className="mt-5 flex items-center gap-2">
              <span className="btn-primary t-button-sm px-3 py-1.5">
                Apply changes
              </span>
              <span className="t-caption text-on-primary/75">
                confidence 100%
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ── Closing CTA ──────────────────────────────────────────────── */}
      <section className="border-t border-hairline bg-canvas">
        <div className="mx-auto flex max-w-6xl flex-col items-center px-6 py-24 text-center">
          <h2 className="t-display-lg max-w-2xl text-ink">
            Start with one vendor tonight.
          </h2>
          <p className="t-body-lg mt-4 max-w-xl text-ink-secondary">
            Sign in, walk the four-step setup, and watch a real compliance
            status emerge from real paperwork.
          </p>
          <Link href="/login" className="btn-primary mt-8">
            Get started
          </Link>
        </div>
      </section>
    </>
  );
}

/* ── Static mockup primitives (product-UI composite, not interactivity) ── */

function MockStat({
  label,
  value,
  pill,
  sub,
}: {
  label: string;
  value: string;
  pill: 'good' | 'warn' | 'bad';
  sub?: string;
}) {
  const pillClass =
    pill === 'good' ? 'pill-good' : pill === 'warn' ? 'pill-warn' : 'pill-bad';
  return (
    <div className="card-soft flex flex-col gap-2 p-4 text-left">
      <span className={`pill ${pillClass} w-fit`}>{label}</span>
      <span className="t-display-md tnum text-ink">{value}</span>
      {sub && <span className="t-caption text-ink-secondary">{sub}</span>}
    </div>
  );
}

function MockRow({
  name,
  pill,
  money,
}: {
  name: string;
  pill: 'good' | 'warn' | 'bad';
  money: string;
}) {
  const pillClass =
    pill === 'good' ? 'pill-good' : pill === 'warn' ? 'pill-warn' : 'pill-bad';
  const label =
    pill === 'good' ? 'Good standing' : pill === 'warn' ? 'COI expiring' : 'Action needed';
  return (
    <tr className="border-t border-hairline">
      <td className="py-2.5 t-body-md text-ink">{name}</td>
      <td className="py-2.5">
        <span className={`pill ${pillClass}`}>{label}</span>
      </td>
      <td className="py-2.5 text-right t-body-tabular text-ink">{money}</td>
    </tr>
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

function MockDarkField({
  label,
  value,
  tnum = false,
}: {
  label: string;
  value: string;
  tnum?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-md bg-on-primary/5 px-3 py-2">
      <span className="t-caption text-on-primary/75">{label}</span>
      <span className={`${tnum ? 't-body-tabular' : 't-body-md'} text-on-primary`}>
        {value}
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

function StateCard({
  status,
  title,
  body,
}: {
  status: 'good' | 'expiring' | 'action_needed' | 'incomplete';
  title: string;
  body: string;
}) {
  return (
    <div className="card flex flex-col gap-3 p-6">
      <StatusPill status={status} />
      <h3 className="t-heading-sm text-ink">{title}</h3>
      <p className="t-caption text-ink-secondary">{body}</p>
    </div>
  );
}