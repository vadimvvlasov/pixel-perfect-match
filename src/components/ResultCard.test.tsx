import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ApiProvider, type FieldsApi, type ResultMeta } from "@/services/api";
import { ResultCard } from "./ResultCard";

const RESULT: ResultMeta = {
  id: 7,
  cell: "15TUF_6_9",
  variant: "sen2sr-da",
  scene_date: null,
  start_date: "2025-06-01",
  end_date: "2025-06-30",
  n_images: 2,
  model_version: "a3d3a5600f80",
  cell_geom: { type: "Polygon", coordinates: [[[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1], [0, 0]]] },
  n_fields: 4,
};

const field = (area_ha: number, edges = ""): GeoJSON.Feature => ({
  type: "Feature",
  geometry: { type: "Polygon", coordinates: [[[0, 0], [0.001, 0], [0.001, 0.001], [0, 0]]] },
  properties: { id: area_ha, area_ha, edges },
});

/** Intl puts no-break spaces before the unit. */
const text = (el: Element) => (el.textContent ?? "").replace(/\s+/g, " ");

const COMPARE = { compared: null, mode: "overlay", onCompare: () => {}, onMode: () => {} } as const;

function renderCard(features: GeoJSON.Feature[], result: ResultMeta = RESULT, compare?: typeof COMPARE) {
  const api = { getFields: vi.fn(async () => ({ type: "FeatureCollection", features })), getRunLog: vi.fn(), listResults: vi.fn(async () => []) } as unknown as FieldsApi;
  const client = new QueryClient();
  const card = (r: ResultMeta) => (
    <QueryClientProvider client={client}>
      <ApiProvider api={api}>
        <ResultCard result={r} downloadUrl={(f) => `/x.${f}`} compare={compare} />
      </ApiProvider>
    </QueryClientProvider>
  );
  const { rerender } = render(card(result));
  return { show: (r: ResultMeta) => rerender(card(r)) };
}

describe("ResultCard", () => {
  it("shows the area, the median, the fields cut by the cell's border and the size histogram", async () => {
    renderCard([field(0.4, "S"), field(3.2), field(7.5), field(150.25, "NE")]);
    expect(text(await screen.findByTestId("result-total-area"))).toBe("161,4 га");
    expect(text(screen.getByTestId("result-median-area"))).toBe("5,4 га");
    expect(screen.getByTestId("result-cut-fields")).toHaveTextContent("2");
    const bars = within(screen.getByTestId("size-histogram")).getAllByRole("listitem").map((li) => li.title);
    expect(bars).toEqual(["<1 га: 1", "1–2 га: 0", "2–5 га: 1", "5–10 га: 1", "10–20 га: 0", "20–50 га: 0", "50–100 га: 0", "≥100 га: 1"]);
  });

  it("offers GeoJSON, and the GeoPackage and GeoParquet a result has", async () => {
    renderCard([field(1)]);
    const links = () => within(screen.getByTestId("downloads")).getAllByRole("link");
    expect(links().map((a) => [a.textContent, a.getAttribute("href")])).toEqual([["GeoJSON", "/x.geojson"]]); // a v1 result
    renderCard([field(1)], { ...RESULT, id: 8, formats: ["parquet", "gpkg"] });
    const all = within(screen.getAllByTestId("downloads")[1]).getAllByRole("link");
    expect(all.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["GeoJSON", "/x.geojson"],
      ["GeoPackage", "/x.gpkg"],
      ["GeoParquet", "/x.parquet"],
    ]);
  });

  it("another result replaces the run log and the comparison, never adds to them", async () => {
    const { show } = renderCard([field(1)], RESULT, COMPARE);
    for (const id of [2, 3, 1, 4]) show({ ...RESULT, id });
    expect(screen.getAllByTestId("run-log-toggle")).toHaveLength(1);
    expect(screen.getAllByText("Сравнить с другим результатом")).toHaveLength(1);
  });

  it("no fields: no statistics", async () => {
    renderCard([]);
    expect(await screen.findByTestId("result-fields-count")).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByTestId("result-stats")).toBeNull();
  });

  it("copies the version", async () => {
    const user = userEvent.setup();
    renderCard([field(1)]);
    await user.click(screen.getByTestId("copy-version"));
    expect(await navigator.clipboard.readText()).toBe("a3d3a5600f80");
    expect(screen.getByTestId("copy-version")).toHaveAccessibleName("Скопировано");
  });
});
