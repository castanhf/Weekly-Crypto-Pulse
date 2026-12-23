import { describe, expect, it } from 'vitest';

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore — no declaration file for .mjs; types are asserted below
import * as mod from './dependabot-stuck-issue.mjs';

type StuckPr = { number: number; title: string; ageDays: number; checkSummary: string };
type OpenIssue = { number: number; title: string; body?: string | null };
type Action = { type: string; number?: number; title?: string; body?: string; comment?: string };

const { STUCK_ISSUE_TITLE, buildStuckReport, planIssueAction } = mod as {
  STUCK_ISSUE_TITLE: string;
  buildStuckReport: (stuck: StuckPr[], now?: Date) => string;
  planIssueAction: (stuck: StuckPr[], issues: OpenIssue[], now?: Date) => Action;
};

const now = new Date('2026-12-28T09:00:00Z');
const pr = (number: number, title = `bump ${number}`): StuckPr => ({ number, title, ageDays: 8.04, checkSummary: '1 failing check(s)' });

describe('planIssueAction', () => {
  it('creates one issue with the fixed title when none is open', () => {
    const action = planIssueAction([pr(1)], [], now);
    expect(action).toMatchObject({ type: 'create', title: STUCK_ISSUE_TITLE });
    expect(action.body).toContain('| #1 `bump 1` | 8.0d | 1 failing check(s) |');
  });

  it('updates the open issue without a comment when the list has no new PR', () => {
    const existing = { number: 50, title: STUCK_ISSUE_TITLE, body: buildStuckReport([pr(1), pr(2)], now) };
    const action = planIssueAction([pr(2)], [existing], now);
    expect(action).toMatchObject({ type: 'update', number: 50 });
    expect(action.comment).toBeUndefined();
  });

  it('comments only about the newly stuck PRs', () => {
    const existing = { number: 50, title: STUCK_ISSUE_TITLE, body: buildStuckReport([pr(1)], now) };
    expect(planIssueAction([pr(1), pr(12)], [existing], now).comment).toBe('Newly stuck: #12.');
  });

  it('closes the issue when nothing is stuck, and does nothing without one', () => {
    expect(planIssueAction([], [{ number: 50, title: STUCK_ISSUE_TITLE }], now)).toMatchObject({ type: 'close', number: 50 });
    expect(planIssueAction([], [], now)).toEqual({ type: 'none' });
  });

  it('never touches the old dated issues', () => {
    const old = { number: 322, title: 'Dependabot: stuck PRs need attention (2026-12-15)' };
    expect(planIssueAction([], [old], now)).toEqual({ type: 'none' });
    expect(planIssueAction([pr(1)], [old], now).type).toBe('create');
  });
});

describe('buildStuckReport', () => {
  it('keeps package names from becoming mentions and pipes from breaking the table', () => {
    expect(buildStuckReport([pr(3, 'bump @types/node | x')], now)).toContain('| #3 `bump @types/node \\| x` |');
  });
});
