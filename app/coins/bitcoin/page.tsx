import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { ChangePct, DayList } from '@/components/coins/day-list';
import { PriceChart, formatUsd } from '@/components/coins/price-chart';
import { NewsletterSignup } from '@/components/email/newsletter-signup';
import { ContentWidth, SurfaceCard } from '@/components/layout/page-shell';
import { formatIsoDate } from '@/components/reports/report-formatters';
import { buildBitcoinHistory } from '@/lib/coins/bitcoin';
import { loadAllDailies } from '@/lib/reports/daily-repository';
import { createBitcoinMetadata } from '@/lib/seo';

export const metadata: Metadata = createBitcoinMetadata();

const SIGNUP_AFTER = 3;
const DAYS_SHOWN = 30;

const SECTION_TITLE = 'text-[1.2rem] font-semibold tracking-tight sm:text-[1.4rem]';

/** One free coin page, as an experiment. It only reuses what the daily reports recorded. */
export default function BitcoinPage(): JSX.Element {
  const history = buildBitcoinHistory(loadAllDailies().map((record) => record.daily));

  if (!history) {
    notFound();
  }

  const { biggest, headlines, latest, recent } = history;
  const older = headlines.slice(DAYS_SHOWN);

  return (
    <ContentWidth className="mx-auto space-y-6 sm:space-y-10" size="copy">
      <header className="space-y-2">
        <h1 className="text-[1.6rem] font-semibold leading-tight tracking-tight sm:text-[2.5rem]">Bitcoin: what moved it, and why.</h1>
        <p className="text-[0.95rem] leading-normal text-muted sm:text-lg">Every big move, with the reason, from our daily reports.</p>
      </header>

      <SurfaceCard className="space-y-4 sm:p-6 lg:p-6">
        <div>
          <p className="flex items-baseline gap-2.5">
            <span className="text-3xl font-semibold tracking-tight">{formatUsd(latest.priceUsd)}</span>
            <ChangePct value={latest.changePct24h} />
          </p>
          <p className="text-sm text-muted">{formatIsoDate(latest.date)}, from the latest daily report. Not a live price.</p>
        </div>
        <PriceChart days={recent} />
        {/* Required by CoinGecko's API terms (4.1.3): visible, next to the data, at least 10pt. */}
        <p className="text-sm text-muted">
          Powered by{' '}
          <a className="underline underline-offset-4 hover:text-foreground" href="https://www.coingecko.com/en/api/" rel="noopener noreferrer" target="_blank">
            CoinGecko API
          </a>
        </p>
      </SurfaceCard>

      <section className="space-y-3">
        <h2 className={SECTION_TITLE}>Biggest days in the last 90</h2>
        <DayList days={biggest} />
      </section>

      {headlines.length > 0 && (
        <section className="space-y-3 sm:space-y-4">
          <h2 className={SECTION_TITLE}>Day by day</h2>
          <DayList days={headlines.slice(0, SIGNUP_AFTER)} />
          <SurfaceCard className="border-accent/35 sm:p-6 lg:p-6">
            <NewsletterSignup />
          </SurfaceCard>
          {headlines.length > SIGNUP_AFTER && <DayList days={headlines.slice(SIGNUP_AFTER, DAYS_SHOWN)} />}
          {older.length > 0 && (
            <details className="space-y-3">
              <summary className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-white/10 px-4 text-sm font-medium transition hover:bg-white/5">
                Show {older.length} older days
              </summary>
              <DayList days={older} />
            </details>
          )}
        </section>
      )}
    </ContentWidth>
  );
}
