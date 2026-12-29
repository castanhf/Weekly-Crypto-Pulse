import { describe, expect, test } from 'vitest';

import type { DailyArtifact } from '@/domain/daily';
import { composeDailyEmail } from '@/lib/email/compose-daily-email';

const mover = (symbol: string, name: string, changePct24h: number) => ({ symbol, name, changePct24h, catalyst: 'n/a' });

const daily: DailyArtifact = {
  schemaVersion: 'daily@1.2',
  generatedAt: '2026-05-13T06:00:00.000Z',
  publishedAt: '2026-05-12',
  slug: '2026-05-12-btc-hits-record',
  headline: 'BTC hits a new record as ETF inflows spike',
  summary: 'Bitcoin crossed $105K on Tuesday. The rest of the market lagged.',
  whatMoved: {
    winners: [mover('LEO', 'LEO Token', 1.02)],
    losers: [mover('NEAR', 'NEAR Protocol', -5.29)],
    topTracked: [{ symbol: 'BTC', name: 'Bitcoin', priceUsd: 105_000, changePct24h: 3.14, marketCapUsd: 1, isStablecoin: false }]
  },
  whyItMoved: 'Institutional buying drove the move.',
  worthKnowing: ['ETF inflows hit a 30-day high — a sign of demand', `${'Too long for an email '.repeat(8)}.`, 'The dollar <fell>.'],
  snapshot: { totalMarketCapUsd: 3_200_000_000_000, btcDominancePct: 56.1, ethDominancePct: 13.2, fearGreedIndex: 74 },
  tags: ['bitcoin']
};

describe('composeDailyEmail', () => {
  test('uses the headline and one sentence, and links to the briefing', () => {
    const { subject, htmlBody, plaintextBody } = composeDailyEmail(daily);
    expect(subject).toBe(daily.headline);
    for (const body of [htmlBody, plaintextBody]) {
      expect(body).toContain('Bitcoin crossed $105K on Tuesday.');
      expect(body).not.toContain('The rest of the market lagged');
      expect(body).toContain('Read the full daily report');
      expect(body).toContain('https://weekly-crypto-pulse.com/reports/2026-05-12-btc-hits-record');
    }
    expect(htmlBody).toContain('>DAILY<');
  });

  test('shows Bitcoin, Fear & Greed and the biggest move of the day', () => {
    const { plaintextBody } = composeDailyEmail(daily);
    expect(plaintextBody).toContain('Bitcoin, 24 hours: +3.1%\nFear & Greed: 74 / 100\nNEAR Protocol, 24 hours: −5.3%');
  });

  test('keeps only the short facts from the notes, escaped', () => {
    const { htmlBody, plaintextBody } = composeDailyEmail(daily);
    expect(plaintextBody).toContain('Also inside:\n- ETF inflows hit a 30-day high.\n- The dollar <fell>.');
    expect(htmlBody).toContain('The dollar &lt;fell&gt;.');
    expect(htmlBody).not.toContain('Too long');
    expect(composeDailyEmail({ ...daily, worthKnowing: [] }).htmlBody).not.toContain('ALSO INSIDE');
  });

  test('carries the unsubscribe link', () => {
    const { htmlBody, plaintextBody } = composeDailyEmail(daily, { unsubscribeUrl: '{{{URL}}}' });
    expect(htmlBody).toContain('href="{{{URL}}}"');
    expect(plaintextBody).toContain('{{{URL}}}');
  });
});
