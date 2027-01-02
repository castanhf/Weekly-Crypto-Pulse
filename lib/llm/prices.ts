import type { LlmModel } from './types';

/** Anthropic list prices in USD per million tokens. Update when a model or its price changes. */
export const USD_PER_MILLION_TOKENS: Readonly<Record<LlmModel, Readonly<{ input: number; output: number }>>> = {
  'claude-haiku-4-5': { input: 1, output: 5 },
  'claude-sonnet-4-6': { input: 3, output: 15 }
};

export const isPricedModel = (model: string): model is LlmModel => Object.hasOwn(USD_PER_MILLION_TOKENS, model);
