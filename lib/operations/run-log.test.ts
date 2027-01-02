import { expect, test } from 'vitest';

import { readEditionRuns } from '@/lib/operations/run-log';

const usage = (requestId: string, model = 'claude-sonnet-4-6', inputTokens = 1_000_000, outputTokens = 0): string =>
  `run\tRun daily pipeline\t2027-01-01T06:57:45.4Z ${JSON.stringify({ requestId, provider: 'anthropic', event: 'usage', model, inputTokens, outputTokens })}`;

test('adds up the cost and finds the last editor round and the approval of a daily', () => {
  const logs = [
    usage('daily-input-2026-12-31', 'claude-haiku-4-5', 1_000_000, 100_000),
    usage('daily-report-2026-12-31'),
    usage('daily-review-2026-12-31-r1'),
    usage('daily-report-correction-2026-12-31'),
    usage('daily-review-2026-12-31-r2'),
    'run\tRun daily pipeline\t2027-01-01T06:58:23Z [daily-review] APPROVED: 2026-12-31'
  ].join('\n');

  expect(readEditionRuns(logs)).toEqual([
    { kind: 'daily', date: '2026-12-31', costUsd: 13.5, rounds: 2, approved: true, placeholder: false }
  ]);
});

test('shows a daily the editor never approved', () => {
  expect(readEditionRuns(usage('daily-review-2026-12-31-r4'))).toMatchObject([{ rounds: 4, approved: false }]);
});

test('reads weekly reports, and keeps editions apart and in order', () => {
  const logs = [usage('weekly-2026-12-28T06:00:00.000Z'), usage('daily-input-2026-12-27')].join('\n');
  expect(readEditionRuns(logs).map(({ date, kind, rounds }) => [date, kind, rounds])).toEqual([
    ['2026-12-27', 'daily', 0],
    ['2026-12-28', 'weekly', 0]
  ]);
});

test('lists a placeholder day even when no model was called', () => {
  const logs = 'x\ty\tz [daily-placeholder] Generating placeholder artifact for 2026-12-30…';
  expect(readEditionRuns(logs)).toMatchObject([{ date: '2026-12-30', costUsd: 0, placeholder: true }]);
});

test('ignores other calls, and refuses a model without a price', () => {
  expect(readEditionRuns(usage('smoke-test'))).toEqual([]);
  expect(() => readEditionRuns(usage('daily-input-2026-12-31', 'claude-new'))).toThrow(/No price for model "claude-new"/);
});
