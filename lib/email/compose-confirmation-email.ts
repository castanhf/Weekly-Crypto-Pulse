import type { SignupList } from '../signup/signup-list';
import { CONTACT_EMAIL, SITE_NAME } from '../site';
import { EMAIL_COLORS, escapeHtml } from './email-theme';

const { accent, canvas, muted, paper } = EMAIL_COLORS;

type ConfirmationEmailInput = Readonly<{ confirmUrl: string; list: SignupList; daily: boolean; linkHours: number }>;

export type ConfirmationEmail = Readonly<{ subject: string; html: string; text: string }>;

export const composeConfirmationEmail = ({ confirmUrl, list, daily, linkHours }: ConfirmationEmailInput): ConfirmationEmail => {
  const isWaitlist = list === 'waitlist';
  const heading = 'Confirm your email';
  // Somebody can ask for both lists, so the inbox has to tell the two emails apart.
  const subject = isWaitlist ? `${heading} for the Pro waitlist` : heading;
  const intro = isWaitlist
    ? `You asked to join the ${SITE_NAME} Pro waitlist. Confirm and we will email you when Pro opens.`
    : `You asked for the free ${daily ? 'weekly and daily reports' : 'weekly report'} from ${SITE_NAME}. Confirm and the next one is yours.`;
  const expiry = `This link works for ${linkHours} hours.`;
  const ignore = `Did not ask for this? Ignore this email and you will not ${isWaitlist ? 'join the list' : 'get the newsletter'}.`;
  const small = `font-size:13px;line-height:1.6;color:${muted};margin:0 0 10px`;

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="x-apple-disable-message-reformatting" />
<title>${subject}</title>
</head>
<body style="margin:0;padding:0;background:${canvas}">
<span style="display:none;max-height:0;overflow:hidden;mso-hide:all">${escapeHtml(intro)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${canvas};color:${paper};font-family:Arial,Helvetica,sans-serif">
<tr><td align="center" style="padding:20px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;text-align:left">
<tr><td>
<p style="font-size:13px;font-weight:700;letter-spacing:0.12em;color:${accent};margin:0">${escapeHtml(SITE_NAME.toUpperCase())}</p>
<h1 style="font-size:28px;font-weight:700;line-height:1.2;color:${paper};margin:24px 0 10px">${heading}</h1>
<p style="font-size:17px;line-height:1.5;color:#dbe3ee;margin:0 0 20px">${escapeHtml(intro)}</p>
<a href="${escapeHtml(confirmUrl)}" style="display:block;background:${accent};color:${canvas};font-size:17px;font-weight:700;line-height:1.3;text-align:center;text-decoration:none;padding:15px;border-radius:10px;margin:0 0 20px">Confirm my email</a>
<p style="${small}">${expiry}</p>
<p style="${small}">${ignore}</p>
<p style="${small}">Questions? <a href="mailto:${CONTACT_EMAIL}" style="color:${paper}">${CONTACT_EMAIL}</a></p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  const text = [intro, `Confirm my email: ${confirmUrl}`, expiry, ignore, `Questions? ${CONTACT_EMAIL}`].join('\n\n');

  return { subject, html, text };
};
