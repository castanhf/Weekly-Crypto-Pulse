// @vitest-environment node
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { createSignupToken, readSignupToken } from '@/lib/signup/signup-token';

const signup = { list: 'waitlist', email: 'reader@example.com', daily: true, source: 'x' } as const;
const HOUR = 60 * 60 * 1000;

beforeEach(() => {
  vi.stubEnv('SIGNUP_TOKEN_SECRET', 'a'.repeat(32));
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('signup token', () => {
  test('gives back the signup until it expires', () => {
    const token = createSignupToken(signup, 0);
    expect(readSignupToken(token, 47 * HOUR)).toEqual(signup);
    expect(readSignupToken(token, 48 * HOUR)).toBeUndefined();
  });

  test('does not show the address', () => {
    const token = createSignupToken(signup);
    expect(token).toMatch(/^[\w-]+$/);
    expect(Buffer.from(token, 'base64url').toString('latin1')).not.toContain('reader');
  });

  test('rejects a changed link anywhere in the token', () => {
    const bytes = Buffer.from(createSignupToken(signup), 'base64url');
    for (let i = 0; i < bytes.length; i++) {
      const changed = Buffer.from(bytes);
      changed[i] = (changed[i] ?? 0) ^ 1;
      expect(readSignupToken(changed.toString('base64url'))).toBeUndefined();
    }
  });

  test('rejects a link made with another secret', () => {
    const token = createSignupToken(signup);
    vi.stubEnv('SIGNUP_TOKEN_SECRET', 'b'.repeat(32));
    expect(readSignupToken(token)).toBeUndefined();
  });

  test.each([undefined, null, '', 'abc', '%%%', ['a', 'b'], 'A'.repeat(38)])('rejects %o', (token) => {
    expect(readSignupToken(token)).toBeUndefined();
  });

  test('refuses to work with a missing or short secret', () => {
    vi.stubEnv('SIGNUP_TOKEN_SECRET', 'short');
    expect(() => createSignupToken(signup)).toThrow(/SIGNUP_TOKEN_SECRET/);
    expect(() => readSignupToken('abc')).toThrow(/SIGNUP_TOKEN_SECRET/);
  });
});
