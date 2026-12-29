import type { DailyArtifact } from '../../domain/daily';
import type { Report } from '../../domain/report';
import { CONTACT_EMAIL, SITE_NAME } from '../site';
import { EMAIL_COLORS, escapeHtml } from './email-theme';

const { accent: ACCENT, canvas: CANVAS, surface: SURFACE, muted: MUTED, paper: PAPER, line: LINE } = EMAIL_COLORS;
const UP = '#4ade80';
const DOWN = '#f87171';

// Below 45 the Fear & Greed Index means fear, above 55 greed.
const FEAR_BELOW = 45;
const GREED_ABOVE = 55;

type Cadence = 'daily' | 'weekly';

const CADENCE_LABELS: Record<Cadence, string> = { daily: 'Daily', weekly: 'Weekly' };

// The same colours as the labels on the site.
const BADGE_STYLES: Record<Cadence, string> = {
  daily: 'color:#F7931A;background:#2a2622;border:1px solid #7a5120',
  weekly: 'color:#93c5fd;background:#16325a;border:1px solid #2c5f9e'
};

export type Stat = Readonly<{ label: string; value: string; color: string }>;

export type NewsletterCopy = Readonly<{
  cadence: Cadence;
  subject: string;
  hook: string;
  alsoInside: ReadonlyArray<Readonly<{ lead?: string; detail: string }>>;
  stats: ReadonlyArray<Stat>;
  reportUrl: string;
  unsubscribeUrl?: string;
}>;

export type NewsletterEmail = Readonly<{ subject: string; htmlBody: string; plaintextBody: string }>;

export const firstSentence = (text: string): string => text.split(/(?<=[.!?])\s+(?=[A-Z])/)[0] ?? text;

const toMoveStat = (label: string, changePct: number): Stat => ({
  label,
  value: `${changePct >= 0 ? '+' : '−'}${Math.abs(changePct).toFixed(1)}%`,
  color: changePct >= 0 ? UP : DOWN
});

const fearGreedColor = (index: number): string => {
  if (index < FEAR_BELOW) return DOWN;
  return index > GREED_ABOVE ? UP : PAPER;
};

type Move = Readonly<{ symbol: string; name: string; changePct: number }>;

type StatsInput = Readonly<{
  bitcoin: Move | undefined;
  movers: ReadonlyArray<Move>;
  period: string;
  snapshot: Report['marketSnapshot'] | DailyArtifact['snapshot'];
}>;

/** Bitcoin, Fear & Greed, and the coin that moved most in either direction. */
export const buildStats = ({ bitcoin, movers, period, snapshot: { fearGreedIndex } }: StatsInput): ReadonlyArray<Stat> => {
  const [biggestMove] = movers
    .filter((mover) => mover.symbol !== 'BTC')
    .sort((left, right) => Math.abs(right.changePct) - Math.abs(left.changePct));

  return [
    ...(bitcoin ? [toMoveStat(`${bitcoin.name}, ${period}`, bitcoin.changePct)] : []),
    { label: 'Fear & Greed', value: `${fearGreedIndex} / 100`, color: fearGreedColor(fearGreedIndex) },
    ...(biggestMove ? [toMoveStat(`${biggestMove.name}, ${period}`, biggestMove.changePct)] : [])
  ];
};

const renderStat = ({ label, value, color }: Stat, width: number): string =>
  `<td width="${width}%" align="center" style="background:${SURFACE};border:1px solid ${LINE};border-radius:12px;padding:12px 4px">
<div style="font-size:11px;line-height:1.4;color:${MUTED}">${escapeHtml(label)}</div>
<div style="font-size:19px;line-height:1.4;font-weight:700;color:${color}">${escapeHtml(value)}</div>
</td>`;

const renderAlsoInside = (items: NewsletterCopy['alsoInside']): string =>
  items.length === 0
    ? ''
    : `<p style="font-size:12px;font-weight:700;letter-spacing:0.1em;color:${MUTED};margin:0 0 8px">ALSO INSIDE</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 4px">
${items
  .map(
    ({ lead, detail }) =>
      `<tr><td style="padding:11px 0;border-top:1px solid ${LINE};font-size:15px;line-height:1.45;color:${MUTED}">${lead ? `<strong style="color:${PAPER}">${escapeHtml(lead)}</strong> ` : ''}${escapeHtml(detail)}</td></tr>`
  )
  .join('\n')}
</table>`;

const renderHtml = ({ cadence, subject, hook, alsoInside, stats, reportUrl, unsubscribeUrl }: NewsletterCopy): string => `<!doctype html>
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
<td align="right"><span style="font-size:11px;font-weight:700;letter-spacing:0.1em;${BADGE_STYLES[cadence]};border-radius:99px;padding:4px 10px">${cadence.toUpperCase()}</span></td>
</tr></table>
<h1 style="font-size:28px;font-weight:700;line-height:1.2;letter-spacing:-0.01em;color:${PAPER};margin:24px 0 10px">${escapeHtml(subject)}</h1>
<p style="font-size:17px;line-height:1.5;color:#dbe3ee;margin:0 0 20px">${escapeHtml(hook)}</p>
<a href="${reportUrl}" style="display:block;background:${ACCENT};color:${CANVAS};font-size:17px;font-weight:700;line-height:1.3;text-align:center;text-decoration:none;padding:15px;border-radius:10px">Read the full ${cadence} report →</a>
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

const renderPlaintext = ({ cadence, subject, hook, alsoInside, stats, reportUrl, unsubscribeUrl }: NewsletterCopy): string =>
  [
    `${SITE_NAME} — ${CADENCE_LABELS[cadence]}`,
    subject,
    hook,
    `Read the full ${cadence} report: ${reportUrl}`,
    stats.map(({ label, value }) => `${label}: ${value}`).join('\n'),
    ...(alsoInside.length > 0 ? [`Also inside:\n${alsoInside.map(({ lead, detail }) => `- ${lead ? `${lead} ` : ''}${detail}`).join('\n')}`] : []),
    [
      '---',
      `Questions or ideas? Reply, or write to ${CONTACT_EMAIL}`,
      ...(unsubscribeUrl ? [`Unsubscribe or choose what you get: ${unsubscribeUrl}`] : []),
      'Information only, not investment advice.'
    ].join('\n')
  ].join('\n\n');

/** The one layout for every newsletter: a hook, the button, three numbers and a few reasons to open the report. */
export const renderNewsletter = (copy: NewsletterCopy): NewsletterEmail => ({
  subject: copy.subject,
  htmlBody: renderHtml(copy),
  plaintextBody: renderPlaintext(copy)
});
