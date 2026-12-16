import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LlmError, LlmRequest, LlmResponse } from '@/lib/llm/types';

vi.mock('@/lib/llm/providers/anthropic', () => ({
  callAnthropic: vi.fn()
}));

import { callAnthropic } from '@/lib/llm/providers/anthropic';
import { callLlm } from './client';

const MOCK_REQUEST: LlmRequest = {
  model: 'claude-haiku-4-5',
  messages: [{ role: 'user', content: 'Test' }]
};

const RESPONSE: LlmResponse = {
  content: 'response content',
  provider: 'anthropic',
  model: 'claude-haiku-4-5',
  usage: { inputTokens: 5, outputTokens: 3 },
  rawResponse: {}
};

const retryableError = (): LlmError =>
  new LlmError({ kind: 'rate-limit', provider: 'anthropic', retryable: true, underlying: new Error('Rate limited') });

const authError = (): LlmError =>
  new LlmError({ kind: 'auth', provider: 'anthropic', retryable: false, underlying: new Error('Unauthorized') });

const SHORT_BACKOFF = [0, 0, 0];

describe('callLlm (Anthropic only, D-16)', () => {
  beforeEach(() => {
    vi.mocked(callAnthropic).mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('returns the response when the first attempt succeeds', async () => {
    vi.mocked(callAnthropic).mockResolvedValue(RESPONSE);

    await expect(callLlm(MOCK_REQUEST, { retryBackoffMs: SHORT_BACKOFF })).resolves.toEqual(RESPONSE);
    expect(callAnthropic).toHaveBeenCalledTimes(1);
  });

  it('passes the request and request id through unchanged', async () => {
    vi.mocked(callAnthropic).mockResolvedValue(RESPONSE);

    await callLlm(MOCK_REQUEST, { requestId: 'req-1', retryBackoffMs: SHORT_BACKOFF });

    expect(callAnthropic).toHaveBeenCalledWith(MOCK_REQUEST, 'req-1');
  });

  it('retries on a retryable error and succeeds on a later attempt', async () => {
    vi.mocked(callAnthropic)
      .mockRejectedValueOnce(retryableError())
      .mockRejectedValueOnce(retryableError())
      .mockResolvedValue(RESPONSE);

    await expect(callLlm(MOCK_REQUEST, { retryBackoffMs: SHORT_BACKOFF })).resolves.toEqual(RESPONSE);
    expect(callAnthropic).toHaveBeenCalledTimes(3);
  });

  it('throws the last error after exhausting retries', async () => {
    vi.mocked(callAnthropic).mockRejectedValue(retryableError());

    await expect(callLlm(MOCK_REQUEST, { retries: 2, retryBackoffMs: SHORT_BACKOFF })).rejects.toMatchObject({
      kind: 'rate-limit'
    });
    expect(callAnthropic).toHaveBeenCalledTimes(3);
  });

  it('does not retry a non-retryable error', async () => {
    vi.mocked(callAnthropic).mockRejectedValue(authError());

    await expect(callLlm(MOCK_REQUEST, { retryBackoffMs: SHORT_BACKOFF })).rejects.toBeInstanceOf(LlmError);
    expect(callAnthropic).toHaveBeenCalledTimes(1);
  });

  it('rethrows non-LlmError errors without retrying', async () => {
    vi.mocked(callAnthropic).mockRejectedValue(new TypeError('boom'));

    await expect(callLlm(MOCK_REQUEST, { retryBackoffMs: SHORT_BACKOFF })).rejects.toThrow('boom');
    expect(callAnthropic).toHaveBeenCalledTimes(1);
  });

  it('waits the configured backoff between retries', async () => {
    vi.useFakeTimers();
    vi.mocked(callAnthropic).mockRejectedValueOnce(retryableError()).mockResolvedValue(RESPONSE);

    const promise = callLlm(MOCK_REQUEST, { retryBackoffMs: [5_000] });
    await vi.advanceTimersByTimeAsync(4_999);
    expect(callAnthropic).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(promise).resolves.toEqual(RESPONSE);
    expect(callAnthropic).toHaveBeenCalledTimes(2);
  });
});
