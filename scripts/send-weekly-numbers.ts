/**
 * send-weekly-numbers.ts
 *
 * Emails the operator last week's numbers: readers by source, and the cost and
 * editor rounds of each report (WCP-255). The workflow logs are public, so this
 * script never prints the numbers.
 *
 * Needs the GitHub CLI with read access to Actions, RESEND_API_KEY and OPERATOR_EMAIL.
 */

import { execFileSync } from 'node:child_process';

import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config({ path: '.env' });

import { listSignups, sendEmailOnce } from '../lib/email/resend';
import { readEditionRuns } from '../lib/operations/run-log';
import { composeWeeklyNumbersEmail } from '../lib/operations/weekly-numbers';
import { EMAIL_FROM } from '../lib/site';

const DAYS = 7;
const WORKFLOWS = ['daily-pipeline.yml', 'weekly-report-automation.yml'] as const;
const MAX_LOG_BYTES = 50 * 1024 * 1024;

const gh = (...args: string[]): string => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: MAX_LOG_BYTES });

const readLogs = (since: Date): string =>
  WORKFLOWS.flatMap((workflow) => {
    const list = gh('run', 'list', '--workflow', workflow, '--branch', 'main', '--status', 'completed', '--limit', '100', '--created', `>=${since.toISOString().slice(0, 19)}Z`, '--json', 'databaseId,conclusion');
    // A run cancelled before it started has no log to read.
    return (JSON.parse(list) as ReadonlyArray<{ databaseId: number; conclusion: string }>)
      .filter(({ conclusion }) => conclusion !== 'cancelled' && conclusion !== 'skipped')
      .map(({ databaseId }) => gh('run', 'view', String(databaseId), '--log'));
  }).join('\n');

const run = async (): Promise<void> => {
  const to = process.env.OPERATOR_EMAIL;
  if (!to) {
    throw new Error('OPERATOR_EMAIL must be set.');
  }

  const until = new Date();
  const since = new Date(until.getTime() - DAYS * 24 * 60 * 60 * 1000);
  const editions = readEditionRuns(readLogs(since));
  const newsletter = await listSignups('newsletter');
  const waitlist = await listSignups('waitlist');

  const email = composeWeeklyNumbersEmail({ since, until, newsletter, waitlist, editions });
  const sent = await sendEmailOnce({ ...email, to, from: EMAIL_FROM, idempotencyKey: `weekly-numbers-${until.toISOString().slice(0, 10)}` });
  console.log(sent ? '[weekly-numbers] Sent to the operator.' : '[weekly-numbers] Already sent today. Nothing sent.');
};

run().catch((error: unknown) => {
  console.error(`[weekly-numbers] FATAL: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
