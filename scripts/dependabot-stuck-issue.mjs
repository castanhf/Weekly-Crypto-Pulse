/**
 * Pure helpers for the single "stuck Dependabot PRs" tracking issue (D-09).
 * Kept apart from dependabot-stuck-ci-watch.mjs so tests never call `gh`.
 *
 * @typedef {{ number: number; title: string; ageDays: number; checkSummary: string }} StuckPr
 * @typedef {{ number: number; title: string; body?: string | null }} OpenIssue
 * @typedef {{ type: 'none' }
 *   | { type: 'create'; title: string; body: string }
 *   | { type: 'update'; number: number; body: string; comment?: string }
 *   | { type: 'close'; number: number; comment: string }} IssueAction
 */

// Fixed title: the watch finds its own issue by exact match. The older weekly
// issues carry a date suffix, so they are never matched or touched.
export const STUCK_ISSUE_TITLE = 'Dependabot: stuck PRs need attention';

const MARKER = /<!-- stuck-prs: ([\d,]*) -->/;

// A code span keeps scoped package names (@types/node) from becoming mentions.
/** @param {string} title */
const codeSpan = (title) => `\`${title.replace(/`/g, "'").replace(/\|/g, '\\|')}\``;

/** @param {StuckPr[]} stuck @param {Date} [now] */
export function buildStuckReport(stuck, now = new Date()) {
  return [
    `## Stuck Dependabot PRs (${stuck.length})`,
    '',
    '| PR | Age | Status |',
    '|---|---|---|',
    ...stuck.map((pr) => `| #${pr.number} ${codeSpan(pr.title)} | ${pr.ageDays.toFixed(1)}d | ${pr.checkSummary} |`),
    '',
    `_Last checked ${now.toISOString().slice(0, 10)} by dependabot-stuck-ci-watch. This issue is updated every week and closes itself when no PR is stuck._`,
    '',
    `<!-- stuck-prs: ${stuck.map((pr) => pr.number).join(',')} -->`,
  ].join('\n');
}

/**
 * Decide what to do with the tracking issue. Editing a body notifies nobody,
 * so PRs that were not listed before also get a comment.
 *
 * @param {StuckPr[]} stuck
 * @param {OpenIssue[]} openIssues
 * @param {Date} [now]
 * @returns {IssueAction}
 */
export function planIssueAction(stuck, openIssues, now = new Date()) {
  const existing = openIssues
    .filter((issue) => issue.title === STUCK_ISSUE_TITLE)
    .sort((a, b) => a.number - b.number)[0];

  if (stuck.length === 0) {
    return existing
      ? { type: 'close', number: existing.number, comment: 'No stuck Dependabot PRs left. Closing.' }
      : { type: 'none' };
  }

  const body = buildStuckReport(stuck, now);
  if (!existing) return { type: 'create', title: STUCK_ISSUE_TITLE, body };

  const known = new Set((existing.body?.match(MARKER)?.[1] ?? '').split(',').filter(Boolean).map(Number));
  const added = stuck.filter((pr) => !known.has(pr.number));
  return {
    type: 'update',
    number: existing.number,
    body,
    ...(added.length > 0 ? { comment: `Newly stuck: ${added.map((pr) => `#${pr.number}`).join(', ')}.` } : {}),
  };
}
