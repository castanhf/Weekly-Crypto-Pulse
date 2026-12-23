#!/usr/bin/env node
/**
 * Dependabot stuck-CI watch.
 *
 * Lists open Dependabot PRs that have been open for more than STUCK_DAYS
 * (default 7) with failing or missing CI checks, and keeps one tracking issue
 * up to date: created when a PR gets stuck, updated every run, closed when none
 * is left. A non-zero exit always means the watch itself broke.
 *
 * Requires: GH_TOKEN with issues: write, gh CLI.
 * Optional env: STUCK_DAYS (default 7), DRY_RUN=1 (print the action, change nothing).
 */

import { execFileSync, execSync } from 'node:child_process';

import { planIssueAction } from './dependabot-stuck-issue.mjs';

const STUCK_DAYS = Number(process.env.STUCK_DAYS ?? 7);
const NOW = Date.now();
const MS_PER_DAY = 86_400_000;

/** @param {string} cmd */
const run = (cmd) => execSync(cmd, { encoding: 'utf8' }).trim();

/** @param {string} cmd @returns {unknown} */
const runJson = (cmd) => JSON.parse(run(cmd));

/**
 * @typedef {{ number: number; title: string; createdAt: string; headRefOid: string }} PrSummary
 * @typedef {{ name: string; conclusion: string | null; status: string }} CheckRun
 */

const prs = /** @type {PrSummary[]} */ (
  runJson(`gh pr list --author "app/dependabot" --state open --json number,title,createdAt,headRefOid --limit 50`)
);

console.log(`[watch] Found ${prs.length} open Dependabot PR(s). Checking for stuck CIs…`);

/** @type {import('./dependabot-stuck-issue.mjs').StuckPr[]} */
const stuck = [];

for (const pr of prs) {
  const ageDays = (NOW - new Date(pr.createdAt).getTime()) / MS_PER_DAY;

  if (ageDays < STUCK_DAYS) {
    console.log(`  PR #${pr.number} — ${ageDays.toFixed(1)}d old, not yet stuck.`);
    continue;
  }

  // Fetch check runs for the latest commit on this PR's head.
  let checkSummary = 'no checks';
  try {
    const checksPayload = /** @type {{ checkRuns: CheckRun[] }} */ (
      runJson(`gh api /repos/{owner}/{repo}/commits/${pr.headRefOid}/check-runs --jq '{checkRuns:[.check_runs[]|{name:.name,status:.status,conclusion:.conclusion}]}'`)
    );
    const checks = checksPayload.checkRuns ?? [];
    if (checks.length === 0) {
      checkSummary = 'no checks';
    } else {
      const failing = checks.filter((c) => c.conclusion === 'failure' || c.conclusion === 'timed_out');
      const pending = checks.filter((c) => c.status === 'in_progress' || c.status === 'queued');
      if (failing.length > 0) checkSummary = `${failing.length} failing check(s)`;
      else if (pending.length > 0) checkSummary = `${pending.length} pending check(s)`;
      else checkSummary = 'all checks passed';
    }
  } catch (err) {
    checkSummary = `check fetch error: ${err instanceof Error ? err.message : String(err)}`;
  }

  // Flag as stuck if checks are not all passing (or if there are no checks after STUCK_DAYS).
  const isStuck = checkSummary !== 'all checks passed';
  console.log(`  PR #${pr.number} — ${ageDays.toFixed(1)}d old, ${checkSummary}${isStuck ? ' → STUCK' : ''}`);

  if (isStuck) {
    stuck.push({ number: pr.number, title: pr.title, ageDays, checkSummary });
  }
}

// Only issues opened by this workflow's token count: anyone can open an issue
// with the same title in a public repository.
const openIssues = /** @type {import('./dependabot-stuck-issue.mjs').OpenIssue[]} */ (
  runJson('gh issue list --state open --author "app/github-actions" --label dependabot-review-needed --json number,title,body --limit 100')
);

const action = planIssueAction(stuck, openIssues);
console.log(`[watch] ${stuck.length} stuck PR(s). Issue action: ${action.type}${'number' in action ? ` #${action.number}` : ''}`);
if ('body' in action) console.log(`\n${action.body}\n`);

/** @param {string[]} args @param {string} [input] */
const gh = (args, input) => execFileSync('gh', args, { encoding: 'utf8', input, stdio: ['pipe', 'inherit', 'inherit'] });

if (process.env.DRY_RUN === '1') {
  console.log('[watch] DRY_RUN — nothing changed.');
} else if (action.type === 'create') {
  gh(['issue', 'create', '--title', action.title, '--label', 'dependabot-review-needed', '--body-file', '-'], action.body);
} else if (action.type === 'update') {
  gh(['issue', 'edit', String(action.number), '--body-file', '-'], action.body);
  if (action.comment) gh(['issue', 'comment', String(action.number), '--body', action.comment]);
} else if (action.type === 'close') {
  gh(['issue', 'close', String(action.number), '--comment', action.comment]);
}
