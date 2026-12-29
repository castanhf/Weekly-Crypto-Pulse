import { describe, expect, test } from 'vitest';

import { resolveSignupSource, sanitizeSource } from '@/lib/signup/signup-source';

const landing = { search: '', referrer: '', hostname: 'site.example' };

describe('resolveSignupSource', () => {
  test.each([
    [{ ...landing, search: '?utm_source=X', referrer: 'https://www.google.com/' }, 'x'],
    [{ ...landing, referrer: 'https://www.google.com/search' }, 'google.com'],
    [{ ...landing, referrer: 'https://site.example/reports' }, 'direct'],
    [{ ...landing, referrer: 'not a url' }, 'direct'],
    [landing, 'direct']
  ])('%o is "%s"', (input, expected) => {
    expect(resolveSignupSource(input)).toBe(expected);
  });
});

describe('sanitizeSource', () => {
  test.each([
    ['<script>alert(1)</script>', 'script-alert-1-script'],
    ['a'.repeat(80), 'a'.repeat(50)],
    ['  ', 'direct'],
    [{ a: 1 }, 'direct'],
    [undefined, 'direct']
  ])('%o becomes "%s"', (input, expected) => {
    expect(sanitizeSource(input)).toBe(expected);
  });
});
