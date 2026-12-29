import type { Metadata } from 'next';
import Link from 'next/link';

import { SurfaceCard } from '@/components/layout/page-shell';
import { editorialLabelClassName, getCtaClassName } from '@/components/layout/ui-primitives';
import { getReportHeadline } from '@/lib/reports/report-headline';
import { getLatestReport } from '@/lib/reports/report-repository';

export const metadata: Metadata = {
  title: 'You are in',
  robots: { index: false, follow: false }
};

export default function SignupConfirmedPage(): JSX.Element {
  const latestReport = getLatestReport();

  return (
    <div className="max-w-md space-y-5">
      <h1 className="text-[2rem] font-semibold leading-tight tracking-tight">You are in.</h1>
      <p className="text-base leading-7 text-muted">
        Your first weekly report arrives on <strong className="font-semibold text-paper">Monday</strong>.
        {latestReport ? ' Until then, here is the latest one:' : null}
      </p>
      {latestReport ? (
        <SurfaceCard className="space-y-4">
          <p className={editorialLabelClassName}>{latestReport.metadata.weekLabel}</p>
          <h2 className="text-xl font-semibold leading-snug tracking-tight">{getReportHeadline(latestReport.metadata.title)}</h2>
          <Link
            className={getCtaClassName({ className: 'min-h-12 w-full text-base font-semibold' })}
            href={`/reports/${latestReport.metadata.slug}`}
          >
            Read it now
          </Link>
        </SurfaceCard>
      ) : null}
    </div>
  );
}
