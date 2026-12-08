// «Оценка»: what computing a set of grid cells over one season would cost on AWS, from fieldsr's figures of one cell
// (`cost_aws`: an estimate from the x99 times, no AWS run). On-demand is the price; spot is shown as a hint.
import type { Figures, VariantCatalog } from "@/services/api";
import { inRegion } from "./catalog";
import type { Bbox, Country, Region, RegionsFile } from "./regions";

export interface Price {
  instance: string;
  onDemandUsd: number;
  /** null: the provider has no spot price here (RunPod's on-demand is the one price). */
  spotUsd: number | null;
  pricesDate: string;
  /** Instance hours for all the cells one after another; null: the runner sends no time. */
  hours: number | null;
}

/** The price of `cells` season cells by these figures; null without a cost (not measured). */
export function priceOf(cells: number, f: Figures | null | undefined): Price | null {
  const c = f?.cost_aws;
  if (!c) return null;
  return {
    instance: c.instance,
    onDemandUsd: cells * c.on_demand_usd,
    spotUsd: cells * c.spot_usd,
    pricesDate: c.prices_date,
    hours: c.seconds === undefined ? null : (cells * c.seconds) / 3600,
  };
}

/**
 * RunPod's cheapest 24 GB GPU (the person's choice, 2026-12-02; the price by hand, fieldsr has no RunPod figures:
 * docs/fieldsr-requests.md F12). The time of a cell is the demo server's (x99, RTX 3090) with an empty imagery
 * cache, as `cost_aws` takes it: an A5000 is somewhat slower, so the estimate is a floor.
 */
export const RUNPOD = { gpu: "RTX A5000", usdPerHour: 0.16, pricesDate: "2026-12-02" } as const;

/** The price of `cells` season cells on RunPod's RUNPOD GPU; null without the time of a cell (not measured). */
export function runpodPriceOf(cells: number, f: Figures | null | undefined): Price | null {
  const s = f?.time_x99?.cold_s;
  if (s === undefined) return null;
  const hours = (cells * s) / 3600;
  return { instance: `RunPod ${RUNPOD.gpu}`, onDemandUsd: hours * RUNPOD.usdPerHour, spotUsd: null, pricesDate: RUNPOD.pricesDate, hours };
}

/** The catalog without AWS costs (a tester sees no prices): the cell price, the cards and the model line drop them. */
export function withoutPrices(c: VariantCatalog | undefined): VariantCatalog | undefined {
  const strip = (f: Figures | null) => f && { ...f, cost_aws: null }; // RunPod's price is shown only with `prices`
  return c && { ...c, variants: c.variants.map((v) => ({ ...v, figures: strip(v.figures), cpu_figures: strip(v.cpu_figures) })) };
}

/** What the estimate is for: a whole country or one of its regions. */
export interface Area {
  country: Country;
  region: Region | null;
}

export const areaCells = (a: Area) => (a.region ?? a.country).cells;

/** Regions left out of their country's box: far from the rest, they would turn the country's view into an ocean. */
const FAR_REGIONS = new Set(["US-AK", "US-HI"]);

/**
 * The box the map fits for an area: a region's own; a country's, the union of its regions' boxes without the far ones
 * and those across the antimeridian (Chukotka): null if none is left.
 */
export function areaBox(a: Area): Bbox | null {
  if (a.region) return a.region.bbox;
  const boxes = a.country.regions.filter((r) => !FAR_REGIONS.has(r.code) && r.bbox[0] <= r.bbox[2]).map((r) => r.bbox);
  if (!boxes.length) return null;
  return [Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1])), Math.max(...boxes.map((b) => b[2])), Math.max(...boxes.map((b) => b[3]))];
}

/** The area of a code of regions.json: a country ("US") or a region ("US-IA"); null if the file has none. */
export function areaOf(code: string | null, file: RegionsFile | undefined): Area | null {
  if (!code || !file) return null;
  for (const country of file.countries) {
    if (country.code === code) return { country, region: null };
    const region = country.regions.find((r) => r.code === code);
    if (region) return { country, region };
  }
  return null;
}

/** The region a point is in; null: none of the file's (the sea, another country). */
export function regionAt(p: [number, number], file: RegionsFile | undefined): Region | null {
  for (const country of file?.countries ?? []) for (const r of country.regions) if (inRegion(p, r)) return r;
  return null;
}
