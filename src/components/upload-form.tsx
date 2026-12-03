'use client';

import { useState } from 'react';
import { attachDocumentAction } from '@/server/actions';

/**
 * Document intake for a vendor page. Plain form action — the server
 * action runs extraction, then redirects to the review queue (or shows
 * the pending banner when nothing could be read).
 */
export function UploadForm({ vendorId }: { vendorId: string }) {
  const [pending, setPending] = useState(false);
  return (
    <form
      action={attachDocumentAction}
      className="card flex flex-col gap-4 p-6"
      onSubmit={() => setPending(true)}
    >
      <input type="hidden" name="vendorId" value={vendorId} />
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1">
          <span className="label">Document type</span>
          <select className="input" name="docType" defaultValue="auto">
            <option value="auto">Auto-detect</option>
            <option value="w9">W-9</option>
            <option value="coi">Certificate of insurance</option>
            <option value="invoice">Invoice</option>
            <option value="bank_letter">Bank letter</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="label">Title (optional)</span>
          <input
            className="input"
            name="title"
            placeholder="Renewed COI 2026"
            maxLength={120}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="label">File</span>
          <input
            className="input pt-1.5"
            name="file"
            type="file"
            required
            accept=".pdf,.png,.jpg,.jpeg,.txt,.csv,.eml,.md,application/pdf,image/*,text/*"
          />
        </label>
      </div>
      <div className="flex items-center gap-3">
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? 'Extracting…' : 'Upload document'}
        </button>
        <span className="t-caption text-ink-mute">
          PDFs and text are read automatically; image scans wait for manual review.
        </span>
      </div>
    </form>
  );
}