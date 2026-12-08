// Comparing two results of one cell, in the browser from the GeoJSON already loaded for the map (the Worker never
// parses it). Unit-tested in compare.test.ts.

type Ring = number[][];
type Rings = Ring[]; // a polygon: outer ring, then holes

/** The polygons of a feature (a MultiPolygon gives several), [] for other geometries. */
function polygonsOf(f: GeoJSON.Feature): Rings[] {
  const g = f.geometry;
  if (g?.type === "Polygon") return [g.coordinates];
  if (g?.type === "MultiPolygon") return g.coordinates;
  return [];
}

/** Even-odd rule over all rings: inside the outer ring and outside every hole. */
export function inPolygon([x, y]: number[], rings: Rings): boolean {
  let inside = false;
  for (const ring of rings)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  return inside;
}

/**
 * A point surely inside a polygon (a centroid may fall outside an L-shaped field): the middle of the widest piece of
 * the horizontal line through the middle of its box.
 */
export function interiorPoint(rings: Rings): [number, number] {
  const ys = rings[0].map((p) => p[1]);
  const y = (Math.min(...ys) + Math.max(...ys)) / 2 + 1e-9; // off a vertex row
  const xs: number[] = [];
  for (const ring of rings)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > y !== yj > y) xs.push(((xj - xi) * (y - yi)) / (yj - yi) + xi);
    }
  xs.sort((a, b) => a - b);
  let best: [number, number] = [rings[0][0][0], rings[0][0][1]];
  let width = -1;
  for (let i = 0; i + 1 < xs.length; i += 2)
    if (xs[i + 1] - xs[i] > width) {
      width = xs[i + 1] - xs[i];
      best = [(xs[i] + xs[i + 1]) / 2, y];
    }
  return best;
}

type Box = [number, number, number, number];
const boxOf = (rings: Rings): Box => {
  const xs = rings[0].map((p) => p[0]);
  const ys = rings[0].map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};

/**
 * The share of `a`'s fields (0..1) that `b` also found: a field counts when a point inside it lies inside one of
 * `b`'s fields. null when `a` has no fields.
 */
export function foundIn(a: GeoJSON.FeatureCollection, b: GeoJSON.FeatureCollection): number | null {
  const polys = b.features.flatMap(polygonsOf).map((rings) => ({ rings, box: boxOf(rings) }));
  // a coarse grid over b's boxes, so each point is tested against a few polygons, not all of them
  const size = 0.005; // degrees, about 500 m
  const grid = new Map<string, typeof polys>();
  for (const p of polys)
    for (let gx = Math.floor(p.box[0] / size); gx <= Math.floor(p.box[2] / size); gx++)
      for (let gy = Math.floor(p.box[1] / size); gy <= Math.floor(p.box[3] / size); gy++) {
        const key = `${gx},${gy}`;
        grid.set(key, [...(grid.get(key) ?? []), p]);
      }
  const fields = a.features.map(polygonsOf).filter((ps) => ps.length > 0);
  if (fields.length === 0) return null;
  let found = 0;
  for (const ps of fields) {
    const [x, y] = interiorPoint(ps.reduce((big, p) => (boxArea(boxOf(p)) > boxArea(boxOf(big)) ? p : big)));
    const near = grid.get(`${Math.floor(x / size)},${Math.floor(y / size)}`) ?? [];
    if (near.some((p) => x >= p.box[0] && x <= p.box[2] && y >= p.box[1] && y <= p.box[3] && inPolygon([x, y], p.rings))) found++;
  }
  return found / fields.length;
}

const boxArea = ([x0, y0, x1, y1]: Box) => (x1 - x0) * (y1 - y0);
