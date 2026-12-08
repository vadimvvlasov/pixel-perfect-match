import { describe, expect, it } from "vitest";
import { fieldStats } from "./field-stats";

const square = (deg: number): GeoJSON.Polygon => ({ type: "Polygon", coordinates: [[[0, 0], [deg, 0], [deg, deg], [0, deg], [0, 0]]] });
const field = (props: Record<string, unknown>, geometry: GeoJSON.Polygon = square(0.001)): GeoJSON.Feature => ({ type: "Feature", geometry, properties: props });
const fc = (features: GeoJSON.Feature[]): GeoJSON.FeatureCollection => ({ type: "FeatureCollection", features });

describe("fieldStats", () => {
  it("counts, sums, takes the median and the cut fields", () => {
    const s = fieldStats(fc([field({ area_ha: 3, edges: "" }), field({ area_ha: 0.5, edges: "NW" }), field({ area_ha: 120, edges: "Z" })]));
    expect(s).toMatchObject({ count: 3, totalHa: 123.5, medianHa: 3, cut: 2 });
    expect(s.histogram).toEqual([1, 0, 1, 0, 0, 0, 0, 1]);
  });

  it("an even count: the mean of the two middle areas", () => {
    expect(fieldStats(fc([1, 2, 4, 10].map((a) => field({ area_ha: a })))).medianHa).toBe(3);
  });

  it("class bounds belong to the upper class", () => {
    expect(fieldStats(fc([1, 5, 100].map((a) => field({ area_ha: a })))).histogram).toEqual([0, 1, 0, 1, 0, 0, 0, 1]);
  });

  it("no area_ha (old results): computed from the geometry, holes subtracted", () => {
    const withHole: GeoJSON.Polygon = { type: "Polygon", coordinates: [square(0.01).coordinates[0], square(0.005).coordinates[0]] };
    const s = fieldStats(fc([field({}, square(0.01)), field({}, withHole)]));
    expect(s.totalHa).toBeCloseTo(123.9 + 92.9, 0); // 0.01° ≈ 1113 m at the equator
    expect(s.cut).toBe(0); // no `edges`: not counted as cut
  });

  it("no fields", () => {
    expect(fieldStats(fc([]))).toMatchObject({ count: 0, totalHa: 0, medianHa: null, cut: 0 });
  });
});
