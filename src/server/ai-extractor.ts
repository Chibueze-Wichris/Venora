/**
 * ExtractorPort adapter — Gemini, the opt-in true-external dependency
 * (DEEPENING.md category 4). Enabled iff `VENORA_AI_API_KEY` is set.
 *
 * Deliberately thin: build a prompt, POST it, parse a JSON answer. All
 * field semantics live in `src/core/extract` (the normalizer re-validates
 * whatever comes back, so a sloppy model answer degrades into review notes
 * instead of bad data). Any failure — no key, network, bad JSON, refused
 * model — returns null and the composite falls back to rules. That is the
 * contract the service and tests rely on.
 */

import type { ExtractedFields, DocumentType } from '@/core/types';
import { DOCUMENT_TYPE_LABELS } from '@/core/types';
import { normalizeExtraction } from '@/core/extract/normalize';
import type {
  ExtractContext,
  ExtractInput,
  ExtractResult,
  ExtractorPort,
} from './ports';

export interface AiExtractorOptions {
  apiKey?: string;
  model?: string;
  endpoint?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

const DEFAULT_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_MODEL = 'gemini-2.5-flash';
const DEFAULT_TIMEOUT_MS = 20_000;

const FIELD_HINTS: Record<DocumentType, string> = {
  w9: 'businessName (string), ein (string, format 12-3456789), federalTaxType (string)',
  coi: 'insurer (string), policyNumber (string), effectiveDate (string ISO yyyy-mm-dd), expirationDate (string ISO yyyy-mm-dd), eachOccurrenceLimitCents (integer cents)',
  invoice: 'invoiceNumber (string), invoiceDate (string ISO), dueDate (string ISO), totalCents (integer cents), currency (string), vendorName (string)',
  bank_letter: 'bankName (string), accountLast4 (string, 4 digits only), routingNumber (string, 9 digits only)',
  other: '',
};

function buildPrompt(docType: DocumentType, text: string | null): string {
  const fields = FIELD_HINTS[docType] || 'any fields you can evidence';
  const base = `You are extracting structured fields from a vendor compliance document of type "${docType}" (${DOCUMENT_TYPE_LABELS[docType]}).
Return ONLY a JSON object with any of these fields present in the document: ${fields}.
Rules: dates as ISO yyyy-mm-dd; money as integer cents; omit fields you cannot evidence; never guess.
If the document contains no extractable fields, return {}.`;
  return text ? `${base}\n\nDocument text:\n"""\n${text.slice(0, 12_000)}\n"""` : base;
}

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  return match ? match[1].trim() : trimmed;
}

export class AiExtractor implements ExtractorPort {
  readonly source = 'ai' as const;

  private apiKey: string | undefined;
  private model: string;
  private endpoint: string;
  private timeoutMs: number;
  private fetchImpl: typeof fetch;

  constructor(options: AiExtractorOptions = {}) {
    this.apiKey = options.apiKey;
    this.model = options.model || DEFAULT_MODEL;
    this.endpoint = (options.endpoint || DEFAULT_ENDPOINT).replace(/\/$/, '');
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  available(): boolean {
    return Boolean(this.apiKey);
  }

  async extract(
    input: ExtractInput,
    context: ExtractContext = {},
  ): Promise<ExtractResult | null> {
    if (!this.available()) return null;
    if (input.docType === 'other') return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const body: Record<string, unknown> = {
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json',
        },
        contents: [
          {
            role: 'user',
            parts: [
              { text: buildPrompt(input.docType, input.text) },
              ...(input.text
                ? []
                : [
                    {
                      inlineData: {
                        mimeType: input.contentType,
                        data: Buffer.from(input.bytes).toString('base64'),
                      },
                    },
                  ]),
            ],
          },
        ],
      };

      const response = await this.fetchImpl(
        `${this.endpoint}/models/${encodeURIComponent(this.model)}:generateContent`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-goog-api-key': this.apiKey as string,
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        },
      );
      if (!response.ok) return null;

      const payload = (await response.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) return null;

      const parsed = JSON.parse(stripCodeFences(rawText)) as Record<
        string,
        unknown
      >;
      const fields: ExtractedFields = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (typeof value === 'string' && value.trim()) {
          fields[key] = value.trim();
        } else if (typeof value === 'number' && Number.isFinite(value)) {
          fields[key] = value;
        }
      }
      if (Object.keys(fields).length === 0) return null;

      // Re-run the pure normalizer so AI output gets the same validation,
      // confidence scoring, and anomaly notes as rule output.
      const normalized = normalizeExtraction(input.docType, { fields, evidence: [] }, {
        vendorName: context.vendorName ?? null,
        today: context.today,
      });
      return {
        source: 'ai',
        fields: normalized.fields,
        confidence: normalized.confidence,
        notes: [...normalized.notes, 'ai_extracted'],
        textUsed: input.text,
      };
    } catch {
      return null; // network, abort, JSON — always fall back, never throw
    } finally {
      clearTimeout(timer);
    }
  }
}