import { describe, expect, it } from 'vitest';

import { validateArtifact } from '@/lib/reports/artifact-validator';
import { parseEmailTeaser } from '@/lib/reports/email-teaser';

const TEASER = {
  subject: 'Coinbase lost $86 million on Christmas Day',
  hook: 'Bitcoin still ended the week higher. So why is the market this scared?',
  alsoInside: [
    { lead: 'Zcash jumped 19%.', detail: 'What sent it up on Christmas Eve.' },
    { lead: 'A first for Bitcoin mining.', detail: 'It got easier over a full year.' },
    { lead: 'Into 2027.', detail: 'What could calm the market.' }
  ]
};

describe('parseEmailTeaser', () => {
  it('accepts a valid teaser', () => {
    expect(parseEmailTeaser(TEASER)).toEqual(TEASER);
  });

  it.each([
    ['a long subject', { ...TEASER, subject: 'x'.repeat(61) }, /emailTeaser\.subject/],
    ['a missing hook', { ...TEASER, hook: undefined }, /emailTeaser\.hook/],
    ['two lines instead of three', { ...TEASER, alsoInside: TEASER.alsoInside.slice(1) }, /expected 3 items/],
    ['a long line', { ...TEASER, alsoInside: [...TEASER.alsoInside.slice(1), { lead: 'ok', detail: 'x'.repeat(81) }] }, /alsoInside\[2\]\.detail/]
  ])('rejects %s', (_label, value, message) => {
    expect(() => parseEmailTeaser(value)).toThrow(message);
  });
});

describe('weekly@1.4 validation', () => {
  it('rejects an artifact with an invalid teaser', () => {
    const artifact = {
      schemaVersion: 'weekly@1.4',
      generatedAt: '2026-12-28T06:00:00.000Z',
      report: {
        metadata: { title: 'T', slug: '2026-12-28-t', publishedAt: '2026-12-28', weekLabel: 'W', summary: 'S', tags: ['a'] },
        regime: 'risk-off',
        marketSnapshot: { totalMarketCapUsd: 1_762_000_000_000, btcDominancePct: 55, ethDominancePct: 10, fearGreedIndex: 13 },
        movers: [{ symbol: 'BTC', name: 'Bitcoin', changePct7d: 5.88, catalyst: 'C.' }],
        sections: [{ id: 'macro', heading: 'H', body: 'B', highlights: ['One.'] }],
        signals: {
          thesis: ['T.'],
          riskChecklist: ['1', '2', '3', '4', '5'],
          watchlistLevels: [{ asset: 'BTC', level: '$1', context: 'C.' }],
          changedSinceLastWeek: ['C.']
        },
        emailTeaser: TEASER
      }
    };
    expect(() => validateArtifact(JSON.stringify(artifact), 'ok.json')).not.toThrow();
    const invalid = { ...artifact, report: { ...artifact.report, emailTeaser: { ...TEASER, subject: '' } } };
    expect(() => validateArtifact(JSON.stringify(invalid), 'bad.json')).toThrow(/weekly@1\.4.*emailTeaser\.subject/);
  });
});
