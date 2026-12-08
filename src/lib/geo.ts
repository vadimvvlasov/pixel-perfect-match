// Pure geometry and coordinate helpers (no MapLibre, no DOM), unit-tested in geo.test.ts.

export type LonLat = { lon: number; lat: number };
export type Bounds = [[number, number], [number, number]];

/** "lat, lon" with 5 decimals (about 1 m), the order most maps copy and paste. */
export const formatLatLon = (p: LonLat) => `${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}`;

/** "lat, lon" as copied from most maps; "POINT(lon lat)" (WKT) and an out-of-range first number mean lon first. */
export function parseCoords(text: string): LonLat | null {
  const nums = text.match(/-?\d+(?:\.\d+)?/g)?.map(Number);
  if (!nums || nums.length !== 2) return null;
  let [lat, lon] = nums;
  if (/point/i.test(text) || Math.abs(lat) > 90) [lon, lat] = nums;
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lon, lat } : null;
}

/** A longitude in [-180, 180): a cell by the antimeridian has corners past ±180° (zone 1 to about -186.5°). */
export const wrapLon = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;

/** How far the grid's cells run past ±180° (zone 1 to about -186.5°, zone 60 to about 184.1°). */
const GRID_OVERHANG = 6.5;

/**
 * The boxes to ask for the cells in a map view ([west, south, east, north], MapLibre's, which may run past ±180°):
 * the view moved to the world copy of its centre, and that box 360° away when it is by the antimeridian, where a
 * cell is stored on the other side (01WCN_5_8 at -180.2..-180.0 is drawn at 179.8..180.0 too).
 */
export function viewBoxes([w, s, e, n]: [number, number, number, number]): [number, number, number, number][] {
  if (e - w >= 360) return [[-180 - GRID_OVERHANG, s, 180 + GRID_OVERHANG, n]];
  const shift = 360 * Math.round((w + e) / 2 / 360);
  const [x0, x1] = [w - shift, e - shift];
  const boxes: [number, number, number, number][] = [[x0, s, x1, n]];
  if (x1 > 180 - GRID_OVERHANG) boxes.push([x0 - 360, s, x1 - 360, n]);
  if (x0 < -180 + GRID_OVERHANG) boxes.push([x0 + 360, s, x1 + 360, n]);
  return boxes;
}

/** [[west, south], [east, north]] of a polygon's outer ring. */
export function bboxOf(poly: GeoJSON.Polygon): Bounds {
  const xs = poly.coordinates[0].map((p) => p[0]);
  const ys = poly.coordinates[0].map((p) => p[1]);
  return [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]];
}

/** Where a cell's label goes: the top centre of its bounding box (one point per cell). */
export function labelPoint(poly: GeoJSON.Polygon): [number, number] {
  const [[x0], [x1, y1]] = bboxOf(poly);
  return [(x0 + x1) / 2, y1];
}

/** A ring's area in hectares: shoelace on an equirectangular projection, good enough at field scale. */
export function ringAreaHa(ring: number[][]): number {
  const lat0 = (ring.reduce((s, p) => s + p[1], 0) / ring.length) * (Math.PI / 180);
  const m = 111_320;
  const pts = ring.map(([x, y]) => [x * m * Math.cos(lat0), y * m]);
  let s = 0;
  for (let i = 0; i < pts.length - 1; i++) s += pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1];
  return Math.abs(s) / 2 / 10_000;
}

/** A polygon's area in hectares: the outer ring minus the holes. */
export const polygonAreaHa = (poly: GeoJSON.Polygon) =>
  poly.coordinates.reduce((s, ring, i) => s + (i === 0 ? 1 : -1) * ringAreaHa(ring), 0);
