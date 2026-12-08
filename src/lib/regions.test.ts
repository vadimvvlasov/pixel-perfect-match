import { describe, expect, it } from "vitest";
import raw from "../../public/regions.json?raw";
import { findRegions, type RegionsFile } from "./regions";

// The file is generated (scripts/regions.py) and committed: pin its shape and size, the UI loads it whole.
describe("public/regions.json", () => {
  const data = JSON.parse(raw) as RegionsFile;
  const regions = data.countries.flatMap((c) => c.regions);

  it("stays small", () => {
    expect(new TextEncoder().encode(raw).length).toBeLessThan(1024 * 1024);
  });

  it("has the three countries and their regions", () => {
    expect(data.countries.map((c) => c.code)).toEqual(["US", "BR", "RU"]);
    const count = (code: string) => data.countries.find((c) => c.code === code)!.regions.length;
    expect(count("US")).toBe(51); // 50 states and DC
    expect(count("BR")).toBe(27);
    expect(count("RU")).toBeGreaterThanOrEqual(80);
    expect(new Set(regions.map((r) => r.code)).size).toBe(regions.length);
  });

  it("gives every region a name, a bbox, cells and a border", () => {
    for (const r of regions) {
      expect(r.code).toMatch(/^(US|BR|RU)-[A-Z]+$/);
      expect(r.name_ru.length).toBeGreaterThan(0);
      const [w, s, e, n] = r.bbox;
      expect(s).toBeLessThan(n);
      expect(Math.abs(w)).toBeLessThanOrEqual(180);
      expect(Math.abs(e)).toBeLessThanOrEqual(180);
      expect(r.cells).toBeGreaterThan(0);
      expect(["Polygon", "MultiPolygon"]).toContain(r.geometry.type);
    }
    for (const c of data.countries) expect(c.cells).toBe(c.regions.reduce((a, r) => a + r.cells, 0));
  });

  it("counts cells close to the area over 100 km²", () => {
    const iowa = regions.find((r) => r.code === "US-IA")!; // 145 746 km²
    expect(iowa.cells).toBeGreaterThan(1400);
    expect(iowa.cells).toBeLessThan(1520);
  });

  it("keeps the fixes of Natural Earth's slips", () => {
    const byCode = (code: string) => regions.find((r) => r.code === code)!;
    expect(byCode("RU-MOW").name_ru).toBe("Москва");
    expect(byCode("RU-MOW").cells).toBeLessThan(byCode("RU-MOS").cells);
    expect(byCode("US-DC").name_ru).not.toBe(byCode("US-WA").name_ru);
    expect(regions.some((r) => /Крым|Севастополь/.test(r.name_ru))).toBe(false); // in no country (user, 2026-12-01)
  });
});

describe("findRegions", () => {
  const data = JSON.parse(raw) as RegionsFile;
  const codes = (q: string) => findRegions(data, q).map((h) => h.region.code);

  it("finds by the Russian or the English name, any case", () => {
    expect(codes("айова")).toEqual(["US-IA"]);
    expect(codes("Iowa")).toEqual(["US-IA"]);
    expect(codes("goi")).toContain("BR-GO");
  });

  it("puts names that start with the query first", () => {
    const hits = codes("краснодар");
    expect(hits[0]).toBe("RU-KDA");
    expect(codes("нью")[0]).toMatch(/^US-N/); // Нью-Джерси, Нью-Йорк...
  });

  it("treats ё as е and a word inside the name as a start", () => {
    const sq = { type: "Polygon" as const, coordinates: [] };
    const file: RegionsFile = { ...data, countries: [{ code: "RU", name_ru: "Россия", cells: 1, regions: [{ code: "RU-ORL", name: "Orel", name_ru: "Орёл", bbox: [0, 0, 1, 1], cells: 1, geometry: sq }] }] };
    expect(findRegions(file, "орел")).toHaveLength(1);
    expect(codes("дакота")).toEqual(expect.arrayContaining(["US-ND", "US-SD"]));
  });

  it("finds nothing for one letter, an unknown name or no file", () => {
    expect(codes("а")).toEqual([]);
    expect(codes("атлантида")).toEqual([]);
    expect(findRegions(undefined, "айова")).toEqual([]);
  });

  it("gives at most the limit", () => {
    expect(findRegions(data, "ая", 3)).toHaveLength(3);
  });
});
