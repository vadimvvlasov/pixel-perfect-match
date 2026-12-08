// `/regions.json` (web/public, built by scripts/regions.py): the states of the USA and the regions of Brazil and
// Russia with a simplified border, a bbox and the number of 10 km grid cells in each. Static data, not an API.
import type { MultiPolygon, Polygon } from "geojson";

export const REGIONS_URL = "/regions.json";

/** [west, south, east, north]; across the antimeridian west > east. */
export type Bbox = [number, number, number, number];

export interface Region {
  code: string; // ISO 3166-2, e.g. "US-IA"
  name: string;
  name_ru: string;
  bbox: Bbox;
  cells: number; // grid cells whose centre is in the region (what a whole-region run computes)
  geometry: Polygon | MultiPolygon;
}

export interface Country {
  code: string; // ISO 3166-1 alpha-2
  name_ru: string;
  cells: number;
  regions: Region[];
}

export interface RegionsFile {
  source: string;
  grid: string;
  generated: string;
  countries: Country[];
}

export interface RegionHit {
  region: Region;
  country: Country;
}

const fold = (s: string) => s.toLowerCase().replaceAll("ё", "е");

/**
 * Regions whose Russian or English name or code contains the query (ё = е, any case): the ones whose name starts with
 * it first, then alphabetically. Queries shorter than 2 letters find nothing.
 */
export function findRegions(file: RegionsFile | undefined, query: string, limit = 5): RegionHit[] {
  const q = fold(query.trim());
  if (!file || q.length < 2) return [];
  const rank = (r: Region) => {
    const names = [r.name_ru, r.name].map(fold);
    if (names.some((n) => n.startsWith(q) || n.split(/[\s-]/).some((w) => w.startsWith(q)))) return 0;
    if (names.some((n) => n.includes(q)) || fold(r.code) === q) return 1;
    return null;
  };
  return file.countries
    .flatMap((country) => country.regions.map((region) => ({ region, country, rank: rank(region) })))
    .filter((h) => h.rank !== null)
    .sort((a, b) => a.rank! - b.rank! || a.region.name_ru.localeCompare(b.region.name_ru, "ru"))
    .slice(0, limit)
    .map(({ region, country }) => ({ region, country }));
}
