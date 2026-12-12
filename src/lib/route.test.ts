import { describe, expect, it } from "vitest";
import { detailOf, formatRoute, parseRoute } from "./route";

describe("route", () => {
  it("opens About and the entry page lead link from the hash", () => {
    expect(parseRoute("#about")).toEqual({ about: true });
    expect(formatRoute({ about: true, tab: "catalog" })).toBe("#about");
    expect(detailOf("#about")).toBe("about");
    expect(parseRoute("#lead")).toEqual({ lead: true });
    expect(formatRoute({ lead: true })).toBe("#lead");
  });
  it("reads the tab, the job and the result of the hash", () => {
    expect(parseRoute("#tab=jobs&job=12&result=34")).toEqual({ tab: "jobs", job: 12, result: 34 });
    expect(parseRoute("#result=7")).toEqual({ result: 7 });
    expect(parseRoute("")).toEqual({});
  });

  it("leaves out what it cannot read", () => {
    expect(parseRoute("#tab=map&job=0&result=-3")).toEqual({});
    expect(parseRoute("#job=1.5&result=abc&tab=")).toEqual({});
    expect(parseRoute("#job=12x")).toEqual({});
  });

  it("writes what it reads", () => {
    for (const hash of ["#tab=calc", "#tab=catalog&result=34", "#tab=jobs&job=12&result=34", ""]) expect(formatRoute(parseRoute(hash))).toBe(hash);
    expect(formatRoute({ job: 12 })).toBe("#job=12");
  });

  it("names what is shown over the tabs: the job, else the result", () => {
    expect(detailOf("#tab=jobs&job=12&result=34")).toBe("job=12");
    expect(detailOf("#tab=jobs&job=12")).toBe("job=12"); // its result arriving is the same screen
    expect(detailOf("#tab=catalog&result=34")).toBe("result=34");
    expect(detailOf("#tab=calc")).toBe("");
  });
});
