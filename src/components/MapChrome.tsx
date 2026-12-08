import { Crosshair, Keyboard, Layers, Minus, Plus, Satellite, Search } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ru } from "@/i18n/ru";
import type { LayerGroup } from "@/map/style";

export interface MapChromeProps {
  /** "MOCK · <scenario>" when the mock backend is active. */
  mockScenario: string | null;
  onSearch(): void;
  onHelp(): void;
  onZoom(delta: number): void;
  onLocate(): void;
  layers: Record<LayerGroup, boolean>;
  onLayer(group: LayerGroup, visible: boolean): void;
  /** What the legend lists: only what is on screen. */
  legend: { fields: boolean; cut: boolean; compare: boolean; cells: boolean; selected: boolean };
  /** Kilometres per 80 px at the map centre. */
  scaleKm: number;
}

const LAYER_NAMES: Record<LayerGroup, string> = { fields: ru.fieldLayer, cells: ru.cellLayer, labels: ru.labels };

/** Everything that floats over the map besides the panel: source, search, zoom, layers, legend, scale. */
export function MapChrome({ mockScenario, onSearch, onHelp, onZoom, onLocate, layers, onLayer, legend, scaleKm }: MapChromeProps) {
  const [layersOpen, setLayersOpen] = useState(false);
  return (
    <>
      <div className="map-topbar">
        <div className="map-source glass">
          <Satellite />
          <div>
            <strong>{ru.satellite}</strong>
            <small>{ru.satelliteSource}</small>
          </div>
        </div>
        <div className="map-top-right">
          {mockScenario && (
            <div className="mock-pill glass">
              {ru.demo} · {mockScenario}
            </div>
          )}
          <Button variant="ghost" className="search-button glass" onClick={onSearch} aria-label={ru.search}>
            <Search />
            <span>{ru.search}</span>
            <kbd>⌘ K</kbd>
          </Button>
        </div>
      </div>

      <div className="map-tools">
        <div className="tool-group glass">
          <Button variant="ghost" size="icon" title={ru.zoomIn} aria-label={ru.zoomIn} onClick={() => onZoom(1)}>
            <Plus />
          </Button>
          <Button variant="ghost" size="icon" title={ru.zoomOut} aria-label={ru.zoomOut} onClick={() => onZoom(-1)}>
            <Minus />
          </Button>
        </div>
        <Button variant="ghost" size="icon" className="tool-single glass" title={ru.layers} aria-label={ru.layers} aria-expanded={layersOpen} onClick={() => setLayersOpen(!layersOpen)}>
          <Layers />
        </Button>
        <Button variant="ghost" size="icon" className="tool-single glass" title={ru.locate} aria-label={ru.locate} onClick={onLocate}>
          <Crosshair />
        </Button>
        {layersOpen && (
          <div className="layers-popover glass">
            <h3>{ru.layers}</h3>
            {(Object.keys(LAYER_NAMES) as LayerGroup[]).map((g) => (
              <label className="layer-row" key={g}>
                <span className={`swatch swatch-${g}`} />
                {LAYER_NAMES[g]}
                <input type="checkbox" checked={layers[g]} onChange={() => onLayer(g, !layers[g])} />
              </label>
            ))}
          </div>
        )}
      </div>

      <div className="map-bottom">
        <div className="map-legend glass">
          {legend.fields && (
            <div>
              <span className="swatch swatch-fields" />
              {ru.fieldLayer}
            </div>
          )}
          {legend.cut && (
            <div data-testid="legend-cut">
              <span className="swatch swatch-cut" />
              {ru.cutFields}
            </div>
          )}
          {legend.compare && (
            <div data-testid="legend-compare">
              <span className="swatch swatch-compare" />
              {ru.comparedLayer}
            </div>
          )}
          {legend.cells && (
            <div>
              <span className="swatch swatch-cells" />
              {ru.cellLayer}
            </div>
          )}
          {legend.selected && (
            <div>
              <span className="swatch swatch-selected" />
              {ru.selected}
            </div>
          )}
        </div>
        <div className="bottom-help">
          <div className="scale-block">
            {new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 }).format(scaleKm)} {ru.scale}
            <div className="scale-line" />
          </div>
          <Button variant="ghost" size="icon" className="tool-single glass" aria-label={ru.shortcuts} title={ru.shortcuts} onClick={onHelp}>
            <Keyboard />
          </Button>
        </div>
      </div>
    </>
  );
}

/** Kilometres per 80 px at a latitude and zoom (Web Mercator, 256 px tiles). */
export const scaleKm = (lat: number, zoom: number) => (80 * 156.543 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;
