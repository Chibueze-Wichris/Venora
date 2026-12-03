import type { VendorDocument } from '@/core/types';
import { DocStatusPill, DocTypeBadge } from './status-pill';

/** Document rows for a vendor page, with a streaming download link. */
export function DocumentList({ documents }: { documents: VendorDocument[] }) {
  if (documents.length === 0) {
    return (
      <p className="t-body-md text-ink-mute">
        No documents yet. Attach a W-9, COI, invoice, or bank letter above.
      </p>
    );
  }
  return (
    <ul className="card divide-y divide-hairline">
      {documents.map((doc) => (
        <li key={doc.id} className="flex items-center gap-3 px-4 py-3">
          <DocTypeBadge docType={doc.docType} />
          <div className="min-w-0 flex-1">
            <p className="t-body-md truncate text-ink">{doc.title}</p>
            <p className="t-caption text-ink-mute">
              {doc.contentType} · {Math.max(1, Math.round(doc.sizeBytes / 1024))} KB ·{' '}
              {doc.uploadedAt.slice(0, 10)}
            </p>
          </div>
          <DocStatusPill status={doc.status} />
          <a
            className="t-caption text-primary hover:underline"
            href={`/api/documents/${doc.id}/file`}
          >
            Open file
          </a>
        </li>
      ))}
    </ul>
  );
}