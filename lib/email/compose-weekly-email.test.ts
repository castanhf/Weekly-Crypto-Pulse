import { describe, expect, it } from 'vitest';

import type { Report } from '@/domain/report';
import { composeWeeklyEmail } from '@/lib/email/compose-weekly-email';

const baseReport: Report = {
  metadata: {
    title: 'Weekly Crypto Pulse: Bitcoin rallies to new highs as ETF flows accelerate',
    slug: '2026-05-12-bitcoin-rallies-to-new-highs',
    publishedAt: '2026-05-12',
    weekLabel: 'May 12, 2026',
    summary: 'Bitcoin broke $100K on strong ETF inflows. ETH lagged. Macro tailwinds held.',
    tags: ['bitcoin', 'etf', 'macro']
  },
  regime: 'risk-on',
  marketSnapshot: {
    totalMarketCapUsd: 3_200_000_000_000,
    btcDominancePct: 56.2,
    ethDominancePct: 13.1,
    fearGreedIndex: 72
  },
  movers: [],
  sections: [],
  signals: {
    thesis: [],
    riskChecklist: [],
    watchlistLevels: [],
    changedSinceLastWeek: []
  }
};

describe('composeWeeklyEmail', () => {
  it('uses the email teaser when the report has one', () => {
    const emailTeaser = {
      subject: 'Coinbase lost $86 million on Christmas Day',
      hook: 'Bitcoin still ended the week higher.',
      alsoInside: [{ lead: 'Zcash jumped 19%.', detail: 'What sent it up.' }]
    };
    const { subject, htmlBody, plaintextBody } = composeWeeklyEmail({ ...baseReport, emailTeaser });
    expect(subject).toBe(emailTeaser.subject);
    for (const body of [htmlBody, plaintextBody]) {
      expect(body).toContain(emailTeaser.hook);
      expect(body).toContain('What sent it up.');
    }
  });

  it('falls back to the headline and the first sentence of the summary', () => {
    const { subject, plaintextBody, htmlBody } = composeWeeklyEmail(baseReport);
    expect(subject).toBe('Bitcoin rallies to new highs as ETF flows accelerate');
    expect(plaintextBody).toContain('Bitcoin broke $100K on strong ETF inflows.');
    expect(plaintextBody).not.toContain('ETH lagged');
    expect(htmlBody).not.toContain('ALSO INSIDE');
  });

  it('never puts the long opening text in the email', () => {
    const plainspokenOpening = { headline: 'Other headline', body: 'A long opening.' };
    const { htmlBody, plaintextBody } = composeWeeklyEmail({ ...baseReport, plainspokenOpening });
    expect(htmlBody + plaintextBody).not.toContain('A long opening.');
  });

  it('shows Bitcoin, Fear & Greed and the biggest other move in either direction', () => {
    const mover = (symbol: string, name: string, changePct7d: number) => ({ symbol, name, changePct7d, catalyst: 'c' });
    const { plaintextBody } = composeWeeklyEmail({
      ...baseReport,
      movers: [mover('SOL', 'Solana', 9.1), mover('ZEC', 'Zcash', -21.55), mover('BTC', 'Bitcoin', 5.88)]
    });
    expect(plaintextBody).toContain('Bitcoin, 7 days: +5.9%\nFear & Greed: 72 / 100\nZcash, 7 days: −21.6%');
    expect(plaintextBody).not.toContain('Solana');
  });

  it('shows the contact address, and the unsubscribe link when given', () => {
    const withLink = composeWeeklyEmail(baseReport, { unsubscribeUrl: '{{{UNSUBSCRIBE}}}' });
    expect(withLink.htmlBody).toContain('href="{{{UNSUBSCRIBE}}}"');
    expect(withLink.plaintextBody).toContain('{{{UNSUBSCRIBE}}}');
    const { htmlBody } = composeWeeklyEmail(baseReport);
    expect(htmlBody).toContain('mailto:hello@weekly-crypto-pulse.com');
    expect(htmlBody).not.toContain('Unsubscribe');
  });

  it('includes a CTA link to the report URL', () => {
    const { htmlBody, plaintextBody } = composeWeeklyEmail(baseReport);
    expect(htmlBody).toContain('/reports/2026-05-12-bitcoin-rallies-to-new-highs');
    expect(plaintextBody).toContain('/reports/2026-05-12-bitcoin-rallies-to-new-highs');
  });

  it('HTML body starts with a valid doctype', () => {
    const { htmlBody } = composeWeeklyEmail(baseReport);
    expect(htmlBody).toMatch(/^<!doctype html>/i);
  });

  it('plaintext body does not contain HTML tags', () => {
    const { plaintextBody } = composeWeeklyEmail(baseReport);
    expect(plaintextBody).not.toMatch(/<[a-z]/i);
  });

  it('escapes HTML special characters in the report title', () => {
    const reportWithSpecialChars: Report = {
      ...baseReport,
      metadata: {
        ...baseReport.metadata,
        title: 'Weekly Crypto Pulse: Bitcoin & ETH surge <5%>'
      }
    };
    const { htmlBody } = composeWeeklyEmail(reportWithSpecialChars);
    expect(htmlBody).not.toContain('<5%>');
    expect(htmlBody).toContain('&lt;5%&gt;');
  });

  it('includes a hidden preheader span', () => {
    const { htmlBody } = composeWeeklyEmail(baseReport);
    expect(htmlBody).toContain('display:none;max-height:0;overflow:hidden');
    expect(htmlBody).toContain('Bitcoin broke $100K');
  });

  it('includes the Apple message-reformatting meta tag', () => {
    const { htmlBody } = composeWeeklyEmail(baseReport);
    expect(htmlBody).toContain('x-apple-disable-message-reformatting');
  });
});
