import { describe, expect, it } from "vitest";
import { foundIn, inPolygon, interiorPoint } from "./compare";

const square = (x: number, y: number, s = 1): number[][] => [[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]];
const fc = (...polys: number[][][][]): GeoJSON.FeatureCollection => ({
  type: "FeatureCollection",
  features: polys.map((coordinates) => ({ type: "Feature", geometry: { type: "Polygon", coordinates }, properties: {} })),
});

describe("compare", () => {
  it("a point is inside the outer ring and outside its holes", () => {
    const withHole = [square(0, 0, 4), square(1, 1, 2)];
    expect(inPolygon([0.5, 0.5], withHole)).toBe(true);
    expect(inPolygon([2, 2], withHole)).toBe(false);
    expect(inPolygon([5, 5], withHole)).toBe(false);
  });

  it("the interior point of an L-shaped field is inside it, where the centroid is not", () => {
    // an L: the corner square (0..3 x 0..1) plus the column (0..1 x 1..3); its box centre (1.5, 1.5) is outside
    const L = [[[0, 0], [3, 0], [3, 1], [1, 1], [1, 3], [0, 3], [0, 0]]];
    expect(inPolygon([1.5, 1.5], L)).toBe(false);
    expect(inPolygon(interiorPoint(L), L)).toBe(true);
    const ring = [square(0, 0, 4), square(1, 1, 2)]; // a ring-shaped field: the middle line crosses the hole
    expect(inPolygon(interiorPoint(ring), ring)).toBe(true);
  });

  it("the share of one result's fields the other found too", () => {
    const a = fc([square(0, 0, 0.001)], [square(0.002, 0, 0.001)], [square(0.004, 0, 0.001)], [square(0.006, 0, 0.001)]);
    // b found the first two (one slightly shifted, one merged with its neighbour) and misses the last two
    const b = fc([square(0.0002, 0, 0.001)], [[[0.0019, -0.0001], [0.0035, -0.0001], [0.0035, 0.0011], [0.0019, 0.0011], [0.0019, -0.0001]]]);
    expect(foundIn(a, b)).toBe(0.5);
    expect(foundIn(b, a)).toBe(1);
    expect(foundIn(a, fc())).toBe(0);
    expect(foundIn(fc(), a)).toBeNull();
  });
});
