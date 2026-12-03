/**
 * The AI adapter is the true-external dependency (DEEPENING.md category 4):
 * every network behaviour is exercised against a mocked fetch, and the
 * composite's fallback-to-rules guarantee is tested end to end.
 */

import { describe, expect, it } from 'vitest';
import { AiExtractor } from './ai-extractor';
import { CompositeExtractor } from './extractor';
import type { ExtractInput } from './ports';

function textInput(overrides: Partial<ExtractInput> = {}): ExtractInput {
  return {
    docType: 'invoice',
    filename: 'i.txt',
    contentType: 'text/plain',
    bytes: new Uint8Array([105]),
    text: 'Invoice Number: INV-9\nAmount Due: $100.00',
    ...overrides,
  };
}

function jsonResponse(body: unknown, ok = true): typeof fetch {
  return (async () =>
    new Response(JSON.stringify(body), {
      status: ok ? 200 : 500,
      headers: { 'content-type': 'application/json' },
    })) as unknown as typeof fetch;
}

function geminiReply(fields: object): unknown {
  return {
    candidates: [{ content: { parts: [{ text: JSON.stringify(fields) }] } }],
  };
}

describe('AiExtractor', () => {
  it('is unavailable without an API key', async () => {
    const ai = new AiExtractor({});
    expect(ai.available()).toBe(false);
    expect(await ai.extract(textInput())).toBeNull();
  });

  it('parses a JSON answer into normalized fields', async () => {
    const ai = new AiExtractor({
      apiKey: 'k',
      fetchImpl: jsonResponse(geminiReply({ invoiceNumber: 'INV-9', totalCents: 10000 })),
    });
    const result = await ai.extract(textInput());
    expect(result).not.toBeNull();
    expect(result!.source).toBe('ai');
    expect(result!.fields.invoiceNumber).toBe('INV-9');
    expect(result!.fields.totalCents).toBe(10000);
    expect(result!.notes).toContain('ai_extracted');
  });

  it('survives code-fenced JSON', async () => {
    const fenced = {
      candidates: [
        {
          content: {
            parts: [{ text: '```json\n{"invoiceNumber":"INV-9"}\n```' }],
          },
        },
      ],
    };
    const ai = new AiExtractor({ apiKey: 'k', fetchImpl: jsonResponse(fenced) });
    const result = await ai.extract(textInput());
    expect(result?.fields.invoiceNumber).toBe('INV-9');
  });

  it('returns null on network failure, bad status, or junk payload', async () => {
    const throwing: typeof fetch = (async () => {
      throw new Error('network down');
    }) as unknown as typeof fetch;
    expect(
      await new AiExtractor({ apiKey: 'k', fetchImpl: throwing }).extract(textInput()),
    ).toBeNull();

    expect(
      await new AiExtractor({
        apiKey: 'k',
        fetchImpl: jsonResponse({ error: 'boom' }, false),
      }).extract(textInput()),
    ).toBeNull();

    expect(
      await new AiExtractor({
        apiKey: 'k',
        fetchImpl: jsonResponse({ candidates: [{ content: { parts: [{ text: 'not json' }] } }] }),
      }).extract(textInput()),
    ).toBeNull();
  });

  it('sends inline image data when there is no text layer', async () => {
    let capturedBody: string | undefined;
    const captureFetch: typeof fetch = async (_url, init) => {
      capturedBody = init?.body as string;
      return new Response(JSON.stringify(geminiReply({ ein: '12-3456789' })), {
        status: 200,
      });
    };
    const ai = new AiExtractor({ apiKey: 'k', fetchImpl: captureFetch });
    const result = await ai.extract(
      textInput({ docType: 'w9', text: null, contentType: 'image/png' }),
    );
    expect(result?.fields.ein).toBe('12-3456789');
    expect(capturedBody).toContain('inlineData');
    expect(capturedBody).toContain('image/png');
  });

  it('refuses docType "other"', async () => {
    const ai = new AiExtractor({ apiKey: 'k', fetchImpl: jsonResponse(geminiReply({})) });
    expect(
      await ai.extract(textInput({ docType: 'other' })),
    ).toBeNull();
  });
});

describe('CompositeExtractor', () => {
  it('prefers AI output when the AI adapter answers', async () => {
    const composite = new CompositeExtractor({
      apiKey: 'k',
      fetchImpl: jsonResponse(geminiReply({ invoiceNumber: 'AI-1', totalCents: 777 })),
    });
    const result = await composite.extract(textInput());
    expect(result!.source).toBe('ai');
    expect(result!.fields.invoiceNumber).toBe('AI-1');
  });

  it('falls back to rules when the AI adapter fails', async () => {
    const throwing: typeof fetch = (async () => {
      throw new Error('network down');
    }) as unknown as typeof fetch;
    const composite = new CompositeExtractor({ apiKey: 'k', fetchImpl: throwing });
    const result = await composite.extract(textInput());
    expect(result).not.toBeNull();
    expect(result!.source).toBe('rules');
    expect(result!.fields.totalCents).toBe(10000);
  });

  it('stays on the deterministic floor when no key is configured', async () => {
    const composite = new CompositeExtractor({});
    const result = await composite.extract(textInput());
    expect(result!.source).toBe('rules');
    expect(result!.confidence).toBe(1);
    expect(composite.available()).toBe(true);
  });
});