import { describe, expect, it } from "vitest";
import raw from "../../public/regions.json?raw";
import type { CatalogCell } from "@/services/api";
import { groupCatalog, inRegion, regionOf } from "./catalog";
import type { Bbox, Region, RegionsFile } from "./regions";

const file = JSON.parse(raw) as RegionsFile;
const regions = file.countries.flatMap((c) => c.regions);
const region = (code: string) => regions.find((r) => r.code === code)!;

/** A 0.1 degree cell around a point. */
const cell = (name: string, lon: number, lat: number, end_date: string | null = "2025-09-30", result_id = 1): CatalogCell => ({
  cell: name,
  result_id,
  results: 1,
  end_date,
  bbox: [lon - 0.05, lat - 0.05, lon + 0.05, lat + 0.05],
});

describe("regionOf", () => {
  it("finds the region of a cell's centre in the real borders", () => {
    expect(regionOf(cell("a", -93.58, 42.03).bbox, regions)?.code).toBe("US-IA"); // Ames, Iowa
    expect(regionOf(cell("b", -47.9, -15.8).bbox, regions)?.code).toBe("BR-DF"); // Brasília
    expect(regionOf(cell("c", 39.7, 47.2).bbox, regions)?.code).toBe("RU-ROS"); // Rostov-on-Don
    expect(regionOf(cell("d", -149.9, 61.2).bbox, regions)?.code).toBe("US-AK"); // Anchorage: Alaska's bbox crosses the antimeridian
    expect(regionOf(cell("e", 2.35, 48.85).bbox, regions)).toBeNull(); // Paris
  });

  it("finds Chukotka for cells past the antimeridian, as fieldsr writes them (zone 1 past -180°, zone 60 past 180°)", () => {
    expect(regionOf([-180.19, 64.98, -179.97, 65.07], regions)?.code).toBe("RU-CHU"); // 01WCN_5_8
    expect(regionOf([-180.62, 64.98, -180.4, 65.07], regions)?.code).toBe("RU-CHU"); // wholly past -180°
    expect(regionOf([180.1, 66.5, 180.35, 66.6], regions)?.code).toBe("RU-CHU"); // wholly past 180°
  });

  it("takes a corner when the centre is outside every border", () => {
    const square: Region = { ...region("US-IA"), code: "X-SQ", bbox: [0, 0, 1, 1], geometry: { type: "Polygon", coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]] } };
    const offshore: Bbox = [0.95, 0.4, 1.2, 0.6]; // centre at x 1.075, the west corners inside
    expect(regionOf(offshore, [square])?.code).toBe("X-SQ");
    expect(regionOf([2, 2, 3, 3], [square])).toBeNull();
  });

  it("leaves out holes", () => {
    const ring = (a: number, b: number) => [[a, a], [b, a], [b, b], [a, b], [a, a]];
    const donut: Region = { ...region("US-IA"), bbox: [0, 0, 10, 10], geometry: { type: "Polygon", coordinates: [ring(0, 10), ring(4, 6)] } };
    expect(inRegion([2, 2], donut)).toBe(true);
    expect(inRegion([5, 5], donut)).toBe(false);
  });
});

describe("groupCatalog", () => {
  it("groups cells by country and region, the most computed region first, the newest cell first", () => {
    const cells = [
      cell("ia1", -93.58, 42.03, "2024-09-30", 1),
      cell("ia2", -93.4, 42.2, "2025-09-30", 2),
      cell("ne", -99.0, 41.5, "2025-09-30", 3),
      cell("br", -47.9, -15.8, "2025-03-31", 4),
      cell("fr", 2.35, 48.85, null, 5),
    ];
    const { countries, elsewhere } = groupCatalog(cells, file);
    expect(countries.map((c) => [c.country.code, c.computed])).toEqual([["US", 3], ["BR", 1]]);
    expect(countries[0].regions.map((r) => [r.region.code, r.cells.map((c) => c.cell)])).toEqual([
      ["US-IA", ["ia2", "ia1"]],
      ["US-NE", ["ne"]],
    ]);
    expect(elsewhere.map((c) => c.cell)).toEqual(["fr"]);
  });

  it("is empty without cells", () => {
    expect(groupCatalog([], file)).toEqual({ countries: [], elsewhere: [] });
  });
});
