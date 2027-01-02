import { describe, expect, test } from 'vitest';

import type { DailyArtifact } from '@/domain/daily';
import { buildBitcoinHistory, mentionsBitcoin } from '@/lib/coins/bitcoin';

const createDaily = (date: string, headline: string, changePct24h: number | null): DailyArtifact => ({
  schemaVersion: 'daily@1.0',
  generatedAt: `${date}T12:00:00.000Z`,
  publishedAt: date,
  slug: `daily-${date}`,
  headline,
  summary: 'Summary.',
  whatMoved: {
    winners: [],
    losers: [],
    topTracked:
      changePct24h === null
        ? []
        : [{ symbol: 'BTC', name: 'Bitcoin', priceUsd: 50_000, changePct24h, marketCapUsd: 1e12, isStablecoin: false }]
  },
  whyItMoved: 'Explanation.',
  worthKnowing: [],
  snapshot: { totalMarketCapUsd: 2e12, btcDominancePct: 58, ethDominancePct: 10, fearGreedIndex: 50 },
  tags: []
});

describe('mentionsBitcoin', () => {
  test('matches the name or the ticker as whole words', () => {
    expect(mentionsBitcoin('Bitcoin slips')).toBe(true);
    expect(mentionsBitcoin('ETF flows lift BTC')).toBe(true);
    expect(mentionsBitcoin('WBTC supply grows')).toBe(false);
    expect(mentionsBitcoin('Ether climbs')).toBe(false);
  });
});

describe('buildBitcoinHistory', () => {
  test('returns null when no report has a Bitcoin price', () => {
    expect(buildBitcoinHistory([createDaily('2026-12-01', 'Markets are quiet today.', null)])).toBeNull();
  });

  test('keeps 90 calendar days, ranks moves by size and lists Bitcoin headlines newest first', () => {
    const history = buildBitcoinHistory([
      createDaily('2026-12-31', 'Bitcoin holds', 0.4),
      createDaily('2026-12-30', 'Ether leads a rebound', 6),
      createDaily('2026-12-29', 'Bitcoin drops', -9),
      createDaily('2026-12-28', 'Markets are quiet today.', null),
      createDaily('2026-12-27', 'BTC climbs', 2),
      // 90 days ending on 12-31 start on 10-03.
      createDaily('2026-10-03', 'Solana slides', -1),
      createDaily('2026-10-02', 'Bitcoin crashes', -20)
    ])!;

    expect(history.latest.date).toBe('2026-12-31');
    expect(history.recent.map((day) => day.date)).toEqual(['2026-10-03', '2026-12-27', '2026-12-29', '2026-12-30', '2026-12-31']);
    expect(history.biggest.map((day) => day.changePct24h)).toEqual([-9, 6, 2]);
    expect(history.headlines.map((day) => day.date)).toEqual(['2026-12-31', '2026-12-29', '2026-12-27', '2026-10-02']);
  });
});
