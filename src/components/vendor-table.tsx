import Link from 'next/link';
import type { VendorSummary } from '@/server/service';
import { formatCents } from '@/core/money';
import { StatusPill } from './status-pill';

/** Dashboard vendor table: status, COI expiry, spend, open documents. */
export function VendorTable({ vendors }: { vendors: VendorSummary[] }) {
  if (vendors.length === 0) {
    return (
      <div className="card-pad flex flex-col items-start gap-3">
        <p className="t-heading-md text-ink">No vendors yet</p>
        <p className="t-body-md text-ink-mute">
          Add your first vendor, attach its paperwork, and Venora tracks
          compliance so nothing expires silently.
        </p>
        <Link href="/vendors/new" className="btn-primary">
          Add a vendor
        </Link>
      </div>
    );
  }
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[720px] text-left">
        <thead>
          <tr className="t-micro-cap uppercase text-ink-mute">
            <th className="px-4 py-3 font-normal">Vendor</th>
            <th className="px-4 py-3 font-normal">Status</th>
            <th className="px-4 py-3 font-normal">COI expires</th>
            <th className="px-4 py-3 font-normal">Confirmed invoiced</th>
            <th className="px-4 py-3 font-normal">Documents</th>
          </tr>
        </thead>
        <tbody>
          {vendors.map(({ vendor, report, documentCount, awaitingReview }) => (
            <tr key={vendor.id} className="border-t border-hairline">
              <td className="px-4 py-3">
                <Link
                  href={`/vendors/${vendor.id}`}
                  className="t-body-md text-ink hover:text-primary hover:underline"
                >
                  {vendor.name}
                </Link>
                <p className="t-caption text-ink-mute">{vendor.category}</p>
              </td>
              <td className="px-4 py-3">
                <StatusPill status={report.status} />
              </td>
              <td className="px-4 py-3 t-body-tabular text-ink">
                {report.coiExpiration ?? <span className="text-ink-mute">—</span>}
                {report.daysToExpiry !== null && report.daysToExpiry >= 0 && (
                  <p className="t-caption text-ink-mute">
                    {report.daysToExpiry} days out
                  </p>
                )}
              </td>
              <td className="px-4 py-3 t-body-tabular text-ink">
                {report.confirmedInvoiceTotalCents !== null
                  ? formatCents(report.confirmedInvoiceTotalCents)
                  : '—'}
              </td>
              <td className="px-4 py-3 t-body-tabular text-ink-mute">
                {documentCount}
                {awaitingReview > 0 && (
                  <span className="pill-warn ml-2">{awaitingReview} to review</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}