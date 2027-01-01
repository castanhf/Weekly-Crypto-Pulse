import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
  addConfirmedSubscriber,
  ensureContact,
  ensureSegment,
  listSignups,
  sendBroadcastOnce,
  sendEmailOnce,
  type BroadcastInput
} from '@/lib/email/resend';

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

describe('sendEmailOnce', () => {
  const email = { to: 'a@example.com', from: 'b@example.com', subject: 'S', html: 'H', text: 'T', idempotencyKey: 'key' };

  test('sends with the idempotency key', async () => {
    const fetchMock = vi.fn(async () => new Response('{"id":"e1"}'));
    vi.stubGlobal('fetch', fetchMock);
    await expect(sendEmailOnce(email)).resolves.toBe(true);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.headers).toMatchObject({ 'Idempotency-Key': 'key' });
    expect(JSON.parse(init.body as string)).toEqual({ to: ['a@example.com'], from: 'b@example.com', subject: 'S', html: 'H', text: 'T' });
  });

  test('reports a repeated key as not sent', async () => {
    mockApi(() => ({ status: 409, body: { message: 'key already used' } }));
    await expect(sendEmailOnce(email)).resolves.toBe(false);
  });

  test('fails at once when the daily quota is spent', async () => {
    mockApi(() => ({ status: 429, headers: { 'retry-after': '3600' }, body: { message: 'daily quota' } }));
    await expect(sendEmailOnce(email)).rejects.toMatchObject({ status: 429 });
    expect(calls).toHaveLength(1);
  });
});

describe('addConfirmedSubscriber', () => {
  const reply = (existing?: { unsubscribed: boolean }) => (call: Call): Reply => {
    if (call.path.startsWith('/segments?')) return list([{ id: 'seg', name: 'Newsletter' }, { id: 'wait', name: 'Pro waitlist' }]);
    if (call.path.startsWith('/topics?')) return list([{ id: 'daily', name: 'Daily email' }]);
    if (call.path.startsWith('/contact-properties?')) return list([]);
    if (call.method === 'GET') return existing ? { body: { id: 'c1', ...existing } } : { status: 404 };
    return { body: { id: 'c1' } };
  };
  const writes = (): string[] => calls.filter((c) => c.method !== 'GET').map((c) => `${c.method} ${c.path}`);

  test('creates a new contact with its source, list and daily choice', async () => {
    mockApi(reply());
    await addConfirmedSubscriber({ list: 'newsletter', email: 'a@example.com', daily: true, source: 'x' });
    expect(writes()).toEqual(['POST /contact-properties', 'POST /contacts']);
    expect(calls.at(-1)?.body).toEqual({
      email: 'a@example.com',
      unsubscribed: false,
      properties: { signup_source: 'x' },
      segments: [{ id: 'seg' }],
      topics: [{ id: 'daily', subscription: 'opt_in' }]
    });
  });

  test('subscribes again somebody who had left and confirmed a new request', async () => {
    mockApi(reply({ unsubscribed: true }));
    await addConfirmedSubscriber({ list: 'newsletter', email: 'a@example.com', daily: false, source: 'x' });
    expect(writes()).toEqual(['DELETE /contacts/c1/segments/wait', 'PATCH /contacts/c1', 'POST /contacts/c1/segments/seg']);
    expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({ unsubscribed: false });
  });

  test('puts a newsletter reader on the waitlist without touching the newsletter', async () => {
    mockApi(reply({ unsubscribed: false }));
    await addConfirmedSubscriber({ list: 'waitlist', email: 'a@example.com', daily: false, source: 'x' });
    expect(writes()).toEqual(['POST /contacts/c1/segments/wait']);
  });

  test('does not restart the newsletter for somebody who left it and joins the waitlist', async () => {
    mockApi(reply({ unsubscribed: true }));
    await addConfirmedSubscriber({ list: 'waitlist', email: 'a@example.com', daily: false, source: 'x' });
    expect(writes()).toEqual(['DELETE /contacts/c1/segments/seg', 'PATCH /contacts/c1', 'POST /contacts/c1/segments/wait']);
  });

  test('carries on when the person was not on the other list, but stops on other errors', async () => {
    const failDelete = (status: number) => (call: Call): Reply => (call.method === 'DELETE' ? { status } : reply({ unsubscribed: true })(call));
    const join = () => addConfirmedSubscriber({ list: 'waitlist', email: 'a@example.com', daily: false, source: 'x' });

    mockApi(failDelete(404));
    await join();
    expect(writes()).toContain('PATCH /contacts/c1');

    calls = [];
    mockApi(failDelete(500));
    await expect(join()).rejects.toThrow('500');
    expect(writes()).not.toContain('PATCH /contacts/c1');
  });
});

describe('listSignups', () => {
  test('reads the source of every contact on the list, page by page', async () => {
    mockApi(({ path }) => {
      if (path.startsWith('/segments')) return list([{ id: 'seg-w', name: 'Pro waitlist' }]);
      if (path.startsWith('/contacts?')) return path.includes('after=') ? list([{ id: 'c2' }]) : list([{ id: 'c1' }], true);
      const contact = { created_at: '2026-12-31 10:00:00+00', unsubscribed: false };
      return { body: path === '/contacts/c1' ? { ...contact, properties: { signup_source: { type: 'string', value: 'x' } } } : contact };
    });

    const signups = await listSignups('waitlist');
    expect(signups.map(({ source }) => source)).toEqual(['x', 'unknown']);
    expect(calls.some(({ path }) => path.includes('segment_id=seg-w') && path.includes('after=c1'))).toBe(true);
  });

  test('is empty, and creates nothing, before anybody has joined', async () => {
    mockApi(() => list([]));
    expect(await listSignups('waitlist')).toEqual([]);
    expect(calls.every(({ method }) => method === 'GET')).toBe(true);
  });
});
