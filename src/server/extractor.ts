/**
 * The composite extractor — what the service actually depends on.
 *
 * Strategy: AI first when configured (it sees images and messy layouts),
 * rules always as the deterministic floor. Because every adapter's failure
 * mode is `null`, "try AI, else rules" is two lines and untestable-flakiness
 * is impossible: the rules path is pure and the AI path is opt-in.
 */

import type { ExtractContext, ExtractInput, ExtractResult, ExtractorPort } from './ports';
import { AiExtractor } from './ai-extractor';
import { RulesExtractor } from './rules-extractor';

export class CompositeExtractor implements ExtractorPort {
  readonly source = 'ai' as const; // reports the best source available

  private ai: AiExtractor | null;
  private rules = new RulesExtractor();

  constructor(
    options: {
      apiKey?: string;
      model?: string;
      fetchImpl?: typeof fetch;
    } = {},
  ) {
    this.ai = options.apiKey
      ? new AiExtractor({
          apiKey: options.apiKey,
          model: options.model,
          fetchImpl: options.fetchImpl,
        })
      : null;
  }

  available(): boolean {
    return this.rules.available() || Boolean(this.ai?.available());
  }

  async extract(
    input: ExtractInput,
    context: ExtractContext = {},
  ): Promise<ExtractResult | null> {
    if (this.ai?.available()) {
      const viaAi = await this.ai.extract(input, context);
      if (viaAi) return viaAi;
    }
    return this.rules.extract(input, context);
  }
}