import type { Metadata } from 'next';
import Link from 'next/link';
import { formatCents } from '@/core/money';
import { EXPIRY_WARN_DAYS } from '@/core/compliance';
import { getApp } from '@/server/context';
import { QueryBanner } from '@/components/query-banner';
import { VendorTable } from '@/components/vendor-table';
import { StatusPill } from '@/components/status-pill';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Dashboard',
};

const TILES: {
  key: 'good' | 'expiring' | 'action_needed' | 'incomplete';
  caption: string;
}[] = [
  { key: 'good', caption: `W-9 confirmed · COI valid beyond ${EXPIRY_WARN_DAYS} days` },
  { key: 'expiring', caption: `COI expires within ${EXPIRY_WARN_DAYS} days` },
  { key: 'action_needed', caption: 'COI missing, unreadable, or expired' },
  { key: 'incomplete', caption: 'W-9 not yet confirmed' },
];

type Search = { [key: string]: string | string[] | undefined };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const { service } = await getApp();
  const dash = await service.dashboard();
  const query = await searchParams;

  const invoicesConfirmed = dash.vendors.reduce(
    (sum, v) => sum + (v.report.confirmedInvoiceTotalCents ?? 0),
    0,
  );

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="t-micro-cap uppercase text-ink-mute">Compliance dashboard</p>
          <h1 className="t-display-md text-ink">Vendors</h1>
          <p className="t-body-md mt-1 text-ink-mute">
            {dash.totals.vendors} vendors · {dash.totals.documents} documents ·{' '}
            {dash.totals.confirmedRecords} confirmed records
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/review" className="btn-secondary">
            Review queue
            {dash.reviewCount > 0 && (
              <span className="pill-warn">{dash.reviewCount}</span>
            )}
          </Link>
          <Link href="/vendors/new" className="btn-primary">
            Add vendor
          </Link>
        </div>
      </header>

      <QueryBanner params={query} />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {TILES.map(({ key, caption }) => (
          <div key={key} className="card flex flex-col gap-2 p-5">
            <span className="t-heading-lg tnum text-ink">
              {dash.counts[key]}
            </span>
            <StatusPill status={key} />
            <span className="t-caption text-ink-mute">{caption}</span>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="t-heading-sm text-ink">Vendor registry</h2>
        <VendorTable vendors={dash.vendors} />
      </section>

      <section className="card flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <p className="t-caption uppercase text-ink-mute">Confirmed invoiced spend</p>
          <p className="t-display-md tnum text-ink">
            {invoicesConfirmed > 0 ? formatCents(invoicesConfirmed) : '—'}
          </p>
        </div>
        <p className="t-caption max-w-md text-ink-mute">
          Only human-confirmed invoice records count. Uploaded documents stay
          inert until you apply them in the review queue.
        </p>
      </section>
    </main>
  );
}

