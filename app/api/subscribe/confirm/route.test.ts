// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { POST } from '@/app/api/subscribe/confirm/route';
import { addConfirmedSubscriber } from '@/lib/email/resend';
import { createSignupToken } from '@/lib/signup/signup-token';

vi.mock('@/lib/email/resend', () => ({ addConfirmedSubscriber: vi.fn() }));

const signup = { email: 'reader@example.com', daily: false, source: 'direct' };

const confirm = async (token?: string): Promise<string | null> => {
  const body = new URLSearchParams(token === undefined ? {} : { token });
  const response = await POST(new Request('http://localhost/api/subscribe/confirm', { method: 'POST', body }));
  expect(response.status).toBe(303);
  return response.headers.get('Location');
};

beforeEach(() => {
  vi.stubEnv('SIGNUP_TOKEN_SECRET', 'a'.repeat(32));
  vi.mocked(addConfirmedSubscriber).mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

test('adds the subscriber and shows the success page', async () => {
  expect(await confirm(createSignupToken(signup))).toBe('/subscribe/confirmed');
  expect(addConfirmedSubscriber).toHaveBeenCalledExactlyOnceWith(signup);
});

test.each([undefined, 'forged', createExpired()])('adds nobody for a link that is not valid', async (token) => {
  expect(await confirm(typeof token === 'function' ? token() : token)).toBe('/subscribe/confirm');
  expect(addConfirmedSubscriber).not.toHaveBeenCalled();
});

test('lets the person try again when Resend fails', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.mocked(addConfirmedSubscriber).mockRejectedValue(new Error('down'));
  const token = createSignupToken(signup);
  expect(await confirm(token)).toBe(`/subscribe/confirm?token=${token}&failed=1`);
});

function createExpired(): () => string {
  return () => createSignupToken(signup, 0);
}
