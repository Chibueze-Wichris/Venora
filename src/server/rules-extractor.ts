/**
 * ExtractorPort adapter — deterministic rules over pre-extracted text.
 *
 * Always available (in-process, no I/O beyond what the service already did),
 * zero-cost, fully tested. This is the extractor the MVP ships with; the AI
 * adapter upgrades it when a key is configured. Thin by design: all parsing
 * logic lives in `src/core/extract` (the deep part), this adapter only
 * satisfies the port.
 */

import type { DocumentType } from '@/core/types';
import { normalizeExtraction } from '@/core/extract/normalize';
import { extractByType } from '@/core/extract/rules';
import type {
  ExtractContext,
  ExtractInput,
  ExtractResult,
  ExtractorPort,
} from './ports';

export class RulesExtractor implements ExtractorPort {
  readonly source = 'rules' as const;

  available(): boolean {
    return true;
  }

  async extract(
    input: ExtractInput,
    context: ExtractContext = {},
  ): Promise<ExtractResult | null> {
    if (!input.text) return null; // scanned image / unreadable PDF → human
    const docType: DocumentType = input.docType;
    const raw = extractByType(docType, input.text);
    const normalized = normalizeExtraction(docType, raw, {
      vendorName: context.vendorName ?? null,
      today: context.today,
    });
    // Zero evidence → no proposal at all; the document waits for manual entry.
    if (normalized.confidence === 0 && Object.keys(normalized.fields).length === 0) {
      return null;
    }
    return {
      source: 'rules',
      fields: normalized.fields,
      confidence: normalized.confidence,
      notes: normalized.notes,
      textUsed: input.text,
    };
  }
}