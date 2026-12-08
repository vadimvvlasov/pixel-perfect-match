import { describe, expect, it } from "vitest";
import { bboxOf, formatLatLon, labelPoint, parseCoords, viewBoxes, wrapLon } from "./geo";

describe("parseCoords", () => {
  it.each([
    ["44.91280, -90.77650", { lat: 44.9128, lon: -90.7765 }],
    ["44.91280,-90.77650", { lat: 44.9128, lon: -90.7765 }],
    ["44.9128 -90.7765", { lat: 44.9128, lon: -90.7765 }],
    ["  44.9128 ;  -90.7765 ", { lat: 44.9128, lon: -90.7765 }],
    ["-33.5, 151", { lat: -33.5, lon: 151 }],
    ["42, -93", { lat: 42, lon: -93 }],
  ])("reads lat, lon: %s", (text, expected) => {
    expect(parseCoords(text)).toEqual(expected);
  });

  it.each([
    ["POINT(-90.7765 44.9128)", { lat: 44.9128, lon: -90.7765 }],
    ["point (-90.7765 44.9128)", { lat: 44.9128, lon: -90.7765 }],
  ])("reads WKT as lon lat: %s", (text, expected) => {
    expect(parseCoords(text)).toEqual(expected);
  });

  it("swaps when the first number cannot be a latitude", () => {
    expect(parseCoords("-90.7765, 44.9128")).toEqual({ lat: 44.9128, lon: -90.7765 });
  });

  it.each(["", "abc", "44.9", "1, 2, 3", "95, 200", "44.9, 181", "POINT(-190 44)"])("rejects %j", (text) => {
    expect(parseCoords(text)).toBeNull();
  });
});

describe("formatLatLon", () => {
  it("writes lat first with 5 decimals, and parseCoords reads it back", () => {
    const p = { lon: -90.776501, lat: 44.912799 };
    expect(formatLatLon(p)).toBe("44.91280, -90.77650");
    expect(parseCoords(formatLatLon(p))).toEqual({ lat: 44.9128, lon: -90.7765 });
  });
});

const cell: GeoJSON.Polygon = {
  type: "Polygon",
  coordinates: [[[-90.72, 44.86], [-90.718, 44.95], [-90.845, 44.953], [-90.848, 44.863], [-90.72, 44.86]]],
};

describe("bboxOf / labelPoint", () => {
  it("bounds the outer ring", () => {
    expect(bboxOf(cell)).toEqual([[-90.848, 44.86], [-90.718, 44.953]]);
  });
  it("puts the label at the top centre", () => {
    expect(labelPoint(cell)).toEqual([(-90.848 + -90.718) / 2, 44.953]);
  });
});

describe("wrapLon / viewBoxes", () => {
  it("wraps a longitude into [-180, 180)", () => {
    expect([wrapLon(-93.6), wrapLon(-180.08), wrapLon(180.01), wrapLon(540), wrapLon(-180)].map((x) => +x.toFixed(2))).toEqual([-93.6, 179.92, -179.99, -180, -180]);
  });

  it("asks for one box away from the antimeridian, a second one 360° away by it", () => {
    expect(viewBoxes([-94, 41, -93, 42])).toEqual([[-94, 41, -93, 42]]);
    expect(viewBoxes([-94 + 720, 41, -93 + 720, 42])).toEqual([[-94, 41, -93, 42]]); // a copy of the world: its own
    expect(viewBoxes([179, 64, 180.5, 66])).toEqual([[179, 64, 180.5, 66], [-181, 64, -179.5, 66]]); // zone 1's cells past -180
    expect(viewBoxes([-180.5, 64, -179, 66])).toEqual([[-180.5, 64, -179, 66], [179.5, 64, 181, 66]]); // zone 60's past 180
    expect(viewBoxes([-200, 0, 200, 10])).toEqual([[-186.5, 0, 186.5, 10]]);
  });
});
