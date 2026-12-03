/**
 * The product loop, tested through the ports — attach → extract → propose
 * → review → apply → compliance. Stubs and substitutes only (DEEPENING.md:
 * replace-don't-layer; the interface is the test surface).
 */

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DocumentService, ServiceError } from './service';
import { MemoryStore } from './memory-store';
import { LocalFiles } from './local-files';
import { RulesExtractor } from './rules-extractor';
import type {
  ExtractContext,
  ExtractInput,
  ExtractResult,
  ExtractorPort,
} from './ports';

const INVOICE_TEXT = `INVOICE

Meridian Freight Co.
2200 Industrial Blvd

Invoice Number: MF-2026-1180
Invoice Date: November 20, 2026
Due Date: December 11, 2026

Freight — week 48              $3,180.00
Fuel surcharge                   $600.00

Amount Due: $4,215.00
`;

const COI_TEXT = `CERTIFICATE OF INSURANCE
Insurer: Atlantic Mutual Insurance Company
Policy Number: POL-2026-3321
Effective Date: 03/01/2026
Expiration Date: 02/28/2027
Each Occurrence   $1,000,000
`;

/** A stub extractor proves the service talks to the port, not to rules. */
class StubExtractor implements ExtractorPort {
  readonly source = 'ai' as const;
  calls = 0;
  available() {
    return true;
  }
  async extract(
    input: ExtractInput,
    _context: ExtractContext = {},
  ): Promise<ExtractResult | null> {
    this.calls += 1;
    if (!input.text) return null;
    return {
      source: 'ai',
      fields: { invoiceNumber: 'STUB-1', totalCents: 1 },
      confidence: 0.42,
      notes: ['stub'],
      textUsed: input.text,
    };
  }
}

let dataDir: string;
let store: MemoryStore;
let files: LocalFiles;
let service: DocumentService;

beforeAll(() => {
  dataDir = mkdtempSync(join(tmpdir(), 'venora-test-'));
});

afterAll(() => {
  rmSync(dataDir, { recursive: true, force: true });
});

beforeEach(() => {
  store = new MemoryStore();
  files = new LocalFiles(join(dataDir, `files-${Math.random().toString(36).slice(2)}`));
  service = new DocumentService({
    store,
    files,
    extractor: new RulesExtractor(),
  });
});

describe('DocumentService.intakeVendor', () => {
  it('rejects empty names and trims valid ones', async () => {
    await expect(service.intakeVendor({ name: '   ' })).rejects.toThrow(
      ServiceError,
    );
    const v = await service.intakeVendor({ name: ' Bluewater Logistics LLC ' });
    expect(v.name).toBe('Bluewater Logistics LLC');
  });
});

describe('DocumentService.attachDocument', () => {
  it('runs the real pipeline: stores file, detects type, proposes fields', async () => {
    const vendor = await service.intakeVendor({ name: 'Meridian Freight Co.' });
    const result = await service.attachDocument({
      vendorId: vendor.id,
      docType: 'auto',
      filename: 'invoice-mf-1180.txt',
      contentType: 'text/plain',
      bytes: new TextEncoder().encode(INVOICE_TEXT),
    });

    expect(result.textExtracted).toBe(true);
    expect(result.document.docType).toBe('invoice');
    expect(result.document.status).toBe('review');
    expect(result.document.sizeBytes).toBeGreaterThan(0);
    expect(result.proposal).not.toBeNull();
    expect(result.proposal!.source).toBe('rules');
    expect(result.proposal!.fields.totalCents).toBe(421500);
    expect(result.proposal!.fields.invoiceNumber).toBe('MF-2026-1180');
    expect(result.proposal!.confidence).toBe(1);

    // the file really landed in the FileStore
    const doc = await store.getDocument(result.document.id);
    const stored = await files.get(doc!.storagePath);
    expect(stored).not.toBeNull();
    expect(new TextDecoder().decode(stored!.bytes)).toContain('MF-2026-1180');
  });

  it('throws vendor_not_found for unknown vendors', async () => {
    await expect(
      service.attachDocument({
        vendorId: 'nope',
        docType: 'auto',
        filename: 'x.txt',
        contentType: 'text/plain',
        bytes: new Uint8Array([1]),
      }),
    ).rejects.toThrow(/vendor_not_found/);
  });

  it('leaves image uploads pending with no proposal (rules cannot see images)', async () => {
    const vendor = await service.intakeVendor({ name: 'Apex Office Supply Co.' });
    const result = await service.attachDocument({
      vendorId: vendor.id,
      docType: 'w9',
      filename: 'scan.png',
      contentType: 'image/png',
      bytes: new Uint8Array([137, 80, 78, 71]),
    });
    expect(result.textExtracted).toBe(false);
    expect(result.document.status).toBe('pending');
    expect(result.proposal).toBeNull();
  });

  it('uses the injected extractor, not the rules, when one is provided', async () => {
    const stub = new StubExtractor();
    const svc = new DocumentService({ store, files, extractor: stub });
    const vendor = await svc.intakeVendor({ name: 'Meridian Freight Co.' });
    const result = await svc.attachDocument({
      vendorId: vendor.id,
      docType: 'invoice',
      filename: 'i.txt',
      contentType: 'text/plain',
      bytes: new TextEncoder().encode(INVOICE_TEXT),
    });
    expect(stub.calls).toBe(1);
    expect(result.proposal!.source).toBe('ai');
    expect(result.proposal!.confidence).toBe(0.42);
  });
});

describe('DocumentService review loop', () => {
  async function vendorWithInvoiceDoc() {
    const vendor = await service.intakeVendor({ name: 'Meridian Freight Co.' });
    const attached = await service.attachDocument({
      vendorId: vendor.id,
      docType: 'invoice',
      filename: 'i.txt',
      contentType: 'text/plain',
      bytes: new TextEncoder().encode(INVOICE_TEXT),
    });
    return { vendor, attached };
  }

  it('applying a review creates the record and accepts the document', async () => {
    const { vendor, attached } = await vendorWithInvoiceDoc();
    const outcome = await service.applyReview({
      proposalId: attached.proposal!.id,
      fields: { totalCents: 421501 }, // human edit wins
    });

    expect(outcome.records).toHaveLength(1);
    expect(outcome.records[0].kind).toBe('invoice');
    expect(outcome.records[0].value.totalCents).toBe(421501);
    expect(outcome.records[0].vendorId).toBe(vendor.id);
    expect(outcome.document.status).toBe('accepted');
    expect(outcome.proposal.appliedAt).not.toBeNull();

    // the confirmed record now feeds compliance
    const detail = await service.vendorDetail(vendor.id);
    expect(detail!.records).toHaveLength(1);
  });

  it('rejecting a review fails the document and creates nothing', async () => {
    const { attached } = await vendorWithInvoiceDoc();
    const outcome = await service.applyReview({
      proposalId: attached.proposal!.id,
      accept: false,
    });
    expect(outcome.document.status).toBe('failed');
    expect(outcome.records).toEqual([]);
    expect(await store.listProposals({ applied: true })).toHaveLength(0);
  });

  it('refuses to apply the same proposal twice', async () => {
    const { attached } = await vendorWithInvoiceDoc();
    await service.applyReview({ proposalId: attached.proposal!.id });
    await expect(
      service.applyReview({ proposalId: attached.proposal!.id }),
    ).rejects.toThrow(/proposal_already_applied/);
  });

  it('supports manual proposals for documents machines cannot read', async () => {
    const vendor = await service.intakeVendor({ name: 'Apex Office Supply Co.' });
    const attached = await service.attachDocument({
      vendorId: vendor.id,
      docType: 'w9',
      filename: 'scan.png',
      contentType: 'image/png',
      bytes: new Uint8Array([137, 80, 78, 71]),
    });
    const proposal = await service.createManualProposal(attached.document.id, {
      ein: '12-3456789',
      businessName: 'Apex Office Supply Co.',
    });
    expect(proposal.source).toBe('manual');
    expect(proposal.notes).toContain('manually_entered');

    const outcome = await service.applyReview({ proposalId: proposal.id });
    expect(outcome.records[0].kind).toBe('w9');
    expect(outcome.document.status).toBe('accepted');

    await expect(
      service.createManualProposal(attached.document.id, {}),
    ).rejects.toThrow(/no_fields/);
  });
});

describe('DocumentService read models', () => {
  it('dashboard aggregates statuses, counts, and review queue size', async () => {
    const good = await service.intakeVendor({ name: 'Bluewater Logistics LLC' });
    const bad = await service.intakeVendor({ name: 'Northline Electrical LLC' });
    await store.createRecord({ vendorId: good.id, kind: 'w9', value: {}, documentId: null });
    await store.createRecord({
      vendorId: good.id, kind: 'coi',
      value: { expirationDate: futureISO(200) }, documentId: null,
    });
    await store.createRecord({ vendorId: bad.id, kind: 'w9', value: {}, documentId: null });
    // bad: no COI at all → action_needed; good → good; nobody else → incomplete n/a

    const attached = await service.attachDocument({
      vendorId: good.id, docType: 'coi', filename: 'c.txt',
      contentType: 'text/plain', bytes: new TextEncoder().encode(COI_TEXT),
    });

    const dash = await service.dashboard();
    expect(dash.totals.vendors).toBe(2);
    expect(dash.counts.good).toBe(1);
    expect(dash.counts.action_needed).toBe(1);
    expect(dash.reviewCount).toBe(1);
    const bluewater = dash.vendors.find((v) => v.vendor.id === good.id)!;
    expect(bluewater.documentCount).toBe(1);
    expect(bluewater.awaitingReview).toBe(1);
    expect(attached.proposal).not.toBeNull();
  });

  it('reviewQueue lists pending/review documents with their latest proposal', async () => {
    const vendor = await service.intakeVendor({ name: 'Meridian Freight Co.' });
    const withProposal = await service.attachDocument({
      vendorId: vendor.id, docType: 'invoice', filename: 'i.txt',
      contentType: 'text/plain', bytes: new TextEncoder().encode(INVOICE_TEXT),
    });
    const noText = await service.attachDocument({
      vendorId: vendor.id, docType: 'w9', filename: 's.png',
      contentType: 'image/png', bytes: new Uint8Array([1]),
    });
    await service.applyReview({ proposalId: withProposal.proposal!.id });

    const queue = await service.reviewQueue();
    expect(queue).toHaveLength(1);
    expect(queue[0].document.id).toBe(noText.document.id);
    expect(queue[0].proposal).toBeNull();
    expect(queue[0].vendor.name).toBe('Meridian Freight Co.');
  });

  it('vendorDetail composes report, documents, proposals, and records', async () => {
    const vendor = await service.intakeVendor({ name: 'Meridian Freight Co.' });
    await store.createRecord({
      vendorId: vendor.id, kind: 'w9', value: { ein: '47-1234567' }, documentId: null,
    });
    const expiry = futureISO(200); // relative: the test never goes stale
    const attached = await service.attachDocument({
      vendorId: vendor.id, docType: 'coi', filename: 'c.txt',
      contentType: 'text/plain',
      bytes: new TextEncoder().encode(
        COI_TEXT.replace('02/28/2027', usDate(expiry)),
      ),
    });
    await service.applyReview({ proposalId: attached.proposal!.id });

    const detail = await service.vendorDetail(vendor.id);
    expect(detail).not.toBeNull();
    expect(detail!.report.status).toBe('good');
    expect(detail!.report.coiExpiration).toBe(expiry);
    expect(detail!.documents).toHaveLength(1);
    expect(detail!.proposalsByDocument.get(attached.document.id)?.appliedAt).not.toBeNull();
    expect(await service.vendorDetail('missing')).toBeNull();
  });

  it('removeVendor deletes rows and stored files', async () => {
    const vendor = await service.intakeVendor({ name: 'Doomed LLC' });
    const attached = await service.attachDocument({
      vendorId: vendor.id, docType: 'invoice', filename: 'i.txt',
      contentType: 'text/plain', bytes: new TextEncoder().encode(INVOICE_TEXT),
    });
    const doc = await store.getDocument(attached.document.id);
    expect(await service.removeVendor(vendor.id)).toBe(true);
    expect(await store.getDocument(attached.document.id)).toBeNull();
    expect(await files.get(doc!.storagePath)).toBeNull();
  });
});

function futureISO(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

function usDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${m}/${d}/${y}`;
}