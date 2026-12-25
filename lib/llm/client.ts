import { callAnthropic } from './providers/anthropic';
import { LlmCallOptions, LlmError, LlmRequest, LlmResponse } from './types';

// Anthropic is the only provider (D-16): no cross-provider fallback.
// Retryable errors (429, 5xx, network) are retried with backoff (D-03 policy).
const DEFAULT_RETRIES = 3;
const DEFAULT_BACKOFF_MS = [60_000, 180_000, 540_000] as const;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export const callLlm = async (request: LlmRequest, options?: LlmCallOptions): Promise<LlmResponse> => {
  const retries = options?.retries ?? DEFAULT_RETRIES;
  const backoffs = options?.retryBackoffMs ?? DEFAULT_BACKOFF_MS;
  const requestId = options?.requestId;

  for (let attempt = 0; ; attempt++) {
    try {
      return await callAnthropic(request, requestId);
    } catch (err) {
      if (!(err instanceof LlmError) || !err.retryable || attempt >= retries) throw err;

      const delayMs = backoffs[attempt] ?? backoffs[backoffs.length - 1] ?? 0;
      console.error(
        JSON.stringify({
          requestId,
          provider: err.provider,
          event: 'retry',
          attempt: attempt + 1,
          delayMs,
          kind: err.kind,
          message: err.message
        })
      );
      await sleep(delayMs);
    }
  }
};
