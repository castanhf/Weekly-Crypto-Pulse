import { describe, expect, test } from 'vitest';

import { getReportHeadline } from '@/lib/reports/report-headline';

describe('getReportHeadline', () => {
  test('drops the series name', () => {
    expect(getReportHeadline('Weekly Crypto Pulse: Bitcoin rebounds')).toBe('Bitcoin rebounds');
  });

  test('keeps later colons in the headline', () => {
    expect(getReportHeadline('Weekly Crypto Pulse: Year in review: what held')).toBe('Year in review: what held');
  });

  test('returns a title without a series name unchanged', () => {
    expect(getReportHeadline('Bitcoin rebounds')).toBe('Bitcoin rebounds');
  });
});
