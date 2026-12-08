// Statistics of a result's fields, computed in the browser from the GeoJSON already loaded for the map (the Worker
// streams the file and never parses it). Unit-tested in field-stats.test.ts.
import { polygonAreaHa } from "@/lib/geo";

/** Lower bounds of the size classes, in hectares: [0, 1), [1, 2), ..., [100, ∞). */
export const SIZE_CLASSES = [0, 1, 2, 5, 10, 20, 50, 100] as const;

export interface FieldStats {
  count: number;
  totalHa: number;
  medianHa: number | null; // null: no fields
  /** Fields cut by the cell's border (non-empty `edges`): they may continue in the neighbour cell. */
  cut: number;
  /** Fields per size class of SIZE_CLASSES. */
  histogram: number[];
}

/** A feature's area: fieldsr's `area_ha` (in the cell's UTM), else computed from the geometry. */
function areaOf(f: GeoJSON.Feature): number {
  const a = f.properties?.area_ha;
  if (typeof a === "number" && Number.isFinite(a)) return a;
  if (f.geometry?.type === "Polygon") return polygonAreaHa(f.geometry);
  if (f.geometry?.type === "MultiPolygon") return f.geometry.coordinates.reduce((s, c) => s + polygonAreaHa({ type: "Polygon", coordinates: c }), 0);
  return 0;
}

/** Cut by the cell's border: fieldsr's `edges` lists the cut sides ("N", "NE", ...); "" or none means whole. */
export const isCut = (f: GeoJSON.Feature) => typeof f.properties?.edges === "string" && f.properties.edges !== "";

export function fieldStats(fc: GeoJSON.FeatureCollection): FieldStats {
  const areas = fc.features.map(areaOf).sort((a, b) => a - b);
  const n = areas.length;
  const histogram = SIZE_CLASSES.map(() => 0);
  for (const a of areas) histogram[Math.max(0, SIZE_CLASSES.filter((lo) => a >= lo).length - 1)] += 1;
  return {
    count: n,
    totalHa: areas.reduce((s, a) => s + a, 0),
    medianHa: n === 0 ? null : n % 2 ? areas[(n - 1) / 2] : (areas[n / 2 - 1] + areas[n / 2]) / 2,
    cut: fc.features.filter(isCut).length,
    histogram,
  };
}
