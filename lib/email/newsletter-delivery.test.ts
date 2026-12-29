import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { EmailSender } from '@/lib/email/email-sender';
import { deliverEdition } from '@/lib/email/newsletter-delivery';
import { loadAllDailies } from '@/lib/reports/daily-repository';
import { getLatestReport } from '@/lib/reports/report-repository';

const DAY_MS = 86_400_000;
const daily = loadAllDailies().find(({ daily: { tags } }) => !tags.includes('placeholder'))!.daily;
const placeholder = loadAllDailies().find(({ daily: { tags } }) => tags.includes('placeholder'))!.daily;
const weekly = getLatestReport()!;

const sender = {
  sendDaily: vi.fn<EmailSender['sendDaily']>(),
  sendWeekly: vi.fn<EmailSender['sendWeekly']>(),
  sendSundayDigest: vi.fn<EmailSender['sendSundayDigest']>()
};
const sleep = vi.fn<(ms: number) => Promise<void>>();
const fetchMock = vi.fn<(url: string) => Promise<Response>>();
const page = (status: number): Response => new Response(null, { status });

const daysAfter = (date: string, days: number): Date => new Date(Date.parse(`${date}T06:30:00.000Z`) + days * DAY_MS);
const deliverDaily = (date: string, days = 1) => deliverEdition({ cadence: 'daily', date }, { sender, sleep, now: daysAfter(date, days) });

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockImplementation(async () => page(200));
  sleep.mockResolvedValue(undefined);
  sender.sendDaily.mockResolvedValue({ id: '1', outcome: 'sent' });
  sender.sendWeekly.mockResolvedValue({ id: '2', outcome: 'already-sent' });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('deliverEdition', () => {
  test('sends only after the page is online', async () => {
    fetchMock.mockResolvedValueOnce(page(404)).mockRejectedValueOnce(new Error('network')).mockImplementationOnce(async () => {
      expect(sender.sendDaily).not.toHaveBeenCalled();
      return page(200);
    });
    expect(await deliverDaily(daily.publishedAt)).toBe('sent');
    expect(sleep).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledWith(`https://weekly-crypto-pulse.com/reports/${daily.slug}`, expect.anything());
    expect(sender.sendDaily).toHaveBeenCalledExactlyOnceWith(daily);
  });

  test('fails without sending when the page never comes online', async () => {
    fetchMock.mockImplementation(async () => page(404));
    await expect(deliverDaily(daily.publishedAt)).rejects.toThrow('is not online');
    expect(sender.sendDaily).not.toHaveBeenCalled();
  });

  test('sends the weekly and reports a repeat', async () => {
    const date = weekly.metadata.publishedAt;
    expect(await deliverEdition({ cadence: 'weekly', date }, { sender, sleep, now: daysAfter(date, 0) })).toBe('already-sent');
    expect(sender.sendWeekly).toHaveBeenCalledExactlyOnceWith(weekly);
  });

  test('never emails old editions', async () => {
    expect(await deliverDaily(daily.publishedAt, 2)).toBe('sent');
    expect(await deliverDaily(daily.publishedAt, 3)).toBe('skipped-old');
    const date = weekly.metadata.publishedAt;
    expect(await deliverEdition({ cadence: 'weekly', date }, { sender, sleep, now: daysAfter(date, 7) })).toBe('skipped-old');
    expect(sender.sendDaily).toHaveBeenCalledTimes(1);
    expect(sender.sendWeekly).not.toHaveBeenCalled();
  });

  test('does not email the "markets are quiet" placeholder', async () => {
    expect(await deliverDaily(placeholder.publishedAt)).toBe('skipped-placeholder');
    expect(sender.sendDaily).not.toHaveBeenCalled();
  });

  test('fails when the edition does not exist', async () => {
    await expect(deliverDaily('2020-01-01')).rejects.toThrow('No daily found');
  });
});
