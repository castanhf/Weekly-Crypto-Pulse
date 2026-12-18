#!/usr/bin/env node
/**
 * Email the operator when a scheduled pipeline fails.
 *
 * Used by the `if: failure()` step of daily-pipeline.yml,
 * weekly-report-automation.yml and weekly-npm-audit.yml, so a failure is never silent.
 *
 * Never fails the job itself: missing credentials or SMTP errors are logged
 * and the script exits 0, so the original failure stays the reported cause.
 *
 * Env: OPERATOR_EMAIL, GMAIL_USER, GMAIL_APP_PASSWORD (Actions secrets),
 * PIPELINE_NAME, RUN_URL, plus optional TARGET_DATE, NEXT_STEP and GITHUB_EVENT_NAME.
 * Requires nodemailer, installed by the workflow step before this runs.
 */

import { pathToFileURL } from 'node:url';
import { buildFailureEmail } from './pipeline-failure-email.mjs';

async function main() {
  const { OPERATOR_EMAIL: to, GMAIL_USER: user, GMAIL_APP_PASSWORD: pass } = process.env;
  if (!to || !user || !pass) {
    console.warn('[notify] Email credentials incomplete — failure notification skipped.');
    return;
  }

  const { subject, text } = buildFailureEmail({
    pipelineName: process.env.PIPELINE_NAME ?? 'Pipeline',
    runUrl: process.env.RUN_URL ?? '(run URL unavailable)',
    eventName: process.env.GITHUB_EVENT_NAME,
    targetDate: process.env.TARGET_DATE || undefined,
    nextStep: process.env.NEXT_STEP || undefined,
  });

  try {
    const { default: nodemailer } = await import('nodemailer');
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 587,
      secure: false,
      auth: { user, pass },
    });
    await transporter.sendMail({ from: user, to, subject, text });
    console.log('[notify] Operator failure email sent.');
  } catch (err) {
    console.warn(`[notify] Email send failed: ${err instanceof Error ? err.message : String(err)}`);
  }
}

// Run only when executed directly (`node scripts/notify-pipeline-failure.mjs`), not when imported by tests.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.warn('[notify] Unexpected error:', err);
  });
}
