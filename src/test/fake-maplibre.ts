// jsdom has no WebGL: a fake MapLibre that records what the app asks of the map. Used through
// vi.mock("maplibre-gl", () => import("./test/fake-maplibre")); tests read `maps` and `markers`.
import { vi } from "vitest";

export type FakeMap = {
  handlers: Record<string, ((e?: unknown) => void)[]>;
  sources: Record<string, { setData: ReturnType<typeof vi.fn> }>;
  flyTo: ReturnType<typeof vi.fn>;
  fitBounds: ReturnType<typeof vi.fn>;
};
export const maps: FakeMap[] = [];
export const markers: { lngLat: [number, number] }[] = [];

export class Map {
  handlers: Record<string, ((e?: unknown) => void)[]> = {};
  sources: Record<string, { setData: ReturnType<typeof vi.fn> }> = {};
  flyTo = vi.fn();
  fitBounds = vi.fn();
  constructor() {
    maps.push(this);
  }
  on(event: string, a: unknown, b?: unknown) {
    const key = typeof a === "string" ? `${event}:${a}` : event;
    (this.handlers[key] ??= []).push((typeof a === "string" ? b : a) as (e?: unknown) => void);
    return this;
  }
  addControl() {}
  addSource(id: string) {
    this.sources[id] = { setData: vi.fn() };
  }
  layers: string[] = [];
  addLayer(layer: { id: string }) {
    this.layers.push(layer.id);
  }
  getLayer(id: string) {
    return this.layers.includes(id) ? { id } : undefined;
  }
  setLayoutProperty = vi.fn();
  setFeatureState = vi.fn();
  zoomTo = vi.fn();
  getSource(id: string) {
    return this.sources[id];
  }
  getZoom() {
    return 6;
  }
  getCenter() {
    return { lng: 0, lat: 0 };
  }
  getBounds() {
    return { getWest: () => -94, getSouth: () => 41, getEast: () => -93, getNorth: () => 42 };
  }
  getCanvas() {
    return { style: {} };
  }
  queryRenderedFeatures() {
    return [];
  }
  remove() {}
}
export class Marker {
  lngLat: [number, number] = [0, 0];
  setLngLat(ll: [number, number]) {
    this.lngLat = ll;
    return this;
  }
  addTo() {
    markers.push(this);
    return this;
  }
  remove() {}
}
export class Popup {
  setLngLat() {
    return this;
  }
  setDOMContent() {
    return this;
  }
  addTo() {
    return this;
  }
}
export const setWorkerUrl = vi.fn();
