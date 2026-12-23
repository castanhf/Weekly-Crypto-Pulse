import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LlmError } from '@/lib/llm/types';
import { callAnthropic } from './anthropic';

const VALID_REQUEST = {
  model: 'claude-haiku-4-5' as const,
  messages: [
    { role: 'system' as const, content: 'You are a helpful assistant.' },
    { role: 'user' as const, content: 'Hello' }
  ]
};

const makeOkResponse = (text: string) => ({
  ok: true,
  status: 200,
  json: async () => ({
    content: [{ type: 'text', text }],
    usage: { input_tokens: 15, output_tokens: 10 },
    model: 'claude-sonnet-4-6-20251001'
  })
});

const makeErrorResponse = (status: number, statusText: string) => ({
  ok: false,
  status,
  statusText,
  json: async () => ({ error: { message: statusText } })
});

describe('callAnthropic', () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch);
    process.env['ANTHROPIC_API_KEY'] = 'sk-ant-test-key';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env['ANTHROPIC_API_KEY'];
    mockFetch.mockReset();
  });

  it('returns a successful LlmResponse on 200', async () => {
    mockFetch.mockResolvedValue(makeOkResponse('{"result": true}'));

    const result = await callAnthropic(VALID_REQUEST);

    expect(result.content).toBe('{"result": true}');
    expect(result.provider).toBe('anthropic');
    expect(result.model).toBe('claude-haiku-4-5');
    expect(result.usage.inputTokens).toBe(15);
    expect(result.usage.outputTokens).toBe(10);
  });

  it('sends the requested model in the body (model is set per script, D-16)', async () => {
    mockFetch.mockResolvedValue(makeOkResponse('ok'));

    await callAnthropic(VALID_REQUEST);
    await callAnthropic({ ...VALID_REQUEST, model: 'claude-sonnet-4-6' });

    const bodies = mockFetch.mock.calls.map(([, init]) => JSON.parse((init as RequestInit).body as string) as { model: string });
    expect(bodies.map((body) => body.model)).toEqual(['claude-haiku-4-5', 'claude-sonnet-4-6']);
  });

  it('logs token usage for each call', async () => {
    mockFetch.mockResolvedValue(makeOkResponse('ok'));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await callAnthropic(VALID_REQUEST, 'req-1');

    const usageLines = errorSpy.mock.calls
      .map(([line]) => JSON.parse(String(line)) as Record<string, unknown>)
      .filter((entry) => entry['event'] === 'usage');
    expect(usageLines).toEqual([
      { requestId: 'req-1', provider: 'anthropic', event: 'usage', model: 'claude-haiku-4-5', inputTokens: 15, outputTokens: 10 }
    ]);
    errorSpy.mockRestore();
  });

  it('sends x-api-key header with ANTHROPIC_API_KEY', async () => {
    mockFetch.mockResolvedValue(makeOkResponse('ok'));

    await callAnthropic(VALID_REQUEST);

    const [, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>)['x-api-key']).toBe('sk-ant-test-key');
  });

  it('sends anthropic-version header', async () => {
    mockFetch.mockResolvedValue(makeOkResponse('ok'));

    await callAnthropic(VALID_REQUEST);

    const [, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>)['anthropic-version']).toBe('2023-06-01');
  });

  it('calls the Anthropic messages endpoint', async () => {
    mockFetch.mockResolvedValue(makeOkResponse('ok'));

    await callAnthropic(VALID_REQUEST);

    const [url] = mockFetch.mock.calls[0] as [string];
    expect(url).toContain('api.anthropic.com');
    expect(url).toContain('/messages');
  });

  it('extracts system message to top-level system param', async () => {
    mockFetch.mockResolvedValue(makeOkResponse('ok'));

    await callAnthropic(VALID_REQUEST);

    const [, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(body['system']).toBe('You are a helpful assistant.');
    const messages = body['messages'] as Array<{ role: string }>;
    expect(messages.every((m) => m.role !== 'system')).toBe(true);
  });

  it('throws auth LlmError when ANTHROPIC_API_KEY is missing', async () => {
    delete process.env['ANTHROPIC_API_KEY'];

    await expect(callAnthropic(VALID_REQUEST)).rejects.toMatchObject({
      kind: 'auth',
      provider: 'anthropic',
      retryable: false
    });
  });

  it('throws rate-limit LlmError on 429', async () => {
    mockFetch.mockResolvedValue(makeErrorResponse(429, 'Too Many Requests'));

    await expect(callAnthropic(VALID_REQUEST)).rejects.toMatchObject({
      kind: 'rate-limit',
      provider: 'anthropic',
      retryable: true
    });
  });

  it('throws auth LlmError on 401', async () => {
    mockFetch.mockResolvedValue(makeErrorResponse(401, 'Unauthorized'));

    await expect(callAnthropic(VALID_REQUEST)).rejects.toMatchObject({
      kind: 'auth',
      provider: 'anthropic',
      retryable: false
    });
  });

  it('throws auth LlmError on 403', async () => {
    mockFetch.mockResolvedValue(makeErrorResponse(403, 'Forbidden'));

    await expect(callAnthropic(VALID_REQUEST)).rejects.toMatchObject({
      kind: 'auth',
      provider: 'anthropic',
      retryable: false
    });
  });

  it('keeps the reason from the error body in the message', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 400,
      statusText: 'Bad Request',
      json: async () => ({
        type: 'error',
        error: { type: 'invalid_request_error', message: 'Your credit balance is too low' }
      })
    });

    await expect(callAnthropic(VALID_REQUEST)).rejects.toMatchObject({
      kind: 'unknown',
      retryable: false,
      message: 'Anthropic HTTP 400: Bad Request — invalid_request_error: Your credit balance is too low'
    });
  });

  it('still maps the status when the error body is not JSON', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 502,
      statusText: 'Bad Gateway',
      json: async () => {
        throw new SyntaxError('Unexpected token <');
      }
    });

    await expect(callAnthropic(VALID_REQUEST)).rejects.toMatchObject({
      kind: 'transient',
      retryable: true,
      message: 'Anthropic HTTP 502: Bad Gateway'
    });
  });

  it('throws transient LlmError on 500', async () => {
    mockFetch.mockResolvedValue(makeErrorResponse(500, 'Internal Server Error'));

    await expect(callAnthropic(VALID_REQUEST)).rejects.toMatchObject({
      kind: 'transient',
      provider: 'anthropic',
      retryable: true
    });
  });

  it('throws transient LlmError when fetch itself rejects (network error)', async () => {
    mockFetch.mockRejectedValue(new Error('Network timeout'));

    await expect(callAnthropic(VALID_REQUEST)).rejects.toMatchObject({
      kind: 'transient',
      provider: 'anthropic',
      retryable: true
    });
  });

  it('throws transient LlmError when response content is empty', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        content: [],
        usage: { input_tokens: 5, output_tokens: 0 },
        model: 'claude-sonnet-4-6-20251001'
      })
    });

    await expect(callAnthropic(VALID_REQUEST)).rejects.toMatchObject({
      kind: 'transient',
      provider: 'anthropic',
      retryable: true
    });
  });

  it('throws LlmError as instance of LlmError', async () => {
    mockFetch.mockResolvedValue(makeErrorResponse(429, 'Rate limited'));

    const err = await callAnthropic(VALID_REQUEST).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(LlmError);
  });

  it('does not include response_format in body (json mode is prompt-based)', async () => {
    mockFetch.mockResolvedValue(makeOkResponse('{}'));

    await callAnthropic({ ...VALID_REQUEST, jsonMode: true });

    const [, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(body['response_format']).toBeUndefined();
  });
});
