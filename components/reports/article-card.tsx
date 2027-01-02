import Link from 'next/link';

import { SurfaceCard } from '@/components/layout/page-shell';
import { ArtifactKindBadge } from '@/components/reports/artifact-kind-badge';
import { getArtifactListing } from '@/components/reports/artifact-listing';
import type { Artifact } from '@/lib/reports/artifact-types';

/** One report in the list. The title link covers the whole card, so a tap anywhere opens it. */
export function ArticleCard({ artifact }: Readonly<{ artifact: Artifact }>): JSX.Element {
  const { dateLabel, summary, title } = getArtifactListing(artifact);

  return (
    <SurfaceCard className="relative space-y-3 p-[1.125rem] transition focus-within:border-white/30 hover:border-white/25 sm:p-6 lg:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-[0.08em] text-muted">{dateLabel}</p>
        <ArtifactKindBadge kind={artifact.kind} />
      </div>
      <h2 className="text-[1.2rem] font-semibold leading-snug tracking-tight sm:text-[1.4rem]">
        <Link className="after:absolute after:inset-0 after:rounded-2xl" href={`/reports/${artifact.slug}`}>
          {title}
        </Link>
      </h2>
      <p className="line-clamp-3 text-[0.95rem] leading-relaxed text-muted sm:text-base">{summary}</p>
    </SurfaceCard>
  );
}
