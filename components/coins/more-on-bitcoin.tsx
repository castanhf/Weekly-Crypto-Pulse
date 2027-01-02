import Link from 'next/link';

import { PageSection, SurfaceCard } from '@/components/layout/page-shell';
import { BITCOIN_PATH, mentionsBitcoin } from '@/lib/coins/bitcoin';

/** Leads from a report with Bitcoin in the headline to the Bitcoin page. */
export function MoreOnBitcoin({ headline }: Readonly<{ headline: string }>): JSX.Element | null {
  if (!mentionsBitcoin(headline)) {
    return null;
  }

  return (
    <PageSection>
      <SurfaceCard className="relative flex items-center justify-between gap-4 transition focus-within:border-white/30 hover:border-white/25 sm:p-6 lg:p-6">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold tracking-tight">
            <Link className="after:absolute after:inset-0 after:rounded-2xl" href={BITCOIN_PATH}>
              More on Bitcoin
            </Link>
          </h2>
          <p className="text-[0.95rem] text-muted">What moved it, day by day</p>
        </div>
        <span aria-hidden="true" className="text-2xl text-accent">
          ›
        </span>
      </SurfaceCard>
    </PageSection>
  );
}
