import { createRef } from 'react';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import MapView, { type MapHandle } from '@/components/fields/MapView';

type Click = { point: { x: number; y: number }; lngLat: { lng: number; lat: number } };
const calls = vi.hoisted(() => ({
  click: null as ((e: Click) => void) | null,
  query: vi.fn(), popup: vi.fn(), zoom: vi.fn(),
}));
vi.mock('maplibre-gl', () => ({
  setWorkerUrl: vi.fn(),
  Map: class {
    on(name: string, cb: (e: Click) => void) {
      if (name === 'click') calls.click = cb;
      if (name === 'load') queueMicrotask(() => cb({ point: { x: 0, y: 0 }, lngLat: { lng: 0, lat: 0 } }));
      return this;
    }
    addSource() {} addLayer() {} remove() {} setFeatureState() {}
    getLayer() { return {}; }
    queryRenderedFeatures = calls.query;
    getZoom() { return 6; }
    zoomTo = calls.zoom;
    getBounds() { return { getWest: () => -100, getSouth: () => 40, getEast: () => -90, getNorth: () => 50 }; }
    getCenter() { return { lng: -93.6, lat: 42 }; }
  },
  Popup: class {
    setLngLat() { return this; }
    setDOMContent() { return this; }
    addTo = calls.popup;
  },
}));
vi.mock('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url', () => ({ default: 'worker' }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); calls.query.mockReset(); calls.popup.mockReset(); calls.zoom.mockReset(); calls.click = null; });
const e: Click = { point: { x: 20, y: 20 }, lngLat: { lng: -90.7, lat: 44.9 } };
async function setup() {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as WebGLRenderingContext);
  const onPoint = vi.fn(), onResult = vi.fn(), onReady = vi.fn(), ref = createRef<MapHandle>();
  render(<MapView ref={ref} onPoint={onPoint} onResult={onResult} onReady={onReady} onBounds={() => {}} onCursor={() => {}} />);
  await waitFor(() => expect(onReady).toHaveBeenCalled());
  return { onPoint, onResult, ref };
}
it('empty map click sets the point only', async () => {
  const { onPoint, onResult } = await setup();
  calls.query.mockReturnValue([]);
  act(() => calls.click?.(e));
  expect(onPoint).toHaveBeenCalledWith({ lon: -90.7, lat: 44.9 });
  expect(onResult).not.toHaveBeenCalled();
});
it('computed-cell click sets the point and selects its result', async () => {
  const { onPoint, onResult } = await setup();
  calls.query.mockReturnValueOnce([]).mockReturnValueOnce([{ properties: { id: 8 } }]);
  act(() => calls.click?.(e));
  expect(onPoint).toHaveBeenCalledWith({ lon: -90.7, lat: 44.9 });
  expect(onResult).toHaveBeenCalledWith(8);
});
it('field click opens only the popup without moving the point', async () => {
  const { onPoint, onResult } = await setup();
  calls.query.mockReturnValue([{ id: 1, properties: { area_ha: 12.5, id: '15TWJ_1' } }]);
  act(() => calls.click?.(e));
  expect(calls.popup).toHaveBeenCalledOnce();
  expect(onPoint).not.toHaveBeenCalled();
  expect(onResult).not.toHaveBeenCalled();
});
it('MapHandle.zoomBy changes the current zoom relatively', async () => {
  const { ref } = await setup();
  act(() => ref.current?.zoomBy(1));
  expect(calls.zoom).toHaveBeenCalledWith(7);
});
