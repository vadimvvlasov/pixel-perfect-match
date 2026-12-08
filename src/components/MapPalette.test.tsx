import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { RegionsFile } from "@/lib/regions";
import { ApiProvider, type FieldsApi, NetworkError, type Place } from "@/services/api";
import { MapPalette } from "./MapPalette";

const square = { type: "Polygon" as const, coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] };
const IOWA = { code: "US-IA", name: "Iowa", name_ru: "Айова", bbox: [-96.6, 40.4, -90.1, 43.5] as [number, number, number, number], cells: 1_500, geometry: square };
const REGIONS: RegionsFile = {
  source: "test",
  grid: "test",
  generated: "2026-12-01",
  countries: [{ code: "US", name_ru: "США", cells: 80_000, regions: [IOWA] }],
};
const AMES: Place = { name: "Ames", detail: "Iowa, United States", lon: -93.62, lat: 42.03, bbox: [-93.7, 41.98, -93.56, 42.08] };

function renderPalette(places: FieldsApi["places"]) {
  const api = { places: vi.fn(places) } as unknown as FieldsApi;
  const on = { onClose: vi.fn(), onPoint: vi.fn(), onCell: vi.fn(), onRegion: vi.fn(), onPlace: vi.fn(), onJob: vi.fn() };
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ApiProvider api={api}>
        <MapPalette open jobs={[]} cells={[]} regions={REGIONS} {...on} />
      </ApiProvider>
    </QueryClientProvider>,
  );
  return { places: api.places as ReturnType<typeof vi.fn>, ...on };
}

describe("MapPalette", () => {
  it("finds a state by its Russian name at once and goes there", async () => {
    const p = renderPalette(async () => []);
    await userEvent.type(screen.getByRole("combobox"), "айо");
    expect(screen.getByText("Штаты и регионы")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("option", { name: /Айова/ }));
    expect(p.onRegion).toHaveBeenCalledWith(IOWA);
    expect(p.onClose).toHaveBeenCalled();
  });

  it("asks for towns once the typing pauses, shows them with the credit and goes to one", async () => {
    const p = renderPalette(async (q) => (q === "ames" ? [AMES] : []));
    await userEvent.type(screen.getByRole("combobox"), "ames");
    expect(await screen.findByRole("option", { name: /Ames.*Iowa, United States/ })).toBeInTheDocument();
    expect(p.places).toHaveBeenCalledTimes(1); // not once per letter
    expect(p.places.mock.calls[0][0]).toBe("ames");
    expect(screen.getByText(/© OpenStreetMap/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("option", { name: /Ames/ }));
    expect(p.onPlace).toHaveBeenCalledWith(AMES);
  });

  it("does not ask for towns for two letters or for coordinates", async () => {
    const p = renderPalette(async () => [AMES]);
    await userEvent.type(screen.getByRole("combobox"), "am");
    await new Promise((r) => setTimeout(r, 600));
    await userEvent.clear(screen.getByRole("combobox"));
    await userEvent.type(screen.getByRole("combobox"), "42.03, -93.62");
    await new Promise((r) => setTimeout(r, 600));
    expect(p.places).not.toHaveBeenCalled();
    expect(screen.getByRole("option", { name: /Перейти к точке/ })).toBeInTheDocument();
  });

  it("says when the town search fails, the states still found", async () => {
    renderPalette(async () => {
      throw new NetworkError();
    });
    await userEvent.type(screen.getByRole("combobox"), "iowa");
    expect(await screen.findByText("Поиск городов сейчас недоступен")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /Айова/ })).toBeInTheDocument();
    expect(screen.queryByText("Ничего не найдено")).not.toBeInTheDocument();
  });

  it("says nothing was found only after the towns were searched", async () => {
    renderPalette(async () => []);
    await userEvent.type(screen.getByRole("combobox"), "атлантида");
    expect(screen.queryByText("Ничего не найдено")).not.toBeInTheDocument();
    expect(screen.getByText("Ищу города…")).toBeInTheDocument();
    expect(await screen.findByText("Ничего не найдено")).toBeInTheDocument();
    expect(screen.queryByText("Ищу города…")).not.toBeInTheDocument();
  });
});
