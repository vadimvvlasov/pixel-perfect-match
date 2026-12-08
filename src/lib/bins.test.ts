import { describe, expect, it } from "vitest";
import { BIN_WEEKS_LONGER, defaultBinWeeks } from "./bins";

describe("defaultBinWeeks", () => {
  it("1 week up to ~2 months, 2 up to ~7 months (a US season), longer 4", () => {
    expect(defaultBinWeeks("2025-07-15", "2025-07-15")).toBe(1);
    expect(defaultBinWeeks("2025-06-30", "2025-07-30")).toBe(1); // one date's ±15-day window
    expect(defaultBinWeeks("2025-06-01", "2025-08-01")).toBe(1); // 62 days
    expect(defaultBinWeeks("2025-06-01", "2025-08-02")).toBe(2);
    expect(defaultBinWeeks("2021-03-01", "2021-09-30")).toBe(2); // the US season: 214 days
    expect(defaultBinWeeks("2021-03-01", "2021-10-01")).toBe(BIN_WEEKS_LONGER);
    expect(defaultBinWeeks("2021-01-01", "2021-12-31")).toBe(4);
  });

  it("an unfinished or reversed interval counts as short", () => {
    expect(defaultBinWeeks("", "")).toBe(1);
    expect(defaultBinWeeks("2021-09-30", "2021-03-01")).toBe(1);
  });
});
