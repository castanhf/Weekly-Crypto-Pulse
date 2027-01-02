import { expect, test } from 'vitest';

import { composeWeeklyNumbersEmail } from '@/lib/operations/weekly-numbers';

const period = { since: new Date('2026-12-28T09:00:00Z'), until: new Date('2027-01-04T09:00:00Z') };
const signup = (source: string, createdAt: string, unsubscribed = false) => ({ source, createdAt, unsubscribed });

test('counts active readers, and sources only for new ones', () => {
  const { subject, text } = composeWeeklyNumbersEmail({
    ...period,
    newsletter: [
      signup('google.com', '2026-12-29 10:00:00.000+00'),
      signup('x', '2026-12-30 10:00:00.000+00'),
      signup('x', '2026-12-31 10:00:00.000+00'),
      signup('old-source', '2026-11-01 10:00:00.000+00'),
      signup('old-source', '2026-11-02 10:00:00.000+00', true)
    ],
    waitlist: [],
    editions: [
      { kind: 'daily', date: '2026-12-30', costUsd: 0.08, rounds: 1, approved: true, placeholder: false },
      { kind: 'daily', date: '2026-12-31', costUsd: 0.3, rounds: 5, approved: false, placeholder: false }
    ]
  });

  expect(subject).toBe('[WCP] Weekly numbers: 4 readers, $0.38');
  expect(text).toContain('- Newsletter: 4 (+3 new)');
  expect(text).toMatch(/- x: 2\n- google\.com: 1/);
  expect(text).not.toContain('old-source');
  expect(text).toContain('Nobody new this week.');
  expect(text).toContain('- 2026-12-30 daily: $0.08, 1 round\n');
  expect(text).toContain('5 rounds, NOT approved by the editor');
});

test('escapes sources, which visitors can choose', () => {
  const { html } = composeWeeklyNumbersEmail({ ...period, newsletter: [signup('<b>x', '2026-12-29 10:00:00.000+00')], waitlist: [], editions: [] });
  expect(html).toContain('&lt;b&gt;x');
});
