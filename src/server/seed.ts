/**
 * Demo seed — one vendor per compliance status, plus live documents that
 * flow through the real attach→extract→propose pipeline.
 *
 * Runs in memory mode only, only when the store is empty, and only through
 * the same ports production uses (so the seed exercises the product, not a
 * backdoor). Expiry dates are computed relative to "now", so the dashboard
 * always shows all four statuses regardless of when it runs.
 */

import type { DocumentService } from './service';
import type { VenoraStore, FileStore } from './ports';

function isoDaysFromNow(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

const MERIDIAN_INVOICE = `INVOICE

Meridian Freight Co.
2200 Industrial Blvd, Houston TX

Invoice Number: MF-2026-1180
Invoice Date: ${isoDaysFromNow(-9)}
Due Date: ${isoDaysFromNow(21)}

Description                        Amount
LTL freight — week 48              $3,180.00
Residential delivery surcharge       $435.00
Fuel surcharge                       $600.00

Amount Due: $4,215.00
Payable via ACH to account ending in 8821.
`;

const NORTHLINE_COI = `CERTIFICATE OF INSURANCE

Insurer: Great Lakes Mutual Insurance Co.
Policy Number: GLM-2024-11782
Certificate Holder: Northline Electrical LLC

Effective Date: ${isoDaysFromNow(-377)}
Expiration Date: ${isoDaysFromNow(-12)}

Coverage limits
Each Occurrence   $500,000
General Aggregate $1,000,000
`;

const APEX_W9_SCAN_NOTE =
  'Apex scan: image-only upload. No text layer — rules cannot read it; the AI adapter (when configured) or manual entry handles this document.';

export interface SeedDeps {
  store: VenoraStore;
  files: FileStore;
  service: DocumentService;
}

export async function seedDemoData(deps: SeedDeps): Promise<void> {
  const { store, service } = deps;

  // ── Meridian Freight Co. — expiring COI, invoice in review ──────────
  const meridian = await service.intakeVendor({
    name: 'Meridian Freight Co.',
    category: 'freight',
    contactEmail: 'ap@meridianfreight.example',
    notes: 'Primary LTL carrier, Gulf Coast lanes.',
  });
  await store.createRecord({
    vendorId: meridian.id,
    kind: 'w9',
    value: { ein: '47-1234567', businessName: 'Meridian Freight Co.' },
    documentId: null,
  });
  await store.createRecord({
    vendorId: meridian.id,
    kind: 'coi',
    value: {
      expirationDate: isoDaysFromNow(21),
      insurer: 'Atlantic Mutual Insurance Company',
      policyNumber: 'POL-2026-3321',
    },
    documentId: null,
  });
  // A real document through the real pipeline → lands in the review queue.
  await service.attachDocument({
    vendorId: meridian.id,
    docType: 'auto',
    filename: 'meridian-invoice-mf-2026-1180.txt',
    contentType: 'text/plain',
    bytes: new TextEncoder().encode(MERIDIAN_INVOICE),
  });

  // ── Bluewater Logistics LLC — good standing, invoice history ─────────
  const bluewater = await service.intakeVendor({
    name: 'Bluewater Logistics LLC',
    category: 'logistics',
    contactEmail: 'billing@bluewaterlogistics.example',
    notes: 'Ocean freight forwarder.',
  });
  await store.createRecord({
    vendorId: bluewater.id,
    kind: 'w9',
    value: { ein: '82-4455912', businessName: 'Bluewater Logistics LLC' },
    documentId: null,
  });
  await store.createRecord({
    vendorId: bluewater.id,
    kind: 'coi',
    value: {
      expirationDate: isoDaysFromNow(212),
      insurer: 'Pacific Indemnity',
      policyNumber: 'PIP-88412-C',
    },
    documentId: null,
  });
  await store.createRecord({
    vendorId: bluewater.id,
    kind: 'invoice',
    value: { invoiceNumber: 'BW-2026-0912', totalCents: 1284000, currency: 'USD' },
    documentId: null,
  });
  await store.createRecord({
    vendorId: bluewater.id,
    kind: 'invoice',
    value: { invoiceNumber: 'BW-2026-1044', totalCents: 96250, currency: 'USD' },
    documentId: null,
  });

  // ── Apex Office Supply — incomplete (no W-9), image-only W-9 upload ──
  const apex = await service.intakeVendor({
    name: 'Apex Office Supply Co.',
    category: 'supplies',
    contactEmail: 'orders@apexsupply.example',
  });
  await store.createRecord({
    vendorId: apex.id,
    kind: 'coi',
    value: { expirationDate: isoDaysFromNow(140), insurer: 'Midwest Casualty' },
    documentId: null,
  });
  // Fake PNG bytes: no text layer → document waits in 'pending' for manual
  // entry (or the AI adapter once a key is configured).
  await service.attachDocument({
    vendorId: apex.id,
    docType: 'w9',
    title: 'W-9 (scan, awaiting review)',
    filename: 'apex-w9-scan.png',
    contentType: 'image/png',
    bytes: new TextEncoder().encode(APEX_W9_SCAN_NOTE),
  });

  // ── Northline Electrical — action needed (COI expired) ───────────────
  const northline = await service.intakeVendor({
    name: 'Northline Electrical LLC',
    category: 'construction',
    contactEmail: 'office@northline-electrical.example',
  });
  await store.createRecord({
    vendorId: northline.id,
    kind: 'w9',
    value: { ein: '36-9981234', businessName: 'Northline Electrical LLC' },
    documentId: null,
  });
  await store.createRecord({
    vendorId: northline.id,
    kind: 'coi',
    value: {
      expirationDate: isoDaysFromNow(-12),
      insurer: 'Great Lakes Mutual Insurance Co.',
    },
    documentId: null,
  });
  // Fresh COI uploaded, waiting in review — the fix for the expired one.
  await service.attachDocument({
    vendorId: northline.id,
    docType: 'coi',
    title: 'Renewed COI (2026–27)',
    filename: 'northline-coi-renewal.txt',
    contentType: 'text/plain',
    bytes: new TextEncoder().encode(
      NORTHLINE_COI.replace(
        `Expiration Date: ${isoDaysFromNow(-12)}`,
        `Expiration Date: ${isoDaysFromNow(353)}`,
      ),
    ),
  });

  // ── Solstice Media Group — action needed (COI missing) ───────────────
  const solstice = await service.intakeVendor({
    name: 'Solstice Media Group',
    category: 'media',
    contactEmail: 'accounts@solsticemedia.example',
  });
  await store.createRecord({
    vendorId: solstice.id,
    kind: 'w9',
    value: { ein: '88-1122334', businessName: 'Solstice Media Group' },
    documentId: null,
  });
}