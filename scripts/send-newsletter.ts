/**
 * send-newsletter.ts
 *
 * Emails one published edition to subscribers. The pipelines run it after the
 * commit is pushed: it waits until the page is online, then sends (D-21).
 *
 * Usage: npm run send:newsletter -- daily|weekly YYYY-MM-DD
 * Sends nothing unless NEWSLETTER_SEND_ENABLED=true.
 */

import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config({ path: '.env' });

import { deliverEdition } from '../lib/email/newsletter-delivery';
import { ResendEmailSender } from '../lib/email/resend-email-sender';

const run = async (): Promise<void> => {
  const [cadence, date] = process.argv.slice(2);
  if ((cadence !== 'daily' && cadence !== 'weekly') || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('Usage: send-newsletter daily|weekly YYYY-MM-DD');
  }

  if (process.env.NEWSLETTER_SEND_ENABLED !== 'true') {
    console.log('[newsletter] Sending is off (NEWSLETTER_SEND_ENABLED is not "true"). Nothing sent.');
    return;
  }

  const outcome = await deliverEdition({ cadence, date }, { sender: new ResendEmailSender() });
  console.log(`[newsletter] ${cadence} ${date}: ${outcome}`);
};

run().catch((error: unknown) => {
  console.error(`[newsletter] FATAL: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
