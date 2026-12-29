/**
 * smoke-resend.ts
 *
 * Live proof that Resend can deliver the newsletter (WCP-249). Sends the latest
 * weekly email as a real broadcast to RESEND_TEST_EMAIL only, then tries to send
 * it again and expects nothing to go out. At most one email per UTC day.
 *
 * Run: the "Resend live test" workflow, which has the real key.
 */

import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config({ path: '.env' });

import { composeWeeklyEmail } from '../lib/email/compose-weekly-email';
import {
  RESEND_UNSUBSCRIBE_PLACEHOLDER,
  ensureContact,
  ensureSegment,
  ensureTopic,
  getBroadcastStatus,
  sendBroadcastOnce
} from '../lib/email/resend';
import { getLatestReport } from '../lib/reports/report-repository';

const FROM = 'Crypto Pulse <hello@weekly-crypto-pulse.com>';
const STATUS_CHECKS = 12;
const STATUS_INTERVAL_MS = 5_000;

// Temporary: no published report has a teaser yet. Removed after the first live test.
const SAMPLE_TEASER = {
  subject: 'Coinbase lost $86 million on Christmas Day',
  hook: 'Bitcoin still ended the week higher. So why is the market this scared?',
  alsoInside: [
    { lead: 'Zcash jumped 19%.', detail: 'What sent it up on Christmas Eve.' },
    { lead: 'A first for Bitcoin mining.', detail: 'It got easier over a full year.' },
    { lead: 'Into 2027.', detail: 'The price level to watch.' }
  ]
};

const pass = (label: string): void => console.log(`✓ ${label}`);

const run = async (): Promise<void> => {
  const testEmail = process.env.RESEND_TEST_EMAIL;
  if (!testEmail) {
    throw new Error('RESEND_TEST_EMAIL must be set.');
  }

  const report = getLatestReport();
  if (!report) {
    throw new Error('No weekly report found.');
  }

  const segmentId = await ensureSegment('Test');
  pass('API key can manage contacts; test segment ready');

  const topicId = await ensureTopic({
    name: 'Daily email',
    description: 'The short daily briefing. The weekly report is sent either way.',
    defaultSubscription: 'opt_out'
  });
  pass('Topic for the daily email ready');

  const contact = await ensureContact(testEmail, segmentId, [topicId]);
  if (contact.unsubscribed) {
    throw new Error('The test contact is unsubscribed, so nothing would arrive. Re-subscribe it in the Resend dashboard.');
  }
  pass('Test contact ready');

  const { subject, htmlBody, plaintextBody } = composeWeeklyEmail({ emailTeaser: SAMPLE_TEASER, ...report }, { unsubscribeUrl: RESEND_UNSUBSCRIBE_PLACEHOLDER });
  const broadcast = {
    name: `live-test-${new Date().toISOString().slice(0, 10)}`,
    segmentId,
    topicId,
    from: FROM,
    subject: `[Test] ${subject}`,
    html: htmlBody,
    text: plaintextBody
  };

  const first = await sendBroadcastOnce(broadcast);
  pass(first.outcome === 'sent' ? 'Broadcast sent through the API' : "Today's test was already sent; nothing sent now");

  let status = await getBroadcastStatus(first.id);
  for (let i = 1; i < STATUS_CHECKS && status !== 'sent'; i++) {
    await new Promise((resolve) => setTimeout(resolve, STATUS_INTERVAL_MS));
    status = await getBroadcastStatus(first.id);
  }
  if (status !== 'sent') {
    throw new Error(`Broadcast status is "${status}", expected "sent".`);
  }
  pass('Resend reports the broadcast as sent');

  const second = await sendBroadcastOnce(broadcast);
  if (second.outcome !== 'already-sent' || second.id !== first.id) {
    throw new Error('A repeated send was not blocked.');
  }
  pass('Repeated send blocked');

  console.log('\nCheck by hand: the email arrived once, in the inbox and not in spam, and the unsubscribe link works.');
};

run().catch((error: unknown) => {
  console.error(`✗ ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
