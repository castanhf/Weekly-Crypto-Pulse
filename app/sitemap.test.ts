import { describe, expect, it } from 'vitest';

import sitemap from './sitemap';
import { getAllReports } from '@/lib/reports/report-repository';
import { loadAllArtifacts } from '@/lib/reports/artifact-repository';

describe('sitemap', () => {
  it('contains all static discoverable routes', () => {
    const entries = sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls.some((u) => u.endsWith('/reports'))).toBe(true);
    expect(urls.some((u) => u.endsWith('/reports/archive'))).toBe(true);
    expect(urls.some((u) => u.endsWith('/coins/bitcoin'))).toBe(true);
    // The root only redirects, so it does not belong in the sitemap.
    expect(urls.some((u) => new URL(u).pathname === '/')).toBe(false);
    expect(urls.some((u) => u.endsWith('/pro'))).toBe(true);
  });

  it('contains all weekly report slugs', () => {
    const entries = sitemap();
    const urls = entries.map((e) => e.url);
    const weeklyReports = getAllReports();

    for (const report of weeklyReports) {
      expect(urls.some((u) => u.includes(`/reports/${report.metadata.slug}`))).toBe(true);
    }
  });

  it('contains every daily report, once', () => {
    const urls = sitemap().map((e) => e.url);
    const dailies = loadAllArtifacts().filter((a) => a.kind === 'daily');

    expect(dailies.length).toBeGreaterThan(30);
    for (const { slug } of dailies) {
      expect(urls.filter((u) => u.endsWith(`/reports/${slug}`))).toHaveLength(1);
    }
  });

  it('all URLs are absolute', () => {
    const entries = sitemap();

    for (const entry of entries) {
      expect(entry.url).toMatch(/^https?:\/\//);
    }
  });

  it('weekly and daily entries have lastModified', () => {
    const entries = sitemap();

    const reportEntries = entries.filter((e) => {
      const slug = e.url.split('/reports/')[1];
      return slug !== undefined && slug !== 'archive';
    });

    for (const entry of reportEntries) {
      expect(entry.lastModified).toBeDefined();
    }
  });
});
