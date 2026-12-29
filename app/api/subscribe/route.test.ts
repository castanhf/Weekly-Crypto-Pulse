// @vitest-environment node
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { POST } from '@/app/api/subscribe/route';
import { ResendError, sendEmailOnce } from '@/lib/email/resend';
import { readSignupToken } from '@/lib/signup/signup-token';

vi.mock('@/lib/email/resend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/email/resend')>()),
  sendEmailOnce: vi.fn()
}));

const post = (body: unknown): Promise<Response> =>
  POST(new Request('http://localhost/api/subscribe', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }));

const lastEmail = (): Parameters<typeof sendEmailOnce>[0] => vi.mocked(sendEmailOnce).mock.lastCall![0];

beforeEach(() => {
  vi.stubEnv('SIGNUP_TOKEN_SECRET', 'a'.repeat(32));
  vi.mocked(sendEmailOnce).mockReset().mockResolvedValue(true);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('POST /api/subscribe', () => {
  test('emails a link that carries the signup', async () => {
    const response = await post({ email: ' Reader@Example.com ', daily: true, source: 'google.com' });
    expect(response.status).toBe(200);

    const { to, text, html } = lastEmail();
    expect(to).toBe('reader@example.com');
    const token = /\/subscribe\/confirm\?token=([\w-]+)/.exec(text)?.[1];
    expect(html).toContain(token);
    expect(readSignupToken(token)).toEqual({ email: 'reader@example.com', daily: true, source: 'google.com' });
  });

  test('uses one key per address and choice, so repeats are not sent', async () => {
    const keys: string[] = [];
    for (const body of [{ email: 'a@example.com' }, { email: 'A@example.com' }, { email: 'a@example.com', daily: true }, { email: 'b@example.com' }]) {
      await post(body);
      keys.push(lastEmail().idempotencyKey);
    }
    expect(keys[0]).toBe(keys[1]);
    expect(new Set(keys).size).toBe(3);
    expect(keys.join()).not.toContain('example.com');
  });

  test('gives the same answer when the email was already sent today', async () => {
    const first = await (await post({ email: 'a@example.com' })).json();
    vi.mocked(sendEmailOnce).mockResolvedValue(false);
    expect(await (await post({ email: 'a@example.com' })).json()).toEqual(first);
  });

  test('sends nothing when the hidden field is filled in', async () => {
    expect((await post({ email: 'a@example.com', topicRef: 'spam' })).status).toBe(200);
    expect(sendEmailOnce).not.toHaveBeenCalled();
  });

  test.each([
    { email: 'not-an-email' },
    { email: 'a@example.com,b@example.com' },
    { email: `${'a'.repeat(310)}@example.com` },
    { email: 42 },
    {},
    'null',
    'not-json'
  ])('answers 400 to %o', async (body) => {
    expect((await post(body)).status).toBe(400);
    expect(sendEmailOnce).not.toHaveBeenCalled();
  });

  test('answers 400 when Resend rejects the address', async () => {
    vi.mocked(sendEmailOnce).mockRejectedValue(new ResendError('bad address', 422));
    expect((await post({ email: 'a@example.com' })).status).toBe(400);
  });

  test('answers 500 without details when sending fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(sendEmailOnce).mockRejectedValue(new ResendError('Resend secret detail', 500));
    const response = await post({ email: 'a@example.com' });
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('detail');
  });
});
