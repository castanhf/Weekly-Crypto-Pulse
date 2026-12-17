// Anthropic is the only LLM provider (D-16). Each pipeline script picks its
// model in its own `*_LLM` constant (D-07).
export type LlmProvider = 'anthropic';

export type LlmModel = 'claude-sonnet-4-6' | 'claude-haiku-4-5';

export type LlmMessage = Readonly<{
  role: 'system' | 'user' | 'assistant';
  content: string;
}>;

export type LlmRequest = Readonly<{
  model: LlmModel;
  messages: ReadonlyArray<LlmMessage>;
  jsonMode?: boolean;
  jsonSchema?: object;
  maxTokens?: number;
  temperature?: number;
}>;

export type LlmResponse = Readonly<{
  content: string;
  provider: LlmProvider;
  model: LlmModel;
  usage: Readonly<{
    inputTokens: number;
    outputTokens: number;
  }>;
  rawResponse: unknown;
}>;

export type LlmCallOptions = Readonly<{
  retries?: number;
  retryBackoffMs?: ReadonlyArray<number>;
  requestId?: string;
}>;

export class LlmError extends Error {
  readonly kind: 'rate-limit' | 'auth' | 'transient' | 'schema-validation' | 'unknown';
  readonly provider: LlmProvider;
  readonly retryable: boolean;
  readonly underlying: Error;

  constructor(params: {
    kind: 'rate-limit' | 'auth' | 'transient' | 'schema-validation' | 'unknown';
    provider: LlmProvider;
    retryable: boolean;
    underlying: Error;
    message?: string;
  }) {
    super(params.message ?? params.underlying.message);
    this.name = 'LlmError';
    this.kind = params.kind;
    this.provider = params.provider;
    this.retryable = params.retryable;
    this.underlying = params.underlying;
  }
}
