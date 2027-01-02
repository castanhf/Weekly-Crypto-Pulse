import type { DailyArtifact } from '../../domain/daily';
import type { Report } from '../../domain/report';
import { EMAIL_FROM } from '../site';
import { composeDailyEmail } from './compose-daily-email';
import { composeSundayDigest } from './compose-sunday-digest';
import { composeWeeklyEmail } from './compose-weekly-email';
import type { EmailSender } from './email-sender';
import type { NewsletterEmail } from './newsletter-layout';
import {
  DAILY_TOPIC,
  NEWSLETTER_SEGMENT,
  RESEND_UNSUBSCRIBE_PLACEHOLDER,
  ensureSegment,
  ensureTopic,
  sendBroadcastOnce,
  type BroadcastResult
} from './resend';

const options = { unsubscribeUrl: RESEND_UNSUBSCRIBE_PLACEHOLDER };

const send = async (name: string, { subject, htmlBody, plaintextBody }: NewsletterEmail, topicId?: string): Promise<BroadcastResult> =>
  sendBroadcastOnce({
    name,
    segmentId: await ensureSegment(NEWSLETTER_SEGMENT),
    ...(topicId ? { topicId } : {}),
    from: EMAIL_FROM,
    subject,
    html: htmlBody,
    text: plaintextBody
  });

export class ResendEmailSender implements EmailSender {
  async sendDaily(daily: DailyArtifact): Promise<BroadcastResult> {
    return send(`daily-${daily.publishedAt}`, composeDailyEmail(daily, options), await ensureTopic(DAILY_TOPIC));
  }

  async sendWeekly(report: Report): Promise<BroadcastResult> {
    return send(`weekly-${report.metadata.publishedAt}`, composeWeeklyEmail(report, options));
  }

  async sendSundayDigest(weekDailies: ReadonlyArray<DailyArtifact>, framing: string): Promise<BroadcastResult> {
    const lastDay = weekDailies.map(({ publishedAt }) => publishedAt).sort().at(-1);
    return send(`sunday-digest-${lastDay}`, composeSundayDigest({ weekDailies, framing, ...options }));
  }
}
