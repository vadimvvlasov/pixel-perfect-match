// Weeks per bin of a request: `fieldsr pipeline` keeps the clearest Sentinel-2 date of each bin of whole weeks counted
// from the interval start (`--bin-days 7 × weeks`); 0 = every clear date, no bins.

/** What the form offers (the API takes 0 .. MAX_BIN_WEEKS). */
export const BIN_WEEKS_CHOICES: readonly number[] = [0, 1, 2, 3, 4];

/**
 * The default bin by the interval's length (days, both ends included): the first row whose `maxDays` it fits, else
 * `BIN_WEEKS_LONGER`. Chosen by the owner (fieldsr T53, A60): 2 weeks = 1 week in quality on a US season, with 30 %
 * fewer dates; 4 for a year is not measured.
 */
export const BIN_WEEKS_BY_INTERVAL: readonly { maxDays: number; weeks: number }[] = [
  { maxDays: 62, weeks: 1 }, // up to ~2 months
  { maxDays: 214, weeks: 2 }, // up to ~7 months: a US season, 1 March – 30 September, is 214 days
];
export const BIN_WEEKS_LONGER = 4;

/** The default weeks per bin of an interval (YYYY-MM-DD); an unreadable or reversed one counts as short. */
export function defaultBinWeeks(start: string, end: string): number {
  const days = Math.round((Date.parse(end) - Date.parse(start)) / 86_400_000) + 1;
  if (!Number.isFinite(days) || days < 1) return BIN_WEEKS_BY_INTERVAL[0].weeks;
  return BIN_WEEKS_BY_INTERVAL.find((r) => days <= r.maxDays)?.weeks ?? BIN_WEEKS_LONGER;
}
