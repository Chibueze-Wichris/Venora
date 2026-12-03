import Link from 'next/link';
import { notFound } from 'next/navigation';
import { formatDateLong } from '@/core/dates';
import { formatCents } from '@/core/money';
import { DOCUMENT_TYPE_LABELS } from '@/core/types';
import { getApp } from '@/server/context';
import { DocumentList } from '@/components/document-list';
import { QueryBanner } from '@/components/query-banner';
import { StatusPill } from '@/components/status-pill';
import { UploadForm } from '@/components/upload-form';

export const dynamic = 'force-dynamic';

type Search = { [key: string]: string | string[] | undefined };

const RECORD_LABEL: Record<string, string> = {
  w9: 'W-9 confirmed',
  coi: 'Certificate of insurance',
  invoice: 'Invoice',
  bank: 'Bank verification',
};

export default async function VendorPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Search>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const { service } = await getApp();
  const detail = await service.vendorDetail(id);
  if (!detail) notFound();

  const { vendor, report, documents, records } = detail;
  const sortedRecords = [...records].sort((a, b) =>
    b.confirmedAt.localeCompare(a.confirmedAt),
  );

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <p className="t-micro-cap uppercase text-ink-mute">
            {vendor.category}
            {vendor.contactEmail ? ` · ${vendor.contactEmail}` : ''}
          </p>
          <h1 className="t-display-md text-ink">{vendor.name}</h1>
          <div className="flex items-center gap-2">
            <StatusPill status={report.status} />
            {report.reasons.map((reason, i) => (
              <span key={i} className="sr-only">
                {reason}
              </span>
            ))}
          </div>
          <ul className="t-caption max-w-xl text-ink-mute">
            {report.reasons.map((reason, i) => (
              <li key={i}>· {reason}</li>
            ))}
          </ul>
        </div>
        <Link href="/dashboard" className="btn-ghost">
          ← Dashboard
        </Link>
      </header>

      <QueryBanner params={query} />

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="card flex flex-col gap-1 p-5">
          <span className="t-caption uppercase text-ink-mute">COI expires</span>
          <span className="t-heading-md tnum text-ink">
            {report.coiExpiration
              ? (formatDateLong(report.coiExpiration) ?? report.coiExpiration)
              : '—'}
          </span>
          {report.daysToExpiry !== null && (
            <span className="t-caption text-ink-mute">
              {report.daysToExpiry >= 0
                ? `${report.daysToExpiry} days out`
                : `${Math.abs(report.daysToExpiry)} days overdue`}
            </span>
          )}
        </div>
        <div className="card flex flex-col gap-1 p-5">
          <span className="t-caption uppercase text-ink-mute">Confirmed invoices</span>
          <span className="t-heading-md tnum text-ink">
            {report.invoiceCount}
          </span>
          <span className="t-caption text-ink-mute">
            {report.confirmedInvoiceTotalCents !== null
              ? `${formatCents(report.confirmedInvoiceTotalCents)} total`
              : 'No totals confirmed yet'}
          </span>
        </div>
        <div className="card flex flex-col gap-1 p-5">
          <span className="t-caption uppercase text-ink-mute">Documents</span>
          <span className="t-heading-md tnum text-ink">{documents.length}</span>
          <span className="t-caption text-ink-mute">
            {report.hasW9 ? 'W-9 on file' : 'W-9 outstanding'}
          </span>
        </div>
      </section>

      {vendor.notes && (
        <section className="card-soft p-5">
          <p className="t-caption uppercase text-ink-mute">Notes</p>
          <p className="t-body-md text-ink">{vendor.notes}</p>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="t-heading-sm text-ink">Attach a document</h2>
        <UploadForm vendorId={vendor.id} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="t-heading-sm text-ink">Documents</h2>
        <DocumentList documents={documents} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="t-heading-sm text-ink">Confirmed records</h2>
        {sortedRecords.length === 0 ? (
          <p className="t-body-md text-ink-mute">
            Nothing confirmed yet. Records appear here after you apply a review.
          </p>
        ) : (
          <ul className="card divide-y divide-hairline">
            {sortedRecords.map((record) => (
              <li key={record.id} className="flex flex-wrap items-center gap-2 px-4 py-3">
                <span className="pill-indigo">{RECORD_LABEL[record.kind] ?? record.kind}</span>
                <span className="t-body-md text-ink">
                  {recordLabel(record.kind, record.value)}
                </span>
                <span className="t-caption ml-auto text-ink-mute">
                  {record.confirmedAt.slice(0, 10)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function recordLabel(kind: string, value: Record<string, unknown>): string {
  const v = value as Record<string, unknown>;
  if (kind === 'w9') {
    return `${String(v.businessName ?? '—')} · EIN ${String(v.ein ?? '—')}`;
  }
  if (kind === 'coi') {
    const parts = [String(v.insurer ?? '—')];
    if (v.policyNumber) parts.push(`policy ${String(v.policyNumber)}`);
    if (v.expirationDate) parts.push(`expires ${String(v.expirationDate)}`);
    return parts.join(' · ');
  }
  if (kind === 'invoice') {
    const parts = [String(v.invoiceNumber ?? 'invoice')];
    if (v.totalCents !== undefined) parts.push(formatCents(v.totalCents as number));
    if (v.invoiceDate) parts.push(String(v.invoiceDate));
    return parts.join(' · ');
  }
  return DOCUMENT_TYPE_LABELS.bank_letter ?? JSON.stringify(v);
}