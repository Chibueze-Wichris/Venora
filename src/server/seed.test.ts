/**
 * The demo seed is part of the product experience: it must show all four
 * compliance statuses and feed the review queue through the real pipeline.
 */

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DocumentService } from './service';
import { MemoryStore } from './memory-store';
import { LocalFiles } from './local-files';
import { RulesExtractor } from './rules-extractor';
import { seedDemoData } from './seed';

let dataDir: string;

beforeAll(() => {
  dataDir = mkdtempSync(join(tmpdir(), 'venora-seed-'));
});

afterAll(() => {
  rmSync(dataDir, { recursive: true, force: true });
});

describe('seedDemoData', () => {
  it('produces one vendor per compliance status and a live review queue', async () => {
    const store = new MemoryStore();
    const files = new LocalFiles(join(dataDir, 'files'));
    const service = new DocumentService({
      store,
      files,
      extractor: new RulesExtractor(),
    });

    await seedDemoData({ store, files, service });

    const dash = await service.dashboard();
    expect(dash.counts.good).toBeGreaterThanOrEqual(1); // Bluewater
    expect(dash.counts.expiring).toBeGreaterThanOrEqual(1); // Meridian (+21d COI)
    expect(dash.counts.action_needed).toBeGreaterThanOrEqual(2); // Northline (expired), Solstice (missing)
    expect(dash.counts.incomplete).toBeGreaterThanOrEqual(1); // Apex (no W-9)
    expect(dash.totals.vendors).toBe(5);

    // Documents flowed through the real pipeline into review
    expect(dash.reviewCount).toBeGreaterThanOrEqual(3);

    const queue = await service.reviewQueue();
    const byTitle = new Map(queue.map((i) => [i.document.title, i]));
    expect(byTitle.has('meridian-invoice-mf-2026-1180')).toBe(true);
    expect(byTitle.has('Renewed COI (2026–27)')).toBe(true);
    expect(byTitle.has('W-9 (scan, awaiting review)')).toBe(true);

    // The Meridian invoice proposal parsed real fields with a matching name
    const meridianItem = byTitle.get('meridian-invoice-mf-2026-1180')!;
    expect(meridianItem.proposal).not.toBeNull();
    expect(meridianItem.proposal!.fields.totalCents).toBe(421500);
    expect(
      meridianItem.proposal!.notes.some((n) => n.startsWith('name_mismatch')),
    ).toBe(false);

    // Northline's renewal COI, once applied, flips the vendor to good
    const northline = dash.vendors.find(
      (v) => v.vendor.name === 'Northline Electrical LLC',
    )!;
    const renewal = queue.find(
      (i) => i.document.title === 'Renewed COI (2026–27)',
    )!;
    await service.applyReview({ proposalId: renewal.proposal!.id });
    const after = await service.vendorDetail(northline.vendor.id);
    expect(after!.report.status).toBe('good');
  });
});