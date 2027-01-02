import { describe, expect, test } from 'vitest';

import { getArtifactListing, groupArtifactsByMonth } from '@/components/reports/artifact-listing';
import { loadAllArtifacts } from '@/lib/reports/artifact-repository';

const artifacts = loadAllArtifacts();

describe('getArtifactListing', () => {
  test('labels dailies by the day they cover and weeklies by their week', () => {
    const daily = getArtifactListing(artifacts.find((artifact) => artifact.kind === 'daily')!);
    const weekly = getArtifactListing(artifacts.find((artifact) => artifact.kind === 'weekly')!);
    expect(daily.dateLabel).toMatch(/^Covers [A-Z][a-z]{2} \d{1,2}, \d{4}$/);
    expect(weekly.dateLabel).toMatch(/^Week of /);
    expect(weekly.title).not.toMatch(/^Weekly Crypto Pulse/);
  });
});

describe('groupArtifactsByMonth', () => {
  test('keeps every report, in order, under its own month', () => {
    const months = groupArtifactsByMonth(artifacts);
    expect(months.flatMap((month) => month.artifacts)).toEqual(artifacts);
    expect(new Set(months.map((month) => month.label)).size).toBe(months.length);
    expect(months[0]!.label).toMatch(/^[A-Z][a-z]+ \d{4}$/);
    for (const { artifacts: monthArtifacts } of months) {
      expect(new Set(monthArtifacts.map((artifact) => artifact.publishedAt.slice(0, 7))).size).toBe(1);
    }
  });
});
