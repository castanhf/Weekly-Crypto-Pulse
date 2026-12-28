import type { Metadata } from 'next';
import Link from 'next/link';

import { ContentWidth, PageHeader, PageSection, PageShell, SurfaceCard } from '@/components/layout/page-shell';
import { ArtifactKindBadge } from '@/components/reports/artifact-kind-badge';
import { formatIsoDate } from '@/components/reports/report-formatters';
import type { Artifact } from '@/lib/reports/artifact-types';
import { loadAllArtifacts } from '@/lib/reports/artifact-repository';
import { getReportHeadline } from '@/lib/reports/report-headline';
import { createReportsArchiveMetadata } from '@/lib/seo';

export const metadata: Metadata = createReportsArchiveMetadata();

const archiveCtaClassName =
  'inline-flex min-h-11 items-center justify-center rounded-xl border border-accent px-4 py-3 text-center text-sm font-medium transition hover:bg-accent hover:text-ink';

function ArtifactCard({ artifact }: { artifact: Artifact }): JSX.Element {
  const href = `/reports/${artifact.slug}`;

  if (artifact.kind === 'daily') {
    const { daily } = artifact;

    return (
      <SurfaceCard className="space-y-4 p-5 sm:space-y-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted">
            Covers {formatIsoDate(daily.publishedAt)} (UTC)
          </p>
          <ArtifactKindBadge kind="daily" />
        </div>
        <div className="space-y-3">
          <h2 className="text-[1.1rem] font-semibold tracking-tight sm:text-[1.35rem]">
            <Link className="transition hover:text-muted" href={href}>
              {daily.headline}
            </Link>
          </h2>
          <p className="text-base leading-7 text-muted sm:leading-8">{daily.summary}</p>
        </div>
        <Link className="inline-flex min-h-11 items-center text-sm font-medium text-paper underline underline-offset-4" href={href}>
          Read daily briefing
        </Link>
      </SurfaceCard>
    );
  }

  const { report } = artifact;
  const { metadata: meta } = report;

  return (
    <SurfaceCard className="space-y-5 p-5 sm:space-y-6 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-paper">{meta.weekLabel}</p>
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted">Published {formatIsoDate(meta.publishedAt)}</p>
        </div>
        <ArtifactKindBadge kind="weekly" />
      </div>
      <div className="space-y-3">
        <h2 className="text-[1.3rem] font-semibold tracking-tight sm:text-[1.75rem]">
          <Link className="transition hover:text-muted" href={href}>
            {getReportHeadline(meta.title)}
          </Link>
        </h2>
        <p className="text-base leading-7 text-muted sm:leading-8">{meta.summary}</p>
      </div>
      <Link className="inline-flex min-h-11 items-center text-sm font-medium text-paper underline underline-offset-4" href={href}>
        Read free report
      </Link>
    </SurfaceCard>
  );
}

export default function ReportsPage(): JSX.Element {
  const artifacts = loadAllArtifacts();

  return (
    <PageShell>
      <PageHeader
        className="rounded-[2rem] border border-white/10 bg-gradient-to-br from-surface via-surface to-canvas/50 px-5 py-7 shadow-[0_20px_50px_rgba(0,0,0,0.4)] sm:px-8 sm:py-9"
        description="Every report is free to read. Newest first."
        eyebrow="Reports archive"
        title="All reports, free to read."
      />

      <PageSection>
        <ContentWidth className="mx-auto" size="feature">
          <div className="grid gap-6 lg:gap-8 xl:grid-cols-[minmax(0,1.8fr)_minmax(18rem,0.8fr)] xl:items-start">
            <ul className="space-y-4 sm:space-y-5">
              {artifacts.map((artifact) => (
                <li key={artifact.slug}>
                  <ArtifactCard artifact={artifact} />
                </li>
              ))}
            </ul>

            <aside className="space-y-4 xl:sticky xl:top-24">
              <SurfaceCard className="space-y-5 bg-surface p-5 sm:p-6">
                <h2 className="text-lg font-semibold tracking-tight">How to use the archive</h2>
                <p className="text-base leading-8 text-muted">
                  Every report here is free to read. Weekly reports cover what happened in crypto markets that week and
                  what it meant. Daily briefings track significant moves as they happen. If you want the decision layer —
                  more detail on what to watch — head over to the{' '}
                  <span className="font-semibold text-paper">Pro</span> page.
                </p>
                <Link className={archiveCtaClassName} href="/pro">
                  Compare Weekly Pro and Monthly Bundle
                </Link>
              </SurfaceCard>
            </aside>
          </div>
        </ContentWidth>
      </PageSection>
    </PageShell>
  );
}
