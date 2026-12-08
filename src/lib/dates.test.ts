import { describe, expect, it } from "vitest";
import { dateWindow, datesError, formatDates, hemisphere, lastSeason, lastSeasonYear, season, seasonLabel, seasonOf, seasonYears, toRequest, usSeason, wholeYear } from "./dates";

const NOW = "2026-11-18";

describe("dates", () => {
  it("one date is sent as a date, an interval as start and end", () => {
    expect(toRequest({ mode: "one", start: "2025-07-15", end: "2021-01-01" })).toEqual({ date: "2025-07-15" });
    expect(toRequest({ mode: "interval", start: "2021-03-01", end: "2021-09-30" })).toEqual({ start: "2021-03-01", end: "2021-09-30" });
  });

  it("one date is searched as date ± 15 days, within 2017-01-01 .. today (like the Worker)", () => {
    expect(dateWindow("2021-07-15", NOW)).toEqual({ start: "2021-06-30", end: "2021-07-30" });
    expect(dateWindow("2024-02-20", NOW)).toEqual({ start: "2024-02-05", end: "2024-03-06" }); // a leap year
    expect(dateWindow("2017-01-05", NOW)).toEqual({ start: "2017-01-01", end: "2017-01-20" });
    expect(dateWindow("2026-11-10", NOW)).toEqual({ start: "2026-10-26", end: NOW });
  });

  it("checks like the Worker", () => {
    const one = (start: string) => datesError({ mode: "one", start, end: "" }, NOW);
    const interval = (start: string, end: string) => datesError({ mode: "interval", start, end }, NOW);
    expect(one("2025-07-15")).toBeNull();
    expect(one("2016-12-31")).toMatch(/с 2017-01-01/);
    expect(one("2026-11-19")).toMatch(/по сегодня/);
    expect(one("")).toBe("Укажите даты");
    expect(interval("2021-03-01", "2021-09-30")).toBeNull();
    expect(interval("2024-01-01", "2024-12-31")).toBeNull(); // a leap year: 365 days apart
    expect(interval("2021-09-30", "2021-03-01")).toBe("Начало интервала позже конца");
    expect(interval("2020-01-01", "2021-06-01")).toBe("Интервал — не больше года");
  });

  it("presets: the US season and the whole year, never past today", () => {
    expect(usSeason(2021, NOW)).toEqual({ start: "2021-03-01", end: "2021-09-30" });
    expect(usSeason(2026, "2026-06-10")).toEqual({ start: "2026-03-01", end: "2026-06-10" });
    expect(wholeYear(2024, NOW)).toEqual({ start: "2024-01-01", end: "2024-12-31" });
    expect(wholeYear(2026, NOW)).toEqual({ start: "2026-01-01", end: NOW });
    expect(lastSeasonYear("2026-11-18")).toBe(2026);
    expect(lastSeasonYear("2026-06-10")).toBe(2025);
  });

  it("the season by hemisphere: March–September in the north, September–March across the new year in the south", () => {
    expect(hemisphere(42)).toBe("north");
    expect(hemisphere(0)).toBe("north");
    expect(hemisphere(-12.5)).toBe("south");
    expect(season(2025, "north")).toEqual({ start: "2025-03-01", end: "2025-09-30" });
    expect(season(2024, "south")).toEqual({ start: "2024-09-01", end: "2025-03-31" });
    expect(seasonLabel(2025, "north")).toBe("2025");
    expect(seasonLabel(2024, "south")).toBe("2024/25");
    expect(seasonLabel(2099, "south")).toBe("2099/00");
    // whole seasons only: an interval of one fits the Worker's limits
    expect(datesError({ mode: "interval", ...season(2024, "south") }, NOW)).toBeNull();
  });

  it("the last season that has ended, and the choice from 2017 to it", () => {
    expect(lastSeason("north", "2026-09-30")).toBe(2025);
    expect(lastSeason("north", "2026-10-01")).toBe(2026);
    expect(lastSeason("south", "2026-03-31")).toBe(2024); // 2025/26 ends today
    expect(lastSeason("south", "2026-04-01")).toBe(2025);
    expect(seasonYears("north", NOW)).toEqual([2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017]);
    expect(seasonYears("south", NOW).slice(0, 2)).toEqual([2025, 2024]);
    expect(seasonYears("south", NOW).at(-1)).toBe(2017);
  });

  it("recognises a season in a job's dates (for the history)", () => {
    expect(seasonOf("2023-03-01", "2023-09-30", "north")).toBe(2023);
    expect(seasonOf("2023-09-01", "2024-03-31", "south")).toBe(2023);
    expect(seasonOf("2023-03-01", "2023-09-30", "south")).toBeNull();
    expect(seasonOf("2023-01-01", "2023-12-31", "north")).toBeNull();
  });

  it("formats one date or an interval; older jobs have only `date`", () => {
    expect(formatDates({ date: "2025-07-15", start_date: "2025-07-15", end_date: "2025-07-15" })).toBe("2025-07-15");
    expect(formatDates({ date: "2021-03-01", start_date: "2021-03-01", end_date: "2021-09-30" })).toBe("2021-03-01 – 2021-09-30");
    expect(formatDates({ date: "2025-07-15" })).toBe("2025-07-15");
  });
});
