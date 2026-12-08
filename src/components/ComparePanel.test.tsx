import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { ApiProvider, type FieldsApi, type ResultMeta } from "@/services/api";
import type { CompareMode } from "./MapView";
import { ComparePanel } from "./ComparePanel";

const geom: GeoJSON.Polygon = { type: "Polygon", coordinates: [[[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1], [0, 0]]] };
const A: ResultMeta = { id: 7, cell: "15TUF_6_9", variant: "sen2sr-da", scene_date: null, start_date: "2025-06-01", end_date: "2025-06-30", n_images: 2, model_version: "a", cell_geom: geom, n_fields: 2 };
const B: ResultMeta = { ...A, id: 8, variant: "tci-da", n_images: 3, model_version: "b", n_fields: 1 };

const square = (x: number, area_ha: number): GeoJSON.Feature => ({
  type: "Feature",
  geometry: { type: "Polygon", coordinates: [[[x, 0], [x + 0.001, 0], [x + 0.001, 0.001], [x, 0.001], [x, 0]]] },
  properties: { area_ha, edges: "" },
});
const FIELDS: Record<number, GeoJSON.Feature[]> = { 7: [square(0, 2), square(0.01, 4)], 8: [square(0, 3)] };

function renderPanel(cellResults: ResultMeta[]) {
  const api = {
    cellResults: vi.fn(async () => cellResults),
    getFields: vi.fn(async (id: number) => ({ type: "FeatureCollection", features: FIELDS[id] })),
  } as unknown as FieldsApi;
  const onCompare = vi.fn();
  function Harness() {
    const [compared, setCompared] = useState<ResultMeta | null>(null);
    const [mode, setMode] = useState<CompareMode>("overlay");
    return (
      <ComparePanel
        result={A}
        compared={compared}
        mode={mode}
        onCompare={(r) => (onCompare(r), setCompared(r))}
        onMode={setMode}
      />
    );
  }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ApiProvider api={api}>
        <Harness />
      </ApiProvider>
    </QueryClientProvider>,
  );
  return { api, onCompare };
}

/** A table row as its cells' texts joined by spaces (Intl puts no-break spaces before units). */
const text = (row: Element) => [...row.children].map((c) => (c.textContent ?? "").replace(/\s+/g, " ").trim()).join(" ");

describe("ComparePanel", () => {
  it("lists the cell's other results; a choice shows both in a table, a mode switch and a way back", async () => {
    const user = userEvent.setup();
    const { api, onCompare } = renderPanel([B, A]); // the shown result itself is not offered
    expect(api.cellResults).not.toHaveBeenCalled(); // loaded when opened
    await user.click(screen.getByTestId("compare-toggle"));
    const choices = await screen.findAllByTestId("compare-choice");
    expect(choices).toHaveLength(1);
    expect(choices[0]).toHaveTextContent(/^tci-da\s*1 июн\. 2025 г\. – 30 июн\. 2025 г\. · 3 снимка · 1 полей$/);

    await user.click(choices[0]);
    expect(onCompare).toHaveBeenCalledWith(B);
    const table = await screen.findByTestId("compare-table");
    expect(within(table).getAllByRole("row").map(text)).toEqual([
      " Этот Другой",
      "Способ расчёта sen2sr-da tci-da",
      "Даты 01.06.25–30.06.25 01.06.25–30.06.25",
      "Снимков 2 3",
      "Полей 2 1",
      "Площадь 6 га 3 га",
      "Медиана 3 га 3 га",
      "На краю ячейки 0 0",
      "Есть в другом 50 % 100 %",
    ]);
    // A's first field lies in B's only field, its second does not; B's field is A's first
    expect(text(screen.getByTestId("compare-found"))).toBe("Есть в другом 50 % 100 %");

    await user.click(screen.getByRole("radio", { name: "Шторка" }));
    expect(screen.getByText("Слева от шторки — этот результат, справа — сравниваемый.")).toBeInTheDocument();
    await user.click(screen.getByTestId("compare-stop"));
    expect(onCompare).toHaveBeenLastCalledWith(null);
    expect(screen.getByTestId("compare-toggle")).toBeInTheDocument();
  });

  it("no other result of the cell: says how to get one", async () => {
    const user = userEvent.setup();
    renderPanel([A]);
    await user.click(screen.getByTestId("compare-toggle"));
    expect(await screen.findByTestId("compare-none")).toHaveTextContent("Других результатов этой ячейки нет");
  });
});
