import { expect, test } from 'vitest';

import { composeConfirmationEmail } from '@/lib/email/compose-confirmation-email';

const input = { confirmUrl: 'https://site.example/subscribe/confirm?token=abc', list: 'newsletter', daily: false, linkHours: 48 } as const;

test('has the link in both versions and says what was asked for', () => {
  const { html, text } = composeConfirmationEmail(input);
  for (const version of [html, text]) {
    expect(version).toContain(input.confirmUrl);
    expect(version).toContain('48 hours');
    expect(version).toContain('free weekly report');
  }
  expect(composeConfirmationEmail({ ...input, daily: true }).text).toContain('free weekly and daily reports');
});

test('talks about Pro, not the newsletter, to somebody joining the waitlist', () => {
  const { text } = composeConfirmationEmail({ ...input, list: 'waitlist' });
  expect(text).toContain('Pro waitlist');
  expect(text).not.toMatch(/weekly report|newsletter/);
});

test('gives each list its own subject, so the two emails can be told apart', () => {
  expect(composeConfirmationEmail({ ...input, list: 'waitlist' }).subject).not.toBe(composeConfirmationEmail(input).subject);
});
