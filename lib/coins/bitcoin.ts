import type { DailyArtifact } from '@/domain/daily';

export const BITCOIN_PATH = '/coins/bitcoin';

const WINDOW_DAYS = 90;
const BIGGEST_DAYS = 3;
const DAY_MS = 86_400_000;

export type BitcoinDay = Readonly<{
  date: string;
  slug: string;
  headline: string;
  priceUsd: number;
  changePct24h: number;
}>;

export type BitcoinHistory = Readonly<{
  latest: BitcoinDay;
  /** The last 90 calendar days, oldest first. Days without a Bitcoin price are missing. */
  recent: ReadonlyArray<BitcoinDay>;
  /** The largest moves in `recent`, largest first, whatever the headline is about. */
  biggest: ReadonlyArray<BitcoinDay>;
  /** Every day with Bitcoin in the headline, newest first. */
  headlines: ReadonlyArray<BitcoinDay>;
}>;

export const mentionsBitcoin = (headline: string): boolean => /\b(bitcoin|btc)\b/i.test(headline);

/** Reads what the daily reports already recorded about Bitcoin. Null when none has a price. */
export const buildBitcoinHistory = (dailies: ReadonlyArray<DailyArtifact>): BitcoinHistory | null => {
  const days = dailies
    .flatMap((daily): BitcoinDay[] => {
      const bitcoin = daily.whatMoved.topTracked.find((asset) => asset.symbol === 'BTC');

      return bitcoin
        ? [
            {
              date: daily.publishedAt.slice(0, 10),
              slug: daily.slug,
              headline: daily.headline,
              priceUsd: bitcoin.priceUsd,
              changePct24h: bitcoin.changePct24h
            }
          ]
        : [];
    })
    .sort((left, right) => left.date.localeCompare(right.date));

  const latest = days.at(-1);

  if (!latest) {
    return null;
  }

  const windowStart = Date.parse(latest.date) - (WINDOW_DAYS - 1) * DAY_MS;
  const recent = days.filter((day) => Date.parse(day.date) >= windowStart);

  return {
    latest,
    recent,
    biggest: [...recent].sort((left, right) => Math.abs(right.changePct24h) - Math.abs(left.changePct24h)).slice(0, BIGGEST_DAYS),
    headlines: days.filter((day) => mentionsBitcoin(day.headline)).reverse()
  };
};
