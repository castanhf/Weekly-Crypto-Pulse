import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { ensureContact, ensureSegment, sendBroadcastOnce, type BroadcastInput } from '@/lib/email/resend';

type Call = Readonly<{ method: string; path: string; body: unknown }>;
type Reply = Readonly<{ status?: number; body?: unknown; headers?: Record<string, string> }>;

let calls: Call[];

const mockApi = (reply: (call: Call, callNumber: number) => Reply): void => {
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const call = {
      method: init.method ?? 'GET',
      path: url.replace('https://api.resend.com', ''),
      body: init.body ? (JSON.parse(init.body as string) as unknown) : undefined
    };
    calls.push(call);
    const { status = 200, body = {}, headers = {} } = reply(call, calls.length);
    return new Response(JSON.stringify(body), { status, headers });
  });
};

const list = (data: unknown[], hasMore = false): Reply => ({ body: { object: 'list', has_more: hasMore, data } });

const broadcast: BroadcastInput = {
  name: 'weekly-2026-12-28',
  segmentId: 'seg',
  from: 'Crypto Pulse <hello@example.com>',
  subject: 'Subject',
  html: '<a href="{{{RESEND_UNSUBSCRIBE_URL}}}">Unsubscribe</a>',
  text: 'Unsubscribe: {{{RESEND_UNSUBSCRIBE_URL}}}'
};

beforeEach(() => {
  calls = [];
  vi.stubEnv('RESEND_API_KEY', 'test-key');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('sendBroadcastOnce', () => {
  test('creates a draft and sends it when the name is new', async () => {
    mockApi((call) => (call.method === 'GET' ? list([]) : { body: { id: 'new' } }));
    await expect(sendBroadcastOnce(broadcast)).resolves.toEqual({ id: 'new', outcome: 'sent' });
    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual(['GET /broadcasts?limit=100', 'POST /broadcasts', 'POST /broadcasts/new/send']);
  });

  test.each(['sent', 'queued', 'sending', 'an-unknown-status'])('sends nothing when the name exists with status "%s"', async (status) => {
    mockApi(() => list([{ id: 'old', name: broadcast.name, status }]));
    await expect(sendBroadcastOnce(broadcast)).resolves.toEqual({ id: 'old', outcome: 'already-sent' });
    expect(calls.every((c) => c.method === 'GET')).toBe(true);
  });

  test('sends the draft a failed run left behind instead of creating another', async () => {
    mockApi((call) => (call.method === 'GET' ? list([{ id: 'draft', name: broadcast.name, status: 'draft' }]) : { body: { id: 'draft' } }));
    await expect(sendBroadcastOnce(broadcast)).resolves.toEqual({ id: 'draft', outcome: 'sent' });
    expect(calls.filter((c) => c.method === 'POST').map((c) => c.path)).toEqual(['/broadcasts/draft/send']);
  });

  test('looks for the name on every page', async () => {
    mockApi((call) =>
      call.path.includes('after=p1') ? list([{ id: 'old', name: broadcast.name, status: 'sent' }]) : list([{ id: 'p1', name: 'other', status: 'sent' }], true)
    );
    await expect(sendBroadcastOnce(broadcast)).resolves.toMatchObject({ outcome: 'already-sent' });
  });

  test('refuses a broadcast without an unsubscribe link', async () => {
    mockApi(() => list([]));
    await expect(sendBroadcastOnce({ ...broadcast, text: 'none' })).rejects.toThrow(/unsubscribe/i);
    expect(calls).toHaveLength(0);
  });
});

describe('ensureContact', () => {
  test('does not re-subscribe a contact who unsubscribed', async () => {
    mockApi(() => ({ body: { id: 'c1', unsubscribed: true } }));
    await expect(ensureContact('a@example.com', 'seg', ['topic'])).resolves.toMatchObject({ unsubscribed: true });
    expect(JSON.stringify(calls)).not.toContain('"unsubscribed"');
  });

  test('creates a contact that does not exist yet', async () => {
    mockApi((call) => (call.method === 'GET' ? { status: 404, body: { message: 'Contact not found' } } : { body: { id: 'c2' } }));
    await expect(ensureContact('a@example.com', 'seg', [])).resolves.toEqual({ id: 'c2', unsubscribed: false });
    expect(calls.map((c) => c.path)).toEqual(['/contacts/a%40example.com', '/contacts', '/contacts/c2/segments/seg']);
  });
});

describe('request handling', () => {
  test('retries when rate limited', async () => {
    mockApi((_call, n) => (n === 1 ? { status: 429, headers: { 'retry-after': '0.001' } } : list([{ id: 's', name: 'Weekly' }])));
    await expect(ensureSegment('Weekly')).resolves.toBe('s');
    expect(calls).toHaveLength(2);
  });

  test('reports the API message without the key', async () => {
    mockApi(() => ({ status: 401, body: { message: 'This API key is restricted' } }));
    const error = await ensureSegment('Weekly').catch((e: unknown) => e as Error);
    expect(String(error)).toContain('This API key is restricted');
    expect(String(error)).not.toContain('test-key');
  });
});
