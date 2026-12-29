import type { DailyArtifact, MoverEntry, TrackedAssetEntry } from '../../domain/daily';
import { SITE_URL } from '../site';
import { buildStats, firstSentence, renderNewsletter, type NewsletterEmail } from './newsletter-layout';

const MAX_ALSO_INSIDE = 3;
const MAX_NOTE_LENGTH = 140;

const toMove = ({ symbol, name, changePct24h }: MoverEntry | TrackedAssetEntry): Readonly<{ symbol: string; name: string; changePct: number }> => ({
  symbol,
  name,
  changePct: changePct24h
});

/** Notes read "fact — explanation". The email keeps the fact and leaves the rest for the report. */
const toShortNote = (note: string): string => {
  const [fact = note] = note.split(' — ');
  return /[.!?]$/.test(fact) ? fact : `${fact}.`;
};

/** The daily counterpart of the weekly email: same layout, built from the published briefing without another model call. */
export const composeDailyEmail = (daily: DailyArtifact, options: Readonly<{ unsubscribeUrl?: string }> = {}): NewsletterEmail => {
  const { winners, losers, topTracked } = daily.whatMoved;
  const bitcoin = topTracked.find(({ symbol }) => symbol === 'BTC');

  return renderNewsletter({
    cadence: 'daily',
    subject: daily.headline,
    hook: firstSentence(daily.summary),
    alsoInside: daily.worthKnowing
      .map(toShortNote)
      .filter((note) => note.length <= MAX_NOTE_LENGTH)
      .slice(0, MAX_ALSO_INSIDE)
      .map((detail) => ({ detail })),
    stats: buildStats({
      bitcoin: bitcoin && toMove(bitcoin),
      movers: [...winners, ...losers].map(toMove),
      period: '24 hours',
      snapshot: daily.snapshot
    }),
    reportUrl: `${SITE_URL}/reports/${daily.slug}`,
    ...options
  });
};
