import { describe, expect, it } from 'vitest';
import { NAME_MISMATCH_THRESHOLD, nameSimilarity, normalizeName } from './similarity';

describe('normalizeName', () => {
  it('lowercases, strips punctuation and corporate suffixes', () => {
    expect(normalizeName('Meridian Freight Co.')).toBe('meridian freight');
    expect(normalizeName('BLUEWATER LOGISTICS, LLC')).toBe('bluewater logistics');
    expect(normalizeName('The Atlantic Group')).toBe('atlantic');
    expect(normalizeName(null)).toBe('');
  });
});

describe('nameSimilarity', () => {
  it('scores identical names at 1', () => {
    expect(nameSimilarity('Meridian Freight Co.', 'Meridian Freight')).toBe(1);
    expect(nameSimilarity('Bluewater Logistics LLC', 'bluewater logistics')).toBe(1);
  });

  it('scores containment at 0.9', () => {
    // 'company' is a stripped suffix, so this pair is containment, not equality
    expect(
      nameSimilarity('Meridian Freight Company of Texas', 'Meridian Freight Company'),
    ).toBe(0.9);
    expect(
      nameSimilarity('Atlantic Mutual Insurance Holdings', 'Atlantic Mutual Insurance'),
    ).toBe(0.9);
  });

  it('scores unrelated names near 0', () => {
    const s = nameSimilarity('Bluewater Logistics LLC', 'Apex Office Supply');
    expect(s).toBe(0);
    expect(s).toBeLessThan(NAME_MISMATCH_THRESHOLD);
  });

  it('handles partial token overlap between thresholds', () => {
    const s = nameSimilarity('Alpha Beta Gamma Co', 'Delta Alpha Beta');
    expect(s).toBeGreaterThan(0.5);
    expect(s).toBeLessThan(0.9);
  });

  it('is symmetric and total on edge inputs', () => {
    expect(nameSimilarity('', 'x')).toBe(0);
    expect(nameSimilarity(null as unknown as string, undefined as unknown as string)).toBe(0);
    expect(nameSimilarity('Acme', 'Acme')).toBe(1);
  });
});