import { beforeEach, expect, test, vi } from 'vitest';

import { ResendEmailSender } from '@/lib/email/resend-email-sender';
import { RESEND_UNSUBSCRIBE_PLACEHOLDER, ensureSegment, ensureTopic, sendBroadcastOnce } from '@/lib/email/resend';
import { loadAllDailies } from '@/lib/reports/daily-repository';
import { getLatestReport } from '@/lib/reports/report-repository';

vi.mock('@/lib/email/resend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/email/resend')>()),
  ensureSegment: vi.fn(),
  ensureTopic: vi.fn(),
  sendBroadcastOnce: vi.fn()
}));

const sender = new ResendEmailSender();
const daily = loadAllDailies()[0]!.daily;
const lastBroadcast = () => vi.mocked(sendBroadcastOnce).mock.lastCall![0];

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(ensureSegment).mockResolvedValue('newsletter');
  vi.mocked(ensureTopic).mockResolvedValue('daily-topic');
  vi.mocked(sendBroadcastOnce).mockResolvedValue({ id: '1', outcome: 'sent' });
});

test('the daily goes only to people who chose it, once per day', async () => {
  await sender.sendDaily(daily);
  expect(ensureSegment).toHaveBeenCalledWith('Newsletter');
  expect(lastBroadcast()).toMatchObject({ name: `daily-${daily.publishedAt}`, segmentId: 'newsletter', topicId: 'daily-topic' });
});

test('the weekly goes to every subscriber, once per week', async () => {
  const report = getLatestReport()!;
  await sender.sendWeekly(report);
  expect(lastBroadcast()).toMatchObject({ name: `weekly-${report.metadata.publishedAt}`, segmentId: 'newsletter' });
  expect(lastBroadcast()).not.toHaveProperty('topicId');
});

test('every email carries the unsubscribe link', async () => {
  const sends = [() => sender.sendDaily(daily), () => sender.sendWeekly(getLatestReport()!), () => sender.sendSundayDigest([daily], 'A quiet week.')];
  for (const send of sends) {
    await send();
    expect(lastBroadcast().html).toContain(RESEND_UNSUBSCRIBE_PLACEHOLDER);
    expect(lastBroadcast().text).toContain(RESEND_UNSUBSCRIBE_PLACEHOLDER);
  }
});
