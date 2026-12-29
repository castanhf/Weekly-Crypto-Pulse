import type { EmailTeaser, Mover, Report } from '../../domain/report';
import { CONTACT_EMAIL, SITE_NAME, SITE_URL } from '../site';

const ACCENT = '#F7931A';
const CANVAS = '#0d1b2e';
const SURFACE = '#132238';
const MUTED = '#94a3b8';
const PAPER = '#F5F7FA';
const LINE = '#25344a';
const UP = '#4ade80';
const DOWN = '#f87171';

// Below 45 the Fear & Greed Index means fear, above 55 greed.
const FEAR_BELOW = 45;
const GREED_ABOVE = 55;

type Stat = Readonly<{ label: string; value: string; color: string }>;

type WeeklyEmailCopy = Readonly<{
  subject: string;
  hook: string;
  alsoInside: EmailTeaser['alsoInside'];
  stats: ReadonlyArray<Stat>;
  reportUrl: string;
  unsubscribeUrl?: string;
}>;

const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const extractHeadline = (report: Report): string => {
  const colon = report.metadata.title.indexOf(':');
  return colon >= 0 ? report.metadata.title.slice(colon + 1).trim() : report.metadata.title;
};

const firstSentence = (text: string): string => text.split(/(?<=[.!?])\s+(?=[A-Z])/)[0] ?? text;

const toMoverStat = ({ name, changePct7d }: Mover): Stat => ({
  label: `${name}, 7 days`,
  value: `${changePct7d >= 0 ? '+' : '−'}${Math.abs(changePct7d).toFixed(1)}%`,
  color: changePct7d >= 0 ? UP : DOWN
});

const fearGreedColor = (index: number): string => {
  if (index < FEAR_BELOW) return DOWN;
  return index > GREED_ABOVE ? UP : PAPER;
};

const buildStats = ({ movers, marketSnapshot }: Report): ReadonlyArray<Stat> => {
  const bitcoin = movers.find((mover) => mover.symbol === 'BTC');
  const [biggestMove] = movers
    .filter((mover) => mover.symbol !== 'BTC')
    .sort((left, right) => Math.abs(right.changePct7d) - Math.abs(left.changePct7d));

  return [
    ...(bitcoin ? [toMoverStat(bitcoin)] : []),
    { label: 'Fear & Greed', value: `${marketSnapshot.fearGreedIndex} / 100`, color: fearGreedColor(marketSnapshot.fearGreedIndex) },
    ...(biggestMove ? [toMoverStat(biggestMove)] : [])
  ];
};

const renderStat = ({ label, value, color }: Stat, width: number): string =>
  `<td width="${width}%" align="center" style="background:${SURFACE};border:1px solid ${LINE};border-radius:12px;padding:12px 4px">
<div style="font-size:11px;line-height:1.4;color:${MUTED}">${escapeHtml(label)}</div>
<div style="font-size:19px;line-height:1.4;font-weight:700;color:${color}">${escapeHtml(value)}</div>
</td>`;

const renderAlsoInside = (items: EmailTeaser['alsoInside']): string =>
  items.length === 0
    ? ''
    : `<p style="font-size:12px;font-weight:700;letter-spacing:0.1em;color:${MUTED};margin:0 0 8px">ALSO INSIDE</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 4px">
${items
  .map(
    ({ lead, detail }) =>
      `<tr><td style="padding:11px 0;border-top:1px solid ${LINE};font-size:15px;line-height:1.45;color:${MUTED}"><strong style="color:${PAPER}">${escapeHtml(lead)}</strong> ${escapeHtml(detail)}</td></tr>`
  )
  .join('\n')}
</table>`;

const renderHtml = ({ subject, hook, alsoInside, stats, reportUrl, unsubscribeUrl }: WeeklyEmailCopy): string => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="x-apple-disable-message-reformatting" />
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:${CANVAS}">
<span style="display:none;max-height:0;overflow:hidden;mso-hide:all">${escapeHtml(hook)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CANVAS};color:${PAPER};font-family:Arial,Helvetica,sans-serif">
<tr><td align="center" style="padding:20px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;text-align:left">
<tr><td>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="font-size:13px;font-weight:700;letter-spacing:0.12em;color:${ACCENT}">${escapeHtml(SITE_NAME.toUpperCase())}</td>
<td align="right"><span style="font-size:11px;font-weight:700;letter-spacing:0.1em;color:#93c5fd;background:#16325a;border:1px solid #2c5f9e;border-radius:99px;padding:4px 10px">WEEKLY</span></td>
</tr></table>
<h1 style="font-size:28px;font-weight:700;line-height:1.2;letter-spacing:-0.01em;color:${PAPER};margin:24px 0 10px">${escapeHtml(subject)}</h1>
<p style="font-size:17px;line-height:1.5;color:#dbe3ee;margin:0 0 20px">${escapeHtml(hook)}</p>
<a href="${reportUrl}" style="display:block;background:${ACCENT};color:${CANVAS};font-size:17px;font-weight:700;line-height:1.3;text-align:center;text-decoration:none;padding:15px;border-radius:10px">Read the full weekly report →</a>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0"><tr>
${stats.map((stat) => renderStat(stat, Math.floor(96 / stats.length))).join('\n<td width="8"></td>\n')}
</tr></table>
${renderAlsoInside(alsoInside)}
<p style="border-top:1px solid ${LINE};padding-top:14px;font-size:12px;line-height:1.75;color:${MUTED};margin:0">
Questions or ideas? Reply, or write to <a href="mailto:${CONTACT_EMAIL}" style="color:${PAPER}">${CONTACT_EMAIL}</a><br />
${unsubscribeUrl ? `<a href="${unsubscribeUrl}" style="color:${MUTED}">Unsubscribe or choose what you get</a><br />\n` : ''}Information only, not investment advice.
</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

const renderPlaintext = ({ subject, hook, alsoInside, stats, reportUrl, unsubscribeUrl }: WeeklyEmailCopy): string =>
  [
    `${SITE_NAME} — Weekly`,
    subject,
    hook,
    `Read the full weekly report: ${reportUrl}`,
    stats.map(({ label, value }) => `${label}: ${value}`).join('\n'),
    ...(alsoInside.length > 0 ? [`Also inside:\n${alsoInside.map(({ lead, detail }) => `- ${lead} ${detail}`).join('\n')}`] : []),
    [
      '---',
      `Questions or ideas? Reply, or write to ${CONTACT_EMAIL}`,
      ...(unsubscribeUrl ? [`Unsubscribe or choose what you get: ${unsubscribeUrl}`] : []),
      'Information only, not investment advice.'
    ].join('\n')
  ].join('\n\n');

export type WeeklyEmailComposition = {
  subject: string;
  htmlBody: string;
  plaintextBody: string;
};

/** A short email whose only job is to get the report opened. Reports without a teaser use their headline and summary. */
export const composeWeeklyEmail = (report: Report, options: Readonly<{ unsubscribeUrl?: string }> = {}): WeeklyEmailComposition => {
  const copy: WeeklyEmailCopy = {
    subject: report.emailTeaser?.subject ?? extractHeadline(report),
    hook: report.emailTeaser?.hook ?? firstSentence(report.metadata.summary),
    alsoInside: report.emailTeaser?.alsoInside ?? [],
    stats: buildStats(report),
    reportUrl: `${SITE_URL}/reports/${report.metadata.slug}`,
    ...(options.unsubscribeUrl ? { unsubscribeUrl: options.unsubscribeUrl } : {})
  };

  return { subject: copy.subject, htmlBody: renderHtml(copy), plaintextBody: renderPlaintext(copy) };
};
