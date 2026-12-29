import { formatIsoDate } from '@/components/reports/report-formatters';
import type { Artifact } from '@/lib/reports/artifact-types';
import { getReportHeadline } from '@/lib/reports/report-headline';

type ArtifactListing = Readonly<{
  dateLabel: string;
  summary: string;
  title: string;
}>;

type ArtifactMonth = Readonly<{
  label: string;
  artifacts: ReadonlyArray<Artifact>;
}>;

/** What a list shows about a weekly report or a daily briefing. */
export const getArtifactListing = (artifact: Artifact): ArtifactListing => {
  if (artifact.kind === 'daily') {
    const { headline, publishedAt, summary } = artifact.daily;
    return { dateLabel: `Covers ${formatIsoDate(publishedAt)}`, summary, title: headline };
  }

  const { summary, title, weekLabel } = artifact.report.metadata;
  return { dateLabel: weekLabel, summary, title: getReportHeadline(title) };
};

/** Groups by calendar month and keeps the order of the list. */
export const groupArtifactsByMonth = (artifacts: ReadonlyArray<Artifact>): ReadonlyArray<ArtifactMonth> => {
  const months = new Map<string, Artifact[]>();

  for (const artifact of artifacts) {
    const label = new Date(`${artifact.publishedAt.slice(0, 7)}-01T00:00:00.000Z`).toLocaleDateString('en-US', {
      month: 'long',
      timeZone: 'UTC',
      year: 'numeric'
    });
    months.set(label, [...(months.get(label) ?? []), artifact]);
  }

  return [...months].map(([label, monthArtifacts]) => ({ label, artifacts: monthArtifacts }));
};
