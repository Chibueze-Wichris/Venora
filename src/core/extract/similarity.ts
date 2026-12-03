/**
 * Name-match scoring for cross-checking a document against its vendor.
 * Pure and deterministic — no embeddings, no libraries. Used by the
 * normalizer to raise `name_mismatch` notes when a W-9 or invoice names a
 * different entity than the vendor record.
 */

const SUFFIXES = new Set([
  'llc', 'inc', 'incorporated', 'corp', 'corporation', 'co', 'company',
  'ltd', 'limited', 'lp', 'llp', 'plc', 'gmbh', 'group', 'the', 'and',
  'usa', 'us', 'america',
]);

const PUNCTUATION_RE = /[^\p{L}\p{N} ]+/gu;
const WHITESPACE_RE = /\s+/g;

/** Lowercase, strip punctuation and corporate suffixes, collapse spaces. */
export function normalizeName(input: string | null | undefined): string {
  if (!input) return '';
  return String(input)
    .toLowerCase()
    .replace(PUNCTUATION_RE, ' ')
    .replace(WHITESPACE_RE, ' ')
    .trim()
    .split(' ')
    .filter((token) => token && !SUFFIXES.has(token))
    .join(' ');
}

function tokens(name: string): Set<string> {
  return new Set(normalizeName(name).split(' ').filter(Boolean));
}

/**
 * Similarity in `[0, 1]`:
 *  - identical normalised names → 1
 *  - one normalised name contains the other → 0.9
 *  - otherwise the max of token Jaccard and token containment (weighted)
 */
export function nameSimilarity(a: string, b: string): number {
  const na = normalizeName(a);
  const nb = normalizeName(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (na.includes(nb) || nb.includes(na)) return 0.9;

  const ta = tokens(a);
  const tb = tokens(b);
  if (ta.size === 0 || tb.size === 0) return 0;

  let intersection = 0;
  for (const token of ta) if (tb.has(token)) intersection += 1;

  const jaccard = intersection / (ta.size + tb.size - intersection);
  const containment = intersection / Math.min(ta.size, tb.size);
  return Math.max(jaccard, containment * 0.85);
}

/**
 * A mismatch threshold: below this, the normalizer flags the document for
 * human eyes instead of trusting the extracted entity name. 0.55 scores
 * "Meridian Freight" vs "Meridian Freight Co" high and "Bluewater Logistics"
 * vs "Apex Office Supply" near zero.
 */
export const NAME_MISMATCH_THRESHOLD = 0.55;