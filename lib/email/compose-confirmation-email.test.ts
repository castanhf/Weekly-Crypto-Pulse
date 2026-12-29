import { expect, test } from 'vitest';

import { composeConfirmationEmail } from '@/lib/email/compose-confirmation-email';

const input = { confirmUrl: 'https://site.example/subscribe/confirm?token=abc', daily: false, linkHours: 48 };

test('has the link in both versions and says what was asked for', () => {
  const { html, text } = composeConfirmationEmail(input);
  for (const version of [html, text]) {
    expect(version).toContain(input.confirmUrl);
    expect(version).toContain('48 hours');
    expect(version).toContain('free weekly report');
  }
  expect(composeConfirmationEmail({ ...input, daily: true }).text).toContain('free weekly and daily reports');
});
