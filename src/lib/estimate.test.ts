import { describe, expect, it } from "vitest";
import type { Figures } from "@/services/api";
import { areaBox, areaCells, areaOf, priceOf, regionAt, RUNPOD, runpodPriceOf } from "./estimate";
import REGIONS from "../../public/regions.json";
import type { RegionsFile } from "./regions";

const square = (w: number, s: number, e: number, n: number) => ({
  type: "Polygon" as const,
  coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]],
});
const FILE: RegionsFile = {
  source: "test",
  grid: "test",
  generated: "2026-12-01",
  countries: [
    {
      code: "US",
      name_ru: "США",
      cells: 100,
      regions: [
        { code: "US-IA", name: "Iowa", name_ru: "Айова", bbox: [-96, 40, -90, 44], cells: 40, geometry: square(-96, 40, -90, 44) },
        { code: "US-NE", name: "Nebraska", name_ru: "Небраска", bbox: [-104, 40, -96, 43], cells: 60, geometry: square(-104, 40, -96, 43) },
      ],
    },
  ],
};
const FIGURES: Figures = {
  version: "v1",
  quality: null,
  time_x99: null,
  cost_aws: { instance: "g4dn.2xlarge", seconds: 540, on_demand_usd: 0.1, spot_usd: 0.04, prices_date: "2026-11-24" },
};

describe("runpodPriceOf", () => {
  it("the cells' x99 time with an empty cache at RunPod's hourly price; no spot; null without a time", () => {
    const p = runpodPriceOf(40, { ...FIGURES, time_x99: { cold_s: 900, warm_s: 300, cell: "c", start: "2021-03-01", end: "2021-09-30", date: "2026-11-24" } })!;
    expect(p.hours).toBeCloseTo(10); // 40 × 900 s
    expect(p.onDemandUsd).toBeCloseTo(10 * RUNPOD.usdPerHour);
    expect(p).toMatchObject({ instance: "RunPod RTX A5000", spotUsd: null, pricesDate: RUNPOD.pricesDate });
    expect(runpodPriceOf(40, FIGURES)).toBeNull();
    expect(runpodPriceOf(40, null)).toBeNull();
  });
});

describe("priceOf", () => {
  it("multiplies one season cell's cost and time by the cells", () => {
    const p = priceOf(40, FIGURES)!;
    expect(p.onDemandUsd).toBeCloseTo(4);
    expect(p.spotUsd).toBeCloseTo(1.6);
    expect(p.hours).toBeCloseTo(6); // 40 × 540 s
    expect(p).toMatchObject({ instance: "g4dn.2xlarge", pricesDate: "2026-11-24" });
  });

  it("is null without a cost; the hours are null without a time (a runner from before `seconds`)", () => {
    expect(priceOf(40, null)).toBeNull();
    expect(priceOf(40, { ...FIGURES, cost_aws: null })).toBeNull();
    const { seconds: _, ...older } = FIGURES.cost_aws!;
    expect(priceOf(40, { ...FIGURES, cost_aws: older })!.hours).toBeNull();
  });
});

describe("areas", () => {
  it("a code is a country or one of its regions; their cells", () => {
    expect(areaOf("US", FILE)).toMatchObject({ country: { code: "US" }, region: null });
    const ia = areaOf("US-IA", FILE)!;
    expect(ia.region?.name_ru).toBe("Айова");
    expect([areaCells(areaOf("US", FILE)!), areaCells(ia)]).toEqual([100, 40]);
    expect(areaOf("BR", FILE)).toBeNull();
    expect(areaOf(null, FILE)).toBeNull();
    expect(areaOf("US", undefined)).toBeNull();
  });

  it("the region of a point; none in the sea", () => {
    expect(regionAt([-93.6, 42], FILE)?.code).toBe("US-IA");
    expect(regionAt([-100, 41], FILE)?.code).toBe("US-NE");
    expect(regionAt([-60, 30], FILE)).toBeNull();
  });

  it("a point past ±180° (a click on a copy of the world) is in the region of its wrapped longitude", () => {
    const real = REGIONS as unknown as RegionsFile;
    expect(regionAt([-180.5, 67], real)?.code).toBe("RU-CHU"); // 179.5° E, inland
    expect(regionAt([-93.6 + 360, 42], real)?.code).toBe("US-IA");
  });
});

describe("areaBox", () => {
  const box = (code: string) => areaBox(areaOf(code, REGIONS as unknown as RegionsFile)!)!.map((x) => Math.round(x));
  it("a region: its own box; a country: its regions' without the far ones and those across the antimeridian", () => {
    expect(box("US-NE")).toEqual([-104, 40, -95, 43]);
    expect(box("US")).toEqual([-125, 25, -67, 49]); // the 48 states: no Alaska, no Hawaii
    expect(box("RU")).toEqual([20, 41, 175, 82]); // no Chukotka
    expect(box("BR")).toEqual([-74, -34, -29, 5]);
  });
});
