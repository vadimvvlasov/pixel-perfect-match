import * as maplibregl from "maplibre-gl";
import type { Map as MlMap } from "maplibre-gl";
// MapLibre 6 parses GeoJSON in a module worker; let Vite bundle it and tell MapLibre where it is
// (without this the default URL is wrong after bundling and no GeoJSON layer is drawn)
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { GripVertical } from "lucide-react";
import { type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";
import { formatArea, formatResultDates, ru } from "@/i18n/ru";
import { isCut } from "@/lib/field-stats";
import { bboxOf, type LonLat, labelPoint, wrapLon } from "@/lib/geo";
import { hasWebGL } from "@/lib/webgl";
import { addCompareLayers, addLayers, EMPTY, LAYER_GROUPS, type LayerGroup, RESULTS_MIN_ZOOM, setData, STYLE } from "@/map/style";
import type { Bbox, ResultMeta } from "@/services/api";

maplibregl.setWorkerUrl(workerUrl);

/** How a compared result is drawn: over the shown one, or right of a draggable split line (left: the shown one). */
export type CompareMode = "overlay" | "swipe";

/** What the rest of the app may do with the map. MapLibre itself stays inside this component. */
export interface MapHandle {
  /** Put the pink marker on the point; `fly` also moves the map there. */
  placeMarker(p: LonLat, fly: boolean): void;
  /** Draw a result's fields and outline its cell, and zoom to it (also when called before the map has loaded). */
  showResult(meta: ResultMeta, fields: GeoJSON.FeatureCollection): void;
  /** No result drawn any more (it was deleted). */
  clearResult(): void;
  /** The dashed overview of computed cells (null: hide it). */
  showCells(rows: ResultMeta[] | null): void;
  /** Zoom to a polygon, leaving room for the panel. */
  fitTo(poly: GeoJSON.Polygon): void;
  /** Zoom to a box [west, south, east, north] (west > east: across the antimeridian), leaving room for the panel. */
  fitBox(bbox: Bbox): void;
  /** The border of the region «Оценка» is for; null: none. */
  showRegion(geometry: GeoJSON.Polygon | GeoJSON.MultiPolygon | null): void;
  zoomBy(delta: number): void;
  setLayer(group: LayerGroup, visible: boolean): void;
  /** Draw a second result of the cell to compare with the shown one (null: stop comparing). */
  showCompare(fields: GeoJSON.FeatureCollection | null, mode: CompareMode): void;
}

export interface MapViewProps {
  ref?: Ref<MapHandle>;
  /** A click on the map, not on a field. */
  onPick(p: LonLat): void;
  /** A click on a computed cell's outline: its result id. */
  onCellClick(resultId: number): void;
  onCursor(c: (LonLat & { zoom: number }) | null): void;
  /** After the map stopped moving (and once loaded): the visible box, or null below RESULTS_MIN_ZOOM. */
  onView(bbox: Bbox | null): void;
  /** After the map stopped moving: its centre and zoom (for the scale bar). */
  onCamera(c: LonLat & { zoom: number }): void;
  /** The browser cannot draw the map (no WebGL). */
  onUnavailable(): void;
}

/** Room for the floating panel (desktop) or the bottom sheet (phone) when zooming to a cell. */
const fitPadding = () =>
  window.innerWidth < 768
    ? { top: 85, bottom: Math.round(window.innerHeight * 0.52) + 35, left: 20, right: 65 }
    : { top: 130, bottom: 110, left: 450, right: 160 };

/** Where the swipe line starts: the middle of the area a cell is fitted into, so it splits the cell. */
const splitStart = (width: number) => {
  const p = fitPadding();
  return Math.round((p.left + width - p.right) / 2);
};

export function MapView({ ref, onPick, onCellClick, onCursor, onView, onCamera, onUnavailable }: MapViewProps) {
  const div = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const loaded = useRef(false);
  const marker = useRef<maplibregl.Marker | null>(null);
  const shown = useRef<GeoJSON.Polygon | null>(null);
  const pending = useRef<{ meta: ResultMeta; fields: GeoJSON.FeatureCollection } | null>(null);
  const pendingBox = useRef<Bbox | null>(null);
  const region = useRef<GeoJSON.Feature | null>(null); // the region's border, drawn again once the style is loaded
  // a comparison: a second, non-interactive map over this one with the compared fields, its camera following
  const topDiv = useRef<HTMLDivElement>(null);
  const top = useRef<{ map: MlMap; loaded: boolean } | null>(null);
  const compared = useRef<{ fields: GeoJSON.FeatureCollection; mode: CompareMode } | null>(null);
  const visible = useRef<Record<LayerGroup, boolean>>({ fields: true, cells: true, labels: true });
  const [compareMode, setCompareMode] = useState<CompareMode | null>(null);
  const [split, setSplit] = useState(0); // the swipe line, px from the map's left side
  // the handlers change identity on every render of the parent; the map registers its listeners once
  const props = useRef({ onPick, onCellClick, onCursor, onView, onCamera, onUnavailable });
  props.current = { onPick, onCellClick, onCursor, onView, onCamera, onUnavailable };

  const fitTo = (poly: GeoJSON.Polygon) => map.current?.fitBounds(bboxOf(poly), { padding: fitPadding(), duration: 800, maxZoom: 13 });

  const showResult = (meta: ResultMeta, fields: GeoJSON.FeatureCollection) => {
    if (!loaded.current) {
      pending.current = { meta, fields };
      return;
    }
    shown.current = meta.cell_geom;
    pendingBox.current = null; // opening a result wins over an earlier request to fit the catalogue
    setData(map.current, "fields", fields);
    setData(map.current, "current-cell", { type: "Feature", geometry: meta.cell_geom, properties: {} });
    fitTo(meta.cell_geom);
  };

  /** The compared fields and mode onto the second map; in the swipe mode it also draws the basemap, covering this one. */
  const drawCompare = () => {
    const t = top.current;
    const c = compared.current;
    if (!t?.loaded || !c) return;
    setData(t.map, "compare", c.fields);
    const show = (id: string, on: boolean) => t.map.getLayer(id) && t.map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
    show("imagery", c.mode === "swipe");
    show("labels", c.mode === "swipe" && visible.current.labels);
    for (const id of ["compare-fill", "compare-line", "compare-line-cut"]) show(id, visible.current.fields);
  };

  const followCamera = () => {
    const m = map.current;
    top.current?.map.jumpTo({ center: m!.getCenter(), zoom: m!.getZoom(), bearing: m!.getBearing(), pitch: m!.getPitch() });
  };

  const showCompare = (fields: GeoJSON.FeatureCollection | null, mode: CompareMode) => {
    const m = map.current;
    if (!fields || !m) {
      top.current?.map.remove();
      top.current = null;
      compared.current = null;
      setCompareMode(null);
      return;
    }
    compared.current = { fields, mode };
    if (!top.current && topDiv.current) {
      const t = new maplibregl.Map({ container: topDiv.current, style: STYLE, interactive: false, attributionControl: false, center: m.getCenter(), zoom: m.getZoom() });
      const entry = { map: t, loaded: false };
      top.current = entry;
      t.on("load", () => {
        addCompareLayers(t);
        entry.loaded = true;
        drawCompare();
      });
    }
    drawCompare();
    if (mode === "swipe" && compareMode !== "swipe") setSplit(splitStart(div.current?.clientWidth ?? window.innerWidth));
    setCompareMode(mode);
  };

  useImperativeHandle(
    ref,
    () => ({
      placeMarker(p, fly) {
        const m = map.current;
        if (!m) return;
        if (!marker.current) {
          const el = document.createElement("div");
          el.className = "point-marker";
          marker.current = new maplibregl.Marker({ element: el }).setLngLat([p.lon, p.lat]).addTo(m);
        } else marker.current.setLngLat([p.lon, p.lat]);
        if (fly) m.flyTo({ center: [p.lon, p.lat], zoom: Math.max(m.getZoom(), 12), duration: 900 });
      },
      showResult,
      clearResult() {
        shown.current = null;
        pending.current = null;
        setData(map.current, "fields", EMPTY);
        setData(map.current, "current-cell", EMPTY);
      },
      showCells(rows) {
        const m = map.current;
        setData(m, "cells", rows ? { type: "FeatureCollection", features: rows.map((r) => ({ type: "Feature", geometry: r.cell_geom, properties: { id: r.id } })) } : EMPTY);
        setData(
          m,
          "cell-labels",
          rows
            ? {
                type: "FeatureCollection",
                features: rows.map((r) => {
                  const label = `${r.cell} · ${formatResultDates(r, true)} · ${r.n_fields ?? 0} ${ru.fields}`;
                  return { type: "Feature", geometry: { type: "Point", coordinates: labelPoint(r.cell_geom) }, properties: { label } };
                }),
              }
            : EMPTY,
        );
      },
      fitTo,
      fitBox([w, s, e, n]) {
        const box: Bbox = [w, s, e, n];
        if (!loaded.current) {
          pendingBox.current = box;
          return;
        }
        map.current?.fitBounds([[w, s], [e < w ? e + 360 : e, n]], { padding: fitPadding(), duration: 800 });
      },
      showRegion(geometry) {
        region.current = geometry ? { type: "Feature", geometry, properties: {} } : null;
        setData(map.current, "region", region.current ?? EMPTY);
      },
      zoomBy(delta) {
        const m = map.current;
        m?.zoomTo(m.getZoom() + delta, { duration: 250 });
      },
      setLayer(group, on) {
        const m = map.current;
        for (const id of LAYER_GROUPS[group]) if (m?.getLayer(id)) m.setLayoutProperty(id, "visibility", on ? "visible" : "none");
        visible.current[group] = on;
        drawCompare();
      },
      showCompare,
    }),
    [compareMode],
  );

  useEffect(() => {
    if (!div.current) return;
    let m: MlMap;
    try {
      if (!hasWebGL()) throw new Error("no WebGL");
      m = new maplibregl.Map({ container: div.current, style: STYLE, center: [-93.6, 42.0], zoom: 6, attributionControl: { compact: true } });
    } catch {
      props.current.onUnavailable();
      return;
    }
    map.current = m;
    const view = () => {
      const b = m.getBounds();
      const c = m.getCenter();
      props.current.onView(m.getZoom() < RESULTS_MIN_ZOOM ? null : [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]);
      props.current.onCamera({ lon: c.lng, lat: c.lat, zoom: m.getZoom() });
    };
    m.on("load", () => {
      addLayers(m);
      if (region.current) setData(m, "region", region.current);
      loaded.current = true;
      if (pending.current) {
        showResult(pending.current.meta, pending.current.fields);
        pending.current = null;
      } else if (pendingBox.current) {
        const [w, s, e, n] = pendingBox.current;
        pendingBox.current = null;
        m.fitBounds([[w, s], [e < w ? e + 360 : e, n]], { padding: fitPadding(), duration: 800 });
      }
      view();
    });
    m.on("moveend", view);
    m.on("move", () => top.current && followCamera());
    m.on("resize", () => shown.current && fitTo(shown.current));

    const fieldAt = (point: maplibregl.PointLike) => (m.getLayer("fields-fill") ? m.queryRenderedFeatures(point, { layers: ["fields-fill"] })[0] : undefined);
    let selected: string | number | undefined;
    m.on("click", (e) => {
      const field = fieldAt(e.point);
      if (field) {
        // a click on a field outlines it and shows its area, not a new point
        if (selected !== undefined) m.setFeatureState({ source: "fields", id: selected }, { selected: false });
        selected = field.id;
        if (selected !== undefined) m.setFeatureState({ source: "fields", id: selected }, { selected: true });
        const node = document.createElement("div");
        node.className = "field-popup";
        const cut = isCut(field) ? ` · ${ru.cutFieldNote}` : "";
        node.textContent = `${formatArea(Number(field.properties?.area_ha))} · #${field.properties?.id ?? field.id ?? "—"}${cut}`;
        new maplibregl.Popup({ closeButton: false, offset: 12 }).setLngLat(e.lngLat).setDOMContent(node).addTo(m);
        return;
      }
      // a copy of the world past ±180°: the point's own longitude (the API takes -180..180)
      props.current.onPick({ lon: wrapLon(e.lngLat.lng), lat: e.lngLat.lat });
    });
    m.on("click", "cells-fill", (e) => {
      const id = e.features?.[0]?.properties?.id;
      if (id && !fieldAt(e.point)) props.current.onCellClick(Number(id));
    });

    let frame = 0;
    const track = (p: LonLat) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => props.current.onCursor({ ...p, zoom: m.getZoom() }));
    };
    let hover: string | number | undefined;
    m.on("mousemove", (e) => {
      track({ lon: wrapLon(e.lngLat.lng), lat: e.lngLat.lat });
      const field = fieldAt(e.point);
      if (hover !== undefined) m.setFeatureState({ source: "fields", id: hover }, { hover: false });
      hover = field?.id;
      if (hover !== undefined) m.setFeatureState({ source: "fields", id: hover }, { hover: true });
      const onCell = !field && m.getLayer("cells-fill") && m.queryRenderedFeatures(e.point, { layers: ["cells-fill"] }).length > 0;
      m.getCanvas().style.cursor = field || onCell ? "pointer" : "crosshair";
    });
    m.on("mouseout", () => props.current.onCursor(null));
    m.on("touchmove", () => {
      const c = m.getCenter(); // no hover on touch screens: follow the map centre
      track({ lon: c.lng, lat: c.lat });
    });
    return () => {
      marker.current?.remove();
      marker.current = null;
      top.current?.map.remove();
      top.current = null;
      loaded.current = false;
      map.current = null;
      m.remove();
    };
  }, []);

  const width = div.current?.clientWidth ?? window.innerWidth;
  const moveSplit = (x: number) => setSplit(Math.min(Math.max(Math.round(x), 0), width));
  return (
    <>
      <div ref={div} className="map-host" data-testid="map" />
      <div
        ref={topDiv}
        className="compare-host"
        data-testid="compare-map"
        style={compareMode === "swipe" ? { clipPath: `inset(0 0 0 ${split}px)` } : compareMode ? undefined : { visibility: "hidden" }}
      />
      {compareMode === "swipe" && (
        <div
          className="swipe-line"
          style={{ left: split }}
          role="slider"
          tabIndex={0}
          aria-label={ru.swipe}
          aria-valuemin={0}
          aria-valuemax={width}
          aria-valuenow={split}
          data-testid="swipe-handle"
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) moveSplit(e.clientX - (div.current?.getBoundingClientRect().left ?? 0));
          }}
          onKeyDown={(e) => {
            const step = e.shiftKey ? 100 : 20;
            if (e.key === "ArrowLeft") moveSplit(split - step);
            else if (e.key === "ArrowRight") moveSplit(split + step);
          }}
        >
          <span className="swipe-knob">
            <GripVertical />
          </span>
        </div>
      )}
    </>
  );
}
