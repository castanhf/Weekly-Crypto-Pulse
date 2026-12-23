#!/usr/bin/env node
/**
 * Dependabot PR triage.
 *
 * Reads PR_NUMBER from env, classifies the update, applies a label,
 * obtains an optional AI risk-research summary, and holds the PR for
 * operator review with a technical + plain-language comment.
 *
 * D-13: GitHub Actions never approves or merges PRs. Every Dependabot PR is
 * held; the operator is emailed the first time a PR is triaged (re-runs on
 * `synchronize` only update the comment, so there is one email per PR).
 *
 * Requires: GITHUB_TOKEN (via GH_TOKEN), gh CLI, nodemailer (installed
 * via the workflow's "Install triage dependencies" step). Secrets must be
 * set as Dependabot secrets: Actions secrets are not passed to runs that
 * Dependabot triggers.
 */

import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { classifyUpdate } from './dependabot-classify.mjs';
import { buildHoldComment, buildHoldEmail, extractRiskSummary, findTriageComment } from './dependabot-triage-message.mjs';

const PR_NUMBER = process.env.PR_NUMBER;
if (!PR_NUMBER) {
  console.error('[triage] PR_NUMBER env var is required');
  process.exit(1);
}

// Derived from GITHUB_REPOSITORY (auto-set in Actions) or gh CLI fallback.
const REPO = process.env.GITHUB_REPOSITORY ?? run('gh repo view --json nameWithOwner --jq .nameWithOwner');
const [REPO_OWNER, REPO_NAME] = REPO.split('/');

/** @param {string} cmd */
function run(cmd) { return execSync(cmd, { encoding: 'utf8' }).trim(); }

/** @param {string} cmd @returns {unknown} */
function runJson(cmd) { return JSON.parse(run(cmd)); }

/**
 * Write JSON payload to a temp file and pipe it to a gh api call.
 * Used to avoid shell-escaping issues with multiline comment bodies.
 *
 * @param {string} method
 * @param {string} endpoint
 * @param {Record<string, unknown>} payload
 */
function ghApiJson(method, endpoint, payload) {
  const file = join(tmpdir(), `triage-${PR_NUMBER}-${Date.now()}.json`);
  writeFileSync(file, JSON.stringify(payload));
  return run(`gh api --method ${method} ${endpoint} --input ${file}`);
}

/**
 * Post a new comment or update the existing triage comment in-place.
 * Idempotent: on repeated triage runs (reopened / synchronize) the comment
 * is edited rather than a new one appended.
 *
 * @param {{ id: number } | undefined} existingComment  REST API comment (numeric id)
 * @param {string} body
 */
function postOrUpdateTriageComment(existingComment, body) {
  if (existingComment) {
    ghApiJson(
      'PATCH',
      `/repos/${REPO_OWNER}/${REPO_NAME}/issues/comments/${existingComment.id}`,
      { body }
    );
    console.log('[triage] Updated existing triage comment.');
  } else {
    ghApiJson(
      'POST',
      `/repos/${REPO_OWNER}/${REPO_NAME}/issues/${PR_NUMBER}/comments`,
      { body }
    );
    console.log('[triage] Posted new triage comment.');
  }
}

/**
 * Build a human-readable description of what packages are being updated.
 *
 * @param {string} title
 * @param {string} body
 * @returns {string}
 */
