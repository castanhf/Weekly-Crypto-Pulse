import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

import { toSignupList, type SignupList } from '@/lib/signup/signup-list';
import { sanitizeSource } from '@/lib/signup/signup-source';

// The confirmation link carries the whole signup, encrypted, so nothing is stored before the
// person confirms and no address is readable in a URL, a log or an analytics report.

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;
const MIN_SECRET_LENGTH = 32;

export const SIGNUP_LINK_HOURS = 48;

export type Signup = Readonly<{ list: SignupList; email: string; daily: boolean; source: string }>;

const getKey = (): Buffer => {
  const secret = process.env.SIGNUP_TOKEN_SECRET?.trim() ?? '';
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`SIGNUP_TOKEN_SECRET must be set to at least ${MIN_SECRET_LENGTH} characters.`);
  }

  return createHash('sha256').update(secret).digest();
};

export const createSignupToken = ({ list, email, daily, source }: Signup, now: number = Date.now()): string => {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, getKey(), iv);
  const expiresAt = now + SIGNUP_LINK_HOURS * 60 * 60 * 1000;
  const encrypted = Buffer.concat([cipher.update(JSON.stringify({ list, email, daily, source, expiresAt }), 'utf8'), cipher.final()]);

  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64url');
};

/** Returns undefined for anything that is not a link we issued in the last 48 hours. */
export const readSignupToken = (token: unknown, now: number = Date.now()): Signup | undefined => {
  if (typeof token !== 'string' || token.length === 0) {
    return undefined;
  }

  const key = getKey();
  try {
    const bytes = Buffer.from(token, 'base64url');
    const decipher = createDecipheriv(ALGORITHM, key, bytes.subarray(0, IV_BYTES), { authTagLength: TAG_BYTES });
    decipher.setAuthTag(bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
    const decrypted = Buffer.concat([decipher.update(bytes.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]).toString('utf8');
    const { list, email, daily, source, expiresAt } = JSON.parse(decrypted) as Signup & { expiresAt: number };

    return expiresAt > now ? { list: toSignupList(list), email, daily, source: sanitizeSource(source) } : undefined;
  } catch {
    return undefined;
  }
};
