import type { Metadata } from 'next';
import Link from 'next/link';

import { ContentWidth } from '@/components/layout/page-shell';
import { ArtifactKindBadge } from '@/components/reports/artifact-kind-badge';
import { getArtifactListing, groupArtifactsByMonth } from '@/components/reports/artifact-listing';
import { loadAllArtifacts } from '@/lib/reports/artifact-repository';
import { createReportsArchiveMetadata } from '@/lib/seo';

export const metadata: Metadata = createReportsArchiveMetadata();

export default function ReportsArchivePage(): JSX.Element {
  const artifacts = loadAllArtifacts();

  return (
    <ContentWidth className="mx-auto space-y-8 sm:space-y-10" size="copy">
      <header className="space-y-2">
        <h1 className="text-[1.6rem] font-semibold leading-tight tracking-tight sm:text-[2.5rem]">All reports</h1>
        <p className="text-[0.95rem] leading-normal text-muted sm:text-lg">{artifacts.length} reports, newest first. Free to read.</p>
      </header>

      {groupArtifactsByMonth(artifacts).map((month) => (
        <section className="space-y-2" key={month.label}>
          <h2 className="text-lg font-semibold tracking-tight">{month.label}</h2>
          <ul className="divide-y divide-white/10 border-y border-white/10">
            {month.artifacts.map((artifact) => {
              const { dateLabel, title } = getArtifactListing(artifact);

              return (
                <li key={artifact.slug}>
                  <Link className="block space-y-1.5 py-3.5 transition hover:bg-white/5" href={`/reports/${artifact.slug}`}>
                    <span className="flex items-center justify-between gap-3 text-xs font-medium uppercase tracking-[0.08em] text-muted">
                      {dateLabel}
                      <ArtifactKindBadge kind={artifact.kind} />
                    </span>
                    <span className="block text-base font-medium leading-snug">{title}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </ContentWidth>
  );
}
