const MAX_SOURCE_LENGTH = 50;

export const DIRECT_SOURCE = 'direct';

export const sanitizeSource = (value: unknown): string =>
  (typeof value === 'string' ? value : '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_SOURCE_LENGTH) || DIRECT_SOURCE;

type Landing = Readonly<{ search: string; referrer: string; hostname: string }>;

/** Where the visit came from: the link's utm_source, else the referring site, else "direct". */
export const resolveSignupSource = ({ search, referrer, hostname }: Landing): string => {
  const utmSource = new URLSearchParams(search).get('utm_source');
  if (utmSource) {
    return sanitizeSource(utmSource);
  }

  const referrerHostname = URL.canParse(referrer) ? new URL(referrer).hostname : '';
  return referrerHostname === hostname ? DIRECT_SOURCE : sanitizeSource(referrerHostname.replace(/^www\./, ''));
};
