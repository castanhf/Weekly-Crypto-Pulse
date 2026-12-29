import type { DailyArtifact } from '../../domain/daily';
import type { Report } from '../../domain/report';
import { loadAllDailies } from '../reports/daily-repository';
import { getAllReports } from '../reports/report-repository';
import { SITE_URL } from '../site';
import type { EmailSender } from './email-sender';

const DAY_MS = 86_400_000;
const PAGE_CHECKS = 40;
const PAGE_CHECK_INTERVAL_MS = 15_000;

export type Edition = Readonly<{ cadence: 'daily' | 'weekly'; date: string }>;

/** Regenerating an old edition must not email it. A daily covers the day before, and may run late. */
const MAX_AGE_DAYS: Record<Edition['cadence'], number> = { daily: 2, weekly: 6 };

type DeliveryOptions = Readonly<{
  sender: EmailSender;
  now?: Date;
  sleep?: (ms: number) => Promise<void>;
}>;

export type DeliveryOutcome = 'sent' | 'already-sent' | 'skipped-old' | 'skipped-placeholder';

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** A published edition goes live a few minutes after the commit, when the new site version is ready. */
const waitUntilOnline = async (slug: string, sleep: (ms: number) => Promise<void>): Promise<void> => {
  const url = `${SITE_URL}/reports/${slug}`;

  for (let check = 1; ; check++) {
    const status = await fetch(url, { cache: 'no-store' }).then(
      (response) => response.status,
      () => 0
    );
    if (status === 200) return;
    if (check === PAGE_CHECKS) {
      throw new Error(`${url} is not online (last status ${status}), so no email was sent.`);
    }
    await sleep(PAGE_CHECK_INTERVAL_MS);
  }
};

const findDaily = (date: string): DailyArtifact | undefined =>
  loadAllDailies()
    .map(({ daily }) => daily)
    .filter(({ publishedAt }) => publishedAt === date)
    .sort((left, right) => right.generatedAt.localeCompare(left.generatedAt))[0];

const findWeekly = (date: string): Report | undefined => getAllReports().find(({ metadata }) => metadata.publishedAt === date);

/** Emails one published edition. Safe to repeat: the sender never sends the same edition twice. */
export const deliverEdition = async (
  { cadence, date }: Edition,
  { sender, now = new Date(), sleep = wait }: DeliveryOptions
): Promise<DeliveryOutcome> => {
  const ageDays = Math.floor((now.getTime() - Date.parse(`${date}T00:00:00.000Z`)) / DAY_MS);
  if (!(ageDays >= 0 && ageDays <= MAX_AGE_DAYS[cadence])) {
    return 'skipped-old';
  }

  if (cadence === 'daily') {
    const daily = findDaily(date);
    if (!daily) throw new Error(`No daily found for ${date}.`);
    if (daily.tags.includes('placeholder')) return 'skipped-placeholder';
    await waitUntilOnline(daily.slug, sleep);
    return (await sender.sendDaily(daily)).outcome;
  }

  const report = findWeekly(date);
  if (!report) throw new Error(`No weekly report found for ${date}.`);
  await waitUntilOnline(report.metadata.slug, sleep);
  return (await sender.sendWeekly(report)).outcome;
};
