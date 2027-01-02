import { createHash } from 'node:crypto';

import { composeConfirmationEmail } from '@/lib/email/compose-confirmation-email';
import { ResendError, sendEmailOnce } from '@/lib/email/resend';
import { toAbsoluteUrl } from '@/lib/seo';
import { toSignupList } from '@/lib/signup/signup-list';
import { sanitizeSource } from '@/lib/signup/signup-source';
import { SIGNUP_LINK_HOURS, createSignupToken } from '@/lib/signup/signup-token';
import { EMAIL_FROM } from '@/lib/site';

// RFC 5321 maximum total email address length.
// Checked before the regex to bound input size and prevent ReDoS.
const MAX_EMAIL_LENGTH = 320;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Somebody whose email got lost can ask again soon, and nobody can flood another person's inbox.
const RESEND_AFTER_MS = 10 * 60 * 1000;

const invalid = (error: string): Response => Response.json({ error }, { status: 400 });

/**
 * Emails a confirmation link. Nothing is stored here, and the answer never says whether
 * the address is already subscribed. Repeated requests per IP are limited in the Vercel Firewall.
 */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return invalid('Invalid request body');
  }

  if (typeof body !== 'object' || body === null) {
    return invalid('Invalid request body');
  }

  const { email: rawEmail, list: rawList, daily: rawDaily, source, topicRef } = body as Record<string, unknown>;

  // A field people cannot see. Only bots fill it in, and they are told it worked.
  if (topicRef) {
    return Response.json({ success: true });
  }

  if (typeof rawEmail !== 'string' || rawEmail.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(rawEmail.trim())) {
    return invalid('Invalid email');
  }

  const email = rawEmail.trim().toLowerCase();
  const list = toSignupList(rawList);
  const daily = list === 'newsletter' && rawDaily === true;

  try {
    const token = createSignupToken({ list, email, daily, source: sanitizeSource(source) });
    const { subject, html, text } = composeConfirmationEmail({
      confirmUrl: toAbsoluteUrl(`/subscribe/confirm/${token}`),
      list,
      daily,
      linkHours: SIGNUP_LINK_HOURS
    });

    const period = Math.floor(Date.now() / RESEND_AFTER_MS);
    const sent = await sendEmailOnce({
      to: email,
      from: EMAIL_FROM,
      subject,
      html,
      text,
      idempotencyKey: `signup-${createHash('sha256').update(`${email}|${list}|${daily}|${period}`).digest('hex')}`
    });

    return Response.json({ success: true, alreadySent: !sent });
  } catch (error) {
    if (error instanceof ResendError && error.status === 422) {
      return invalid('Invalid email');
    }

    console.error('Signup email failed:', error instanceof Error ? error.message : error);
    return Response.json({ error: 'Signup failed' }, { status: 500 });
  }
}