function buildPackageContext(title, body) {
  const lines = [...body.matchAll(/Updates?\s+`([^`]+)`\s+from\s+(\S+)\s+to\s+(\S+)/g)]
    .map((m) => `- ${m[1]}: ${m[2]} → ${m[3]}`);
  return lines.length > 0 ? lines.join('\n') : title;
}

/**
 * Call the Anthropic Messages API for a risk assessment.
 * Returns assessment text on success, null on any failure.
 * Tries web_search_20250305 beta first; falls back to plain training knowledge.
 *
 * @param {string} packageContext
 * @param {string} updateType
 * @returns {Promise<string|null>}
 */
async function researchRisk(packageContext, updateType) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.log('[triage] ANTHROPIC_API_KEY not set.');
    return null;
  }

  const prompt = [
    'You are a dependency risk analyst for a Next.js crypto news website (no user auth, no database, Stripe payments, Vercel deployment).',
    '',
    `Update type: **${updateType}**`,
    'Packages being updated:',
    packageContext,
    '',
    'Provide a risk assessment in exactly two sentences:',
    '1. **Technical:** what changed (breaking changes, new APIs, security fixes, deprecations)',
    '2. **Plain-English:** what this means for the operator (safe to merge, needs smoke testing, watch out for X)',
    '',
    'Be specific. Do not pad with generic statements.',
    'After any search, reply with only those two sentences: no introduction and no notes about the search.',
  ].join('\n');

  for (const useBeta of [true, false]) {
    try {
      /** @type {Record<string, string>} */
      const headers = {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      };
      if (useBeta) headers['anthropic-beta'] = 'web-search-2025-03-05';

      /** @type {Record<string, unknown>} */
      const requestBody = {
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1024, // the search queries count as output too
        messages: [{ role: 'user', content: prompt }],
      };
      if (useBeta) requestBody.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: 3 }];

      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers,
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        if (useBeta && (response.status === 400 || response.status === 422)) {
          console.log('[triage] web_search beta unavailable, retrying without it.');
          continue;
        }
        console.warn(`[triage] Risk API ${response.status}: ${errorText.slice(0, 200)}`);
        return null;
      }

      const data = await response.json();
      const summary = extractRiskSummary(data);
      if (!summary) console.warn(`[triage] Unusable risk response (stop_reason: ${data.stop_reason}).`);
      return summary;
    } catch (err) {
      console.warn(`[triage] Risk API error: ${err instanceof Error ? err.message : String(err)}`);
      return null;
    }
  }

  return null;
}

/**
 * Send an email notification to the operator via Gmail SMTP.
 *
 * @param {string} subject
 * @param {string} text
 * @returns {Promise<void>}
 */
async function sendOperatorEmail(subject, text) {
  const gmailUser = process.env.GMAIL_USER;
  const gmailPass = process.env.GMAIL_APP_PASSWORD;
  const to = process.env.OPERATOR_EMAIL;

  if (!gmailUser || !gmailPass || !to) {
    console.warn('[triage] Email credentials incomplete — notification skipped.');
    return;
  }

  try {
    // nodemailer is installed by the workflow step before this script runs.
    const { default: nodemailer } = await import('nodemailer');
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 587,
      secure: false,
      auth: { user: gmailUser, pass: gmailPass },
    });
    await transporter.sendMail({ from: gmailUser, to, subject, text });
    console.log('[triage] Operator email sent.');
  } catch (err) {
    console.warn(`[triage] Email send failed: ${err instanceof Error ? err.message : String(err)}`);
  }
}

async function main() {
  const pr = /** @type {{
    title: string;
    headRefName: string;
    body: string;
  }} */ (runJson(`gh pr view ${PR_NUMBER} --json title,headRefName,body`));

  const { title, body: prBody } = pr;
  // REST API, not `gh pr view --json comments`: only the REST list returns the
  // numeric comment id needed to PATCH the comment. --slurp merges pages.
  const comments = /** @type {Array<Array<{ id: number; body?: string; user?: { login?: string } }>>} */ (
    runJson(`gh api --paginate --slurp repos/${REPO_OWNER}/${REPO_NAME}/issues/${PR_NUMBER}/comments`)
  ).flat();
  console.log(`[triage] PR #${PR_NUMBER}: "${title}"`);

  const updateType = classifyUpdate(title, prBody);
  console.log(`[triage] Detected update type: ${updateType}`);

  // Find an existing triage comment so we can update it rather than append.
  const existingTriageComment = findTriageComment(comments);

  // Labels.
  const LABEL_CONFIGS = {
    patch: { name: 'dependabot-patch', color: '0e8a16', description: 'Patch-level dependency bump' },
    minor: { name: 'dependabot-minor', color: 'fbca04', description: 'Minor-level dependency bump' },
    major: { name: 'dependabot-major', color: 'b60205', description: 'Major-level dependency bump — manual review required' },
    unknown: { name: 'dependabot-review-needed', color: 'e4e669', description: 'Dependabot update type could not be determined' },
  };

  const applyLabel = (/** @type {keyof typeof LABEL_CONFIGS} */ key) => {
    const { name, color, description } = LABEL_CONFIGS[key];
    try { run(`gh label create "${name}" --color "${color}" --description "${description}" 2>/dev/null || true`); } catch { /* already exists */ }
    try {
      run(`gh pr edit ${PR_NUMBER} --add-label "${name}"`);
      console.log(`[triage] Applied label: ${name}`);
    } catch (err) {
      console.warn(`[triage] Could not apply label: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  applyLabel(updateType);

  // Risk research is informational only: every PR is held either way (D-13).
  const packageContext = buildPackageContext(title, prBody);
  console.log('[triage] Fetching risk research...');
  const riskSummary = await researchRisk(packageContext, updateType);
  const riskFailureReason = riskSummary
    ? undefined
    : process.env.ANTHROPIC_API_KEY
      ? 'the API call failed or returned an unusable response'
      : 'ANTHROPIC_API_KEY is not set as a Dependabot secret';
  console.log(`[triage] Risk research ${riskSummary ? 'obtained' : `unavailable (${riskFailureReason})`}.`);

  // Hold: label + comment. Never approve, never merge.
  postOrUpdateTriageComment(
    existingTriageComment,
    buildHoldComment({ updateType, packageContext, riskSummary, riskFailureReason })
  );

  // Email the operator once per PR: only on the first triage run.
  if (existingTriageComment) {
    console.log('[triage] Triage comment already existed — operator was already emailed; skipping email.');
  } else {
    const { subject, text } = buildHoldEmail({
      prNumber: PR_NUMBER,
      title,
      updateType,
      packageContext,
      riskSummary,
      prUrl: `https://github.com/${REPO_OWNER}/${REPO_NAME}/pull/${PR_NUMBER}`,
    });
    await sendOperatorEmail(subject, text);
  }

  console.log('[triage] Done (held for operator review).');
}

main().catch((err) => {
  console.error('[triage] Fatal:', err);
  process.exit(1);
});
