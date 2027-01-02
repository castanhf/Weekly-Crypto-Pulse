import Link from 'next/link';

import { formatIsoDate, formatPercent } from '@/components/reports/report-formatters';
import type { BitcoinDay } from '@/lib/coins/bitcoin';

export function ChangePct({ value }: Readonly<{ value: number }>): JSX.Element {
  return (
    <span className={`font-semibold ${value >= 0 ? 'text-green-400' : 'text-red-400'}`}>
      {value >= 0 ? '+' : '−'}
      {formatPercent(Math.abs(value))}
    </span>
  );
}

export function DayList({ days }: Readonly<{ days: ReadonlyArray<BitcoinDay> }>): JSX.Element {
  return (
    <ul className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-surface">
      {days.map((day) => (
        <li key={day.slug}>
          <Link className="block space-y-1 px-4 py-3.5 transition hover:bg-white/5 sm:px-6" href={`/reports/${day.slug}`}>
            <span className="flex items-center justify-between gap-3 text-sm text-muted">
              {formatIsoDate(day.date)}
              <ChangePct value={day.changePct24h} />
            </span>
            <span className="block text-base font-medium leading-snug">{day.headline}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
