import type { Report } from '../../domain/report';
import { SITE_URL } from '../site';
import { buildStats, firstSentence, renderNewsletter, type NewsletterEmail } from './newsletter-layout';

const extractHeadline = (report: Report): string => {
  const colon = report.metadata.title.indexOf(':');
  return colon >= 0 ? report.metadata.title.slice(colon + 1).trim() : report.metadata.title;
};

/** A short email whose only job is to get the report opened. Reports without a teaser use their headline and summary. */
export const composeWeeklyEmail = (report: Report, options: Readonly<{ unsubscribeUrl?: string }> = {}): NewsletterEmail => {
  const movers = report.movers.map(({ symbol, name, changePct7d }) => ({ symbol, name, changePct: changePct7d }));

  return renderNewsletter({
    cadence: 'weekly',
    subject: report.emailTeaser?.subject ?? extractHeadline(report),
    hook: report.emailTeaser?.hook ?? firstSentence(report.metadata.summary),
    alsoInside: report.emailTeaser?.alsoInside ?? [],
    stats: buildStats({
      bitcoin: movers.find(({ symbol }) => symbol === 'BTC'),
      movers,
      period: '7 days',
      snapshot: report.marketSnapshot
    }),
    reportUrl: `${SITE_URL}/reports/${report.metadata.slug}`,
    ...options
  });
};
