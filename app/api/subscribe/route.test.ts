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
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('POST /api/subscribe', () => {
  test('emails a link that carries the signup', async () => {
    const response = await post({ email: ' Reader@Example.com ', daily: true, source: 'google.com' });
    expect(response.status).toBe(200);

    const { to, text, html } = lastEmail();
    expect(to).toBe('reader@example.com');
    const token = /\/subscribe\/confirm\/([\w-]+)/.exec(text)?.[1];
    expect(html).toContain(token);
    expect(readSignupToken(token)).toEqual({ list: 'newsletter', email: 'reader@example.com', daily: true, source: 'google.com' });
  });

  test('keeps a waitlist request apart from a newsletter one', async () => {
    await post({ email: 'a@example.com' });
    const newsletterKey = lastEmail().idempotencyKey;
    await post({ email: 'a@example.com', list: 'waitlist', daily: true });
    const { text, idempotencyKey } = lastEmail();
    expect(idempotencyKey).not.toBe(newsletterKey);
    expect(readSignupToken(/confirm\/([\w-]+)/.exec(text)?.[1])).toEqual({ list: 'waitlist', email: 'a@example.com', daily: false, source: 'direct' });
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

  test('says when a link was sent minutes ago, and allows a new one after 10 minutes', async () => {
    vi.useFakeTimers({ now: 0 });
    await post({ email: 'a@example.com' });
    const { idempotencyKey } = lastEmail();

    vi.setSystemTime(9 * 60 * 1000);
    vi.mocked(sendEmailOnce).mockResolvedValue(false);
    expect(await (await post({ email: 'a@example.com' })).json()).toEqual({ success: true, alreadySent: true });
    expect(lastEmail().idempotencyKey).toBe(idempotencyKey);

    vi.setSystemTime(10 * 60 * 1000);
    await post({ email: 'a@example.com' });
    expect(lastEmail().idempotencyKey).not.toBe(idempotencyKey);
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
