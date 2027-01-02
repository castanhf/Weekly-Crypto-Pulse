import { EMAIL_COLORS, escapeHtml } from '../email/email-theme';
import type { Signup } from '../email/resend';
import type { EditionRun } from './run-log';

const { accent, canvas, line, muted, paper, surface } = EMAIL_COLORS;

export type WeeklyNumbersInput = Readonly<{
  since: Date;
  until: Date;
  newsletter: ReadonlyArray<Signup>;
  waitlist: ReadonlyArray<Signup>;
  editions: ReadonlyArray<EditionRun>;
}>;

export type WeeklyNumbersEmail = Readonly<{ subject: string; html: string; text: string }>;

type Row = readonly [label: string, value: string];
type Section = Readonly<{ title: string; rows: ReadonlyArray<Row>; empty: string }>;

const usd = (value: number): string => `$${value.toFixed(2)}`;
const day = (date: Date): string => date.toISOString().slice(0, 10);

const describeEdition = ({ rounds, approved, placeholder, kind }: EditionRun): string => {
  if (placeholder) return 'no data, placeholder published';
  if (kind === 'weekly') return 'no editor';
  const label = `${rounds} ${rounds === 1 ? 'round' : 'rounds'}`;
  return approved ? label : `${label}, NOT approved by the editor`;
};

const countBySource = (signups: ReadonlyArray<Signup>): ReadonlyArray<Row> => {
  const counts = new Map<string, number>();
  for (const { source } of signups) {
    counts.set(source, (counts.get(source) ?? 0) + 1);
  }
  return [...counts].sort(([a, x], [b, y]) => y - x || a.localeCompare(b)).map(([source, count]) => [source, String(count)]);
};

/** The operator's weekly email: readers, where they came from, and what each report cost. */
export const composeWeeklyNumbersEmail = ({ since, until, newsletter, waitlist, editions }: WeeklyNumbersInput): WeeklyNumbersEmail => {
  const isNew = ({ createdAt }: Signup): boolean => new Date(createdAt) >= since;
  const active = (signups: ReadonlyArray<Signup>): number => signups.filter(({ unsubscribed }) => !unsubscribed).length;
  const summary = (signups: ReadonlyArray<Signup>): string => `${active(signups)} (+${signups.filter(isNew).length} new)`;
  const totalCost = usd(editions.reduce((sum, { costUsd }) => sum + costUsd, 0));

  const sections: ReadonlyArray<Section> = [
    {
      title: 'Readers',
      rows: [
        ['Newsletter', summary(newsletter)],
        ['Pro waitlist', summary(waitlist)]
      ],
      empty: ''
    },
    { title: 'New newsletter readers came from', rows: countBySource(newsletter.filter(isNew)), empty: 'Nobody new this week.' },
    { title: 'New waitlist names came from', rows: countBySource(waitlist.filter(isNew)), empty: 'Nobody new this week.' },
    {
      title: `Reports: ${totalCost} in total`,
      rows: editions.map((edition) => [`${edition.date} ${edition.kind}`, `${usd(edition.costUsd)}, ${describeEdition(edition)}`]),
      empty: 'No reports were generated.'
    }
  ];

  const period = `${day(since)} to ${day(until)}`;
  const note = 'Costs are an estimate from list prices. "direct" means the browser gave no source.';
  const subject = `[WCP] Weekly numbers: ${active(newsletter)} readers, ${totalCost}`;

  const text = [
    `Weekly numbers, ${period}`,
    ...sections.map(({ title, rows, empty }) => [title, ...(rows.length ? rows.map(([label, value]) => `- ${label}: ${value}`) : [empty])].join('\n')),
    note
  ].join('\n\n');

  const cell = `padding:10px 0;border-top:1px solid ${line};font-size:15px;line-height:1.4;vertical-align:top`;
  const sectionsHtml = sections
    .map(({ title, rows, empty }) => {
      const body = rows.length
        ? rows
            .map(
              ([label, value]) =>
                `<tr><td style="${cell};color:${muted}">${escapeHtml(label)}</td><td align="right" style="${cell};color:${paper};padding-left:12px">${escapeHtml(value)}</td></tr>`
            )
            .join('')
        : `<tr><td style="${cell};color:${muted}">${empty}</td></tr>`;
      return `<div style="background:${surface};border-radius:12px;padding:16px;margin:0 0 14px"><h2 style="font-size:16px;color:${paper};margin:0 0 10px">${escapeHtml(title)}</h2><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${body}</table></div>`;
    })
    .join('\n');

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:${canvas}">
<div style="background:${canvas};font-family:Arial,Helvetica,sans-serif;padding:20px 16px"><div style="max-width:560px;margin:0 auto">
<p style="font-size:13px;font-weight:700;letter-spacing:0.12em;color:${accent};margin:0">CRYPTO PULSE</p>
<h1 style="font-size:24px;line-height:1.2;color:${paper};margin:16px 0 4px">Weekly numbers</h1>
<p style="font-size:14px;color:${muted};margin:0 0 18px">${period}</p>
${sectionsHtml}
<p style="font-size:13px;line-height:1.5;color:${muted};margin:0">${escapeHtml(note)}</p>
</div></div>
</body>
</html>`;

  return { subject, html, text };
};
