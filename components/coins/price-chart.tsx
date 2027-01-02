import { formatIsoDate } from '@/components/reports/report-formatters';
import type { BitcoinDay } from '@/lib/coins/bitcoin';

const WIDTH = 320;
const HEIGHT = 120;
const PADDING = 6;

export const formatUsd = (value: number): string =>
  value.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

/** A static price line. The text under it carries the same facts, so nothing depends on hovering. */
export function PriceChart({ days }: Readonly<{ days: ReadonlyArray<BitcoinDay> }>): JSX.Element | null {
  const first = days[0];
  const last = days.at(-1);

  if (!first || !last || first === last) {
    return null;
  }

  const prices = days.map((day) => day.priceUsd);
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const start = Date.parse(first.date);
  const duration = Date.parse(last.date) - start;
  const points = days
    .map((day) => {
      const x = ((Date.parse(day.date) - start) / duration) * WIDTH;
      const y = PADDING + ((high - day.priceUsd) / (high - low || 1)) * (HEIGHT - 2 * PADDING);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <figure className="space-y-2">
      <svg
        aria-label={`Bitcoin price from ${formatIsoDate(first.date)} to ${formatIsoDate(last.date)}`}
        className="h-32 w-full text-accent sm:h-48"
        preserveAspectRatio="none"
        role="img"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      >
        <polygon fill="currentColor" fillOpacity="0.12" points={`0,${HEIGHT} ${points} ${WIDTH},${HEIGHT}`} />
        <polyline fill="none" points={points} stroke="currentColor" strokeLinejoin="round" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <figcaption className="space-y-1 text-xs text-muted">
        <span className="flex justify-between gap-3">
          <span>{formatIsoDate(first.date)}</span>
          <span>{formatIsoDate(last.date)}</span>
        </span>
        <span className="block">
          Low {formatUsd(low)}, high {formatUsd(high)}
        </span>
      </figcaption>
    </figure>
  );
}
