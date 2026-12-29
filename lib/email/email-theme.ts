export const EMAIL_COLORS = {
  accent: '#F7931A',
  canvas: '#0d1b2e',
  surface: '#132238',
  muted: '#94a3b8',
  paper: '#F5F7FA',
  line: '#25344a'
} as const;

export const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
