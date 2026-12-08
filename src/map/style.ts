import type { ExpressionSpecification, GeoJSONSource, Map as MlMap, StyleSpecification } from "maplibre-gl";

export const EMPTY: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };
/** Below this zoom the overview of computed cells is not loaded. */
export const RESULTS_MIN_ZOOM = 5;
/** The field fill colour: the e2e tests count its pixels. Also `--map-fields` in styles.css. */
export const FIELD_COLOR = "#facc15";
/** The outline of a field cut by the cell's border (`edges`), dashed: also `--map-cut`; the e2e counts its pixels. */
export const CUT_COLOR = "#fb923c";
/** The fields of the result compared with the shown one (5.3): also `--map-compare`; the e2e counts its pixels. */
export const COMPARE_COLOR = "#2dd4bf";
/** The border of the region of «Оценка»: also `--map-region`; the e2e counts its pixels. */
export const REGION_COLOR = "#a78bfa";
const CELLS = "#38bdf8";
const SELECTED = "#f472b6";
const SCRIM = "#18181b";

export const STYLE: StyleSpecification = {
  version: 8,
  glyphs: "https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf",
  sources: {
    imagery: {
      type: "raster",
      tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
      tileSize: 256,
      maxzoom: 19,
      attribution: "Imagery © Esri, Maxar, Earthstar Geographics",
    },
    labels: {
      type: "raster",
      tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"],
      tileSize: 256,
      maxzoom: 19,
    },
  },
  layers: [
    // a little desaturated and darker, so the yellow fields and the panels stand out
    { id: "imagery", type: "raster", source: "imagery", paint: { "raster-saturation": -0.22, "raster-brightness-max": 0.83 } },
    { id: "labels", type: "raster", source: "labels" },
  ],
};

/** A field cut by the cell's border: fieldsr writes the cut sides into `edges` ("N", "NE", ...), "" or none when whole. */
const CUT: ExpressionSpecification = ["!=", ["coalesce", ["get", "edges"], ""], ""];

/** The layers behind each switch of the layers popover. */
export const LAYER_GROUPS = {
  // the compare-* layers are on the second map of a comparison (MapView), the switch hides them too
  fields: ["fields-fill", "fields-line", "fields-line-cut", "field-selected", "compare-fill", "compare-line", "compare-line-cut"],
  cells: ["cells-fill", "cells-line", "cells-label"],
  labels: ["labels"],
} as const;
export type LayerGroup = keyof typeof LAYER_GROUPS;

/** The app's own sources and layers, added once the style is loaded. */
export function addLayers(map: MlMap) {
  map.addSource("region", { type: "geojson", data: EMPTY });
  // under everything else: a state is much larger than a cell
  map.addLayer({ id: "region-line", type: "line", source: "region", paint: { "line-color": REGION_COLOR, "line-width": 2, "line-opacity": 0.9 } });
  map.addSource("cells", { type: "geojson", data: EMPTY });
  map.addSource("cell-labels", { type: "geojson", data: EMPTY }); // one point per cell: a polygon label repeats per tile
  map.addSource("fields", { type: "geojson", data: EMPTY, generateId: true }); // ids for the hover / selected states
  map.addSource("current-cell", { type: "geojson", data: EMPTY });
  map.addLayer({ id: "cells-fill", type: "fill", source: "cells", paint: { "fill-color": CELLS, "fill-opacity": 0.07 } });
  map.addLayer({ id: "cells-line", type: "line", source: "cells", paint: { "line-color": CELLS, "line-width": 1.5, "line-dasharray": [3, 2] } });
  map.addLayer({
    id: "cells-label",
    type: "symbol",
    source: "cell-labels",
    layout: { "text-field": ["get", "label"], "text-size": 11, "text-font": ["Open Sans Regular"], "text-anchor": "bottom", "text-offset": [0, -0.7], "text-max-width": 40 }, // one line
    paint: { "text-color": CELLS, "text-halo-color": SCRIM, "text-halo-width": 2 },
  });
  map.addLayer({
    id: "fields-fill",
    type: "fill",
    source: "fields",
    paint: { "fill-color": FIELD_COLOR, "fill-opacity": ["case", ["boolean", ["feature-state", "hover"], false], 0.5, 0.22] },
  });
  map.addLayer({ id: "fields-line", type: "line", source: "fields", filter: ["!", CUT], paint: { "line-color": FIELD_COLOR, "line-width": 1.5 } });
  // a piece of a field that goes on in the neighbour cell (gluing the pieces is fieldsr's F6): dashed, in its own colour
  map.addLayer({
    id: "fields-line-cut",
    type: "line",
    source: "fields",
    filter: CUT,
    paint: { "line-color": CUT_COLOR, "line-width": 1.75, "line-dasharray": [2.5, 1.5] },
  });
  map.addLayer({
    id: "field-selected",
    type: "line",
    source: "fields",
    paint: { "line-color": SELECTED, "line-width": 2.5, "line-opacity": ["case", ["boolean", ["feature-state", "selected"], false], 1, 0] },
  });
  map.addLayer({ id: "current-cell-line", type: "line", source: "current-cell", paint: { "line-color": SELECTED, "line-width": 2, "line-dasharray": [4, 2] } });
}

/**
 * The second map of a comparison: the basemap (shown in the swipe mode only) and result B's fields in their own
 * colour; its canvas is transparent where nothing is drawn.
 */
export function addCompareLayers(map: MlMap) {
  map.addSource("compare", { type: "geojson", data: EMPTY });
  map.addLayer({ id: "compare-fill", type: "fill", source: "compare", paint: { "fill-color": COMPARE_COLOR, "fill-opacity": 0.22 } });
  map.addLayer({ id: "compare-line", type: "line", source: "compare", filter: ["!", CUT], paint: { "line-color": COMPARE_COLOR, "line-width": 1.5 } });
  map.addLayer({
    id: "compare-line-cut",
    type: "line",
    source: "compare",
    filter: CUT,
    paint: { "line-color": COMPARE_COLOR, "line-width": 1.75, "line-dasharray": [2.5, 1.5] },
  });
}

export const setData = (map: MlMap | null, source: string, data: GeoJSON.GeoJSON) =>
  (map?.getSource(source) as GeoJSONSource | undefined)?.setData(data);
