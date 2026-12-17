import { describe, expect, it } from 'vitest';

import { previousUtcDate, resolveDailyTargetDate, utcDayWindow } from './target-date';

describe('previousUtcDate', () => {
  it('returns the UTC day before the given instant', () => {
    expect(previousUtcDate(new Date('2026-12-17T06:00:00Z'))).toBe('2026-12-16');
  });

  it('uses UTC, not local time, around midnight', () => {
    expect(previousUtcDate(new Date('2026-12-17T00:00:00Z'))).toBe('2026-12-16');
    expect(previousUtcDate(new Date('2026-12-16T23:59:59Z'))).toBe('2026-12-15');
  });

  it('crosses month and year boundaries', () => {
    expect(previousUtcDate(new Date('2027-01-01T06:00:00Z'))).toBe('2026-12-31');
    expect(previousUtcDate(new Date('2028-03-01T06:00:00Z'))).toBe('2028-02-29');
  });
});

describe('resolveDailyTargetDate', () => {
  const now = new Date('2026-12-17T06:57:00Z');

  it('defaults to the previous UTC day (D-18)', () => {
    expect(resolveDailyTargetDate({}, now)).toBe('2026-12-16');
  });

  it('uses DAILY_TARGET_DATE when set', () => {
    expect(resolveDailyTargetDate({ DAILY_TARGET_DATE: ' 2026-12-10 ' }, now)).toBe('2026-12-10');
  });

  it('ignores an empty DAILY_TARGET_DATE', () => {
    expect(resolveDailyTargetDate({ DAILY_TARGET_DATE: '' }, now)).toBe('2026-12-16');
  });

  it('rejects malformed or impossible dates', () => {
    expect(() => resolveDailyTargetDate({ DAILY_TARGET_DATE: '17-12-2026' }, now)).toThrow(/Invalid DAILY_TARGET_DATE/);
    expect(() => resolveDailyTargetDate({ DAILY_TARGET_DATE: '2026-02-30' }, now)).toThrow(/Invalid DAILY_TARGET_DATE/);
  });
});

describe('utcDayWindow', () => {
  it('spans one UTC day, end exclusive', () => {
    const { startMs, endMs } = utcDayWindow('2026-12-16');
    expect(new Date(startMs).toISOString()).toBe('2026-12-16T00:00:00.000Z');
    expect(new Date(endMs).toISOString()).toBe('2026-12-17T00:00:00.000Z');
  });

  it('rejects an invalid date', () => {
    expect(() => utcDayWindow('2026-13-01')).toThrow(/Invalid date/);
  });
});
