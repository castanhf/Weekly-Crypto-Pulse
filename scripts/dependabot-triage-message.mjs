/**
 * Pure message builders for Dependabot triage (D-13).
 * Every Dependabot PR is held for operator review; nothing is auto-approved.
 * Exported so the triage runner and vitest tests share the same implementation.
 */

/** @typedef {import('./dependabot-classify.mjs').UpdateType} UpdateType */

/** Marker used to find the triage comment on re-runs (keep stable). */
export const TRIAGE_MARKER = '**Dependabot triage:**';

/** Login of the account that posts as GITHUB_TOKEN in Actions (REST API form). */
export const TRIAGE_AUTHOR = 'github-actions[bot]';

/**
 * Find the triage comment posted by a previous run.
 * Input is the REST API list (`GET /repos/{o}/{r}/issues/{n}/comments`), which
 * returns a numeric `id`. Only comments by the Actions bot count: in a public
 * repo anyone can post a comment containing the marker text.
 *
 * @param {Array<{ id: number; body?: string | null; user?: { login?: string } | null }>} comments
 * @returns {{ id: number } | undefined}
 */
export function findTriageComment(comments) {
  return (comments ?? []).find(
    (c) =>
      typeof c?.id === 'number' &&
      c.user?.login === TRIAGE_AUTHOR &&
      typeof c.body === 'string' &&
      c.body.includes(TRIAGE_MARKER)
  );
}

/** @type {Record<UpdateType, string>} */
const PLAIN_LANGUAGE = {
  patch: 'Small bug-fix update. Usually safe: check that CI is green, then merge.',
  minor: 'Adds features but should not break existing code. Check that CI is green and skim the release notes before merging.',
  major: 'May contain breaking changes. Read the changelog and test locally before merging.',
  unknown: 'Triage could not tell how big this update is (often a grouped update). Review each package listed before merging.',
};

/**
 * @param {UpdateType} updateType
 * @returns {string}
 */
export function plainLanguageFor(updateType) {
  return PLAIN_LANGUAGE[updateType] ?? PLAIN_LANGUAGE.unknown;
}

/**
 * Build the PR comment posted (or updated) on every triage run.
 *
 * @param {{ updateType: UpdateType; packageContext: string; riskSummary: string | null; riskFailureReason?: string }} input
 * @returns {string}
 */
export function buildHoldComment({ updateType, packageContext, riskSummary, riskFailureReason }) {
  const emoji = updateType === 'major' ? '🔴' : '⚠️';
  const lines = [
    `${emoji} ${TRIAGE_MARKER} held for operator review — **${updateType}** update.`,
    '',
    '**Technical:**',
    packageContext,
    '',
    `**In plain language:** ${plainLanguageFor(updateType)}`,
    '',
    'GitHub Actions never approves or merges dependency PRs (D-13). The operator reviews and merges manually.',
  ];
  if (riskSummary) {
    lines.push('', '---', `**Risk research (AI):** ${riskSummary}`);
  } else {
    lines.push('', '---', `**Risk research (AI):** unavailable — ${riskFailureReason ?? 'unknown reason'}.`);
  }
  return lines.join('\n');
}

/**
 * Build the operator email sent the first time a PR is held.
 *
 * @param {{ prNumber: string; title: string; updateType: UpdateType; packageContext: string; riskSummary: string | null; prUrl: string }} input
 * @returns {{ subject: string; text: string }}
 */
export function buildHoldEmail({ prNumber, title, updateType, packageContext, riskSummary, prUrl }) {
  return {
    subject: `[WCP] Dependabot PR #${prNumber} held for review (${updateType})`,
    text: [
      `Dependabot PR #${prNumber} is waiting for your review. Nothing was approved or merged.`,
      '',
      `Title: ${title}`,
      `Update type: ${updateType}`,
      '',
      'Packages:',
      packageContext,
      '',
      `In plain language: ${plainLanguageFor(updateType)}`,
      '',
      `Risk research (AI): ${riskSummary ?? 'unavailable'}`,
      '',
      `Review it here: ${prUrl}`,
    ].join('\n'),
  };
}
