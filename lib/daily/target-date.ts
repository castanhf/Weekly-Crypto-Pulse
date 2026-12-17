/**
 * Which UTC day a daily covers (D-18).
 *
 * The daily is a morning paper: the run that starts around 06:00 UTC covers
 * the previous UTC day, and the artifact's date (`publishedAt`, the slug
 * prefix) is that day. `DAILY_TARGET_DATE` overrides the default.
 */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

const isRealDate = (value: string): boolean => {
  if (!ISO_DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

/** The UTC day before `now`, as YYYY-MM-DD. */
export const previousUtcDate = (now: Date = new Date()): string =>
  new Date(now.getTime() - DAY_MS).toISOString().slice(0, 10);

/**
 * The day a daily run covers: `DAILY_TARGET_DATE` when set, otherwise the
 * previous UTC day.
 */
export const resolveDailyTargetDate = (
  env: Readonly<Record<string, string | undefined>> = process.env,
  now: Date = new Date()
): string => {
  const override = env['DAILY_TARGET_DATE']?.trim();
  if (override) {
    if (!isRealDate(override)) {
      throw new Error(`Invalid DAILY_TARGET_DATE: "${override}". Expected YYYY-MM-DD.`);
    }
    return override;
  }
  return previousUtcDate(now);
};

/** Start (inclusive) and end (exclusive) of a UTC day, in epoch milliseconds. */
export const utcDayWindow = (date: string): { readonly startMs: number; readonly endMs: number } => {
  if (!isRealDate(date)) throw new Error(`Invalid date: "${date}". Expected YYYY-MM-DD.`);
  const startMs = Date.parse(`${date}T00:00:00Z`);
  return { startMs, endMs: startMs + DAY_MS };
};
