// Dates of a request: one date or an interval. Strings are YYYY-MM-DD (UTC), compared as strings.

export const FIRST_SCENE = "2017-01-01";
export const MAX_INTERVAL_DAYS = 366;
/** One date is searched as date ± WINDOW_DAYS (the backend widens it). */
export const WINDOW_DAYS = 15;

export const today = () => new Date().toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const min = (a: string, b: string) => (a < b ? a : b);
const max = (a: string, b: string) => (a > b ? a : b);
const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * 86_400_000).toISOString().slice(0, 10);

/** The interval searched for one date: date ± 15 days, cut to 2017-01-01 .. today (as the Worker does). */
export const dateWindow = (date: string, now = today()) => ({
  start: max(addDays(date, -WINDOW_DAYS), FIRST_SCENE),
  end: min(addDays(date, WINDOW_DAYS), now),
});

export type DateMode = "one" | "interval";
export interface Dates {
  mode: DateMode;
  /** The date in "one" mode. */
  start: string;
  end: string;
}

/** What the API gets: one date (the backend searches its window), or the interval. */
export const toRequest = (d: Dates) => (d.mode === "one" ? { date: d.start } : { start: d.start, end: d.end });

/** Why these dates cannot be sent, in Russian; null when they can. Mirrors the Worker's checks. */
export function datesError(d: Dates, now = today()): string | null {
  const { start, end } = d.mode === "one" ? { start: d.start, end: d.start } : d;
  if (!start || !end) return "Укажите даты";
  if (start < FIRST_SCENE || end > now) return `Даты — с ${FIRST_SCENE} по сегодня`;
  if (start > end) return "Начало интервала позже конца";
  if (daysBetween(start, end) > MAX_INTERVAL_DAYS) return "Интервал — не больше года";
  return null;
}

/** The US growing season (1 March – 30 September) of a year, cut at today. */
export const usSeason = (year: number, now = today()) => ({ start: `${year}-03-01`, end: min(`${year}-09-30`, now) });
/** The calendar year, cut at today. */
export const wholeYear = (year: number, now = today()) => ({ start: `${year}-01-01`, end: min(`${year}-12-31`, now) });

/** The last season that has ended (before October: the previous year's). */
export function lastSeasonYear(now = today()): number {
  const year = Number(now.slice(0, 4));
  return now >= `${year}-10-01` ? year : year - 1;
}

/** Which half of the globe a point is in: the growing season depends on it. */
export type Hemisphere = "north" | "south";
export const hemisphere = (lat: number): Hemisphere => (lat < 0 ? "south" : "north");

/**
 * The growing season of a year: in the north 1 March – 30 September of that year, in the south 1 September of that
 * year – 31 March of the next (the Brazilian soy season 2024/25 is `season(2024, "south")`).
 */
export const season = (year: number, h: Hemisphere) =>
  h === "north" ? { start: `${year}-03-01`, end: `${year}-09-30` } : { start: `${year}-09-01`, end: `${year + 1}-03-31` };

/** The last season of the hemisphere that has ended by `now`. */
export function lastSeason(h: Hemisphere, now = today()): number {
  const year = Number(now.slice(0, 4));
  if (h === "north") return now >= `${year}-10-01` ? year : year - 1;
  return now >= `${year}-04-01` ? year - 1 : year - 2;
}

/** The seasons that can be chosen, the last first: whole seasons from 2017 (the first scenes) to the last ended one. */
export function seasonYears(h: Hemisphere, now = today()): number[] {
  const first = Number(FIRST_SCENE.slice(0, 4));
  return Array.from({ length: Math.max(0, lastSeason(h, now) - first + 1) }, (_, i) => lastSeason(h, now) - i);
}

/** "2025" in the north, "2024/25" in the south (the season crosses the new year). */
export const seasonLabel = (year: number, h: Hemisphere) => (h === "north" ? String(year) : `${year}/${String(year + 1).slice(2)}`);

/** The season these dates are exactly (a job from the history), or null. */
export function seasonOf(start: string, end: string, h: Hemisphere): number | null {
  const year = Number(start.slice(0, 4));
  const s = season(year, h);
  return s.start === start && s.end === end ? year : null;
}

/** "2025-07-15" for one date, "2021-03-01 – 2021-09-30" for an interval; older jobs have only `date`. */
export function formatDates(j: { date: string; start_date?: string; end_date?: string }): string {
  const start = j.start_date ?? j.date;
  const end = j.end_date ?? j.date;
  return start === end ? start : `${start} – ${end}`;
}
