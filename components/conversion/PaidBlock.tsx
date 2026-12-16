import Link from 'next/link';

import { SurfaceCard } from '@/components/layout/page-shell';
import { ProComingSoonCta } from '@/components/pro/pro-cta';
import { getProProductDefinition } from '@/domain/pro-product';

type Props = {
  variant?: 'inline' | 'standalone';
};

// ---------------------------------------------------------------------------
// Inline variant — compact block at the end of report pages
// ---------------------------------------------------------------------------

function InlinePaidBlock(): JSX.Element {
  const { includes } = getProProductDefinition('singleIssue');

  return (
    <SurfaceCard className="space-y-6 border-accent/20 bg-gradient-to-br from-surface to-canvas/50 p-5 sm:p-7">
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">The Pro Pack</p>
        <h2 className="text-[1.35rem] font-semibold tracking-tight sm:text-[1.6rem]">
          The decision layer on top of the free report.
        </h2>
        <p className="max-w-2xl text-base leading-8 text-muted">
          The Pro Pack adds the signals this report doesn&apos;t publish: a decision memo, thesis checklist, risk review,
          and watchlist levels.
        </p>
      </div>

      <ul className="space-y-2.5">
        {includes.map((item) => (
          <li className="flex gap-3 text-sm leading-7 text-muted" key={item}>
            <span className="mt-0.5 shrink-0 font-semibold text-accent">✓</span>
            {item}
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start">
        <ProComingSoonCta />
        <Link
          className="inline-flex min-h-11 items-center text-sm font-medium text-muted underline underline-offset-4 hover:text-paper"
          href="/pro"
        >
          Compare plans
        </Link>
      </div>
    </SurfaceCard>
  );
}

// ---------------------------------------------------------------------------
// Standalone variant — more prominent block used on /pro as a final CTA
// ---------------------------------------------------------------------------

function StandalonePaidBlock(): JSX.Element {
  return (
    <div className="space-y-7">
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">The Pro Pack</p>
        <h2 className="text-[1.7rem] font-semibold tracking-tight sm:text-[2rem]">
          More depth for readers who want it.
        </h2>
      </div>

      <ProComingSoonCta />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Exported component
// ---------------------------------------------------------------------------

export function PaidBlock({ variant = 'inline' }: Props): JSX.Element {
  if (variant === 'standalone') {
    return <StandalonePaidBlock />;
  }
  return <InlinePaidBlock />;
}
