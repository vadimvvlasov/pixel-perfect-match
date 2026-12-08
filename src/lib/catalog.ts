// The catalogue: computed cells (GET /api/catalog) grouped by country and region of regions.json. The Worker knows
// no regions; a cell belongs to the region its centre is in (a corner, if the simplified border misses the centre).
import type { CatalogCell } from "@/services/api";
import { wrapLon } from "./geo";
import type { Bbox, Country, Region, RegionsFile } from "./regions";

export interface CatalogRegion {
  region: Region;
  /** The computed cells of the region, the newest result first. */
  cells: CatalogCell[];
}

export interface CatalogCountry {
  country: Country;
  /** Computed cells in the country. */
  computed: number;
  /** Regions with a computed cell, the most computed first. */
  regions: CatalogRegion[];
}

export interface Catalogue {
  /** Countries with a computed cell, in the file's order. */
  countries: CatalogCountry[];
  /** Cells in no region of the file (another country, the sea). */
  elsewhere: CatalogCell[];
}

const inBbox = ([x, y]: [number, number], [w, s, e, n]: Bbox) => y >= s && y <= n && (w <= e ? x >= w && x <= e : x >= w || x <= e);

/** Even-odd ray casting over every ring: holes are left out. */
function inRings([x, y]: [number, number], rings: number[][][]) {
  let inside = false;
  for (const ring of rings)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  return inside;
}

/** Whether a point is in a region; a longitude past ±180° (a cell by the antimeridian) counts as its wrapped one. */
export function inRegion([x, y]: [number, number], r: Region) {
  const p: [number, number] = [wrapLon(x), y];
  if (!inBbox(p, r.bbox)) return false;
  const g = r.geometry;
  return g.type === "Polygon" ? inRings(p, g.coordinates) : g.coordinates.some((poly) => inRings(p, poly));
}

/** The region of a cell: the one its centre is in, else one of its corners. */
export function regionOf(bbox: Bbox, regions: Region[]): Region | null {
  const [w, s, e, n] = bbox;
  const points: [number, number][] = [[(w + e) / 2, (s + n) / 2], [w, s], [e, s], [e, n], [w, n]];
  for (const p of points) {
    const r = regions.find((r) => inRegion(p, r));
    if (r) return r;
  }
  return null;
}

const newestFirst = (a: CatalogCell, b: CatalogCell) => (b.end_date ?? "").localeCompare(a.end_date ?? "") || a.cell.localeCompare(b.cell);

export function groupCatalog(cells: CatalogCell[], file: RegionsFile): Catalogue {
  const all = file.countries.flatMap((c) => c.regions);
  const byRegion = new Map<string, CatalogCell[]>();
  const elsewhere: CatalogCell[] = [];
  for (const cell of cells) {
    const r = regionOf(cell.bbox, all);
    if (r) byRegion.set(r.code, [...(byRegion.get(r.code) ?? []), cell]);
    else elsewhere.push(cell);
  }
  const countries = file.countries
    .map((country) => {
      const regions = country.regions
        .filter((r) => byRegion.has(r.code))
        .map((region) => ({ region, cells: byRegion.get(region.code)!.sort(newestFirst) }))
        .sort((a, b) => b.cells.length - a.cells.length || a.region.name_ru.localeCompare(b.region.name_ru, "ru"));
      return { country, computed: regions.reduce((n, r) => n + r.cells.length, 0), regions };
    })
    .filter((c) => c.computed > 0);
  return { countries, elsewhere: elsewhere.sort(newestFirst) };
}
