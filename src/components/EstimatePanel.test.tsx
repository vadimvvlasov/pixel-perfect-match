import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { areaOf } from "@/lib/estimate";
import type { RegionsFile } from "@/lib/regions";
import type { VariantId, VariantInfo } from "@/services/api";
import { MockFieldsApi } from "@/services/api/mock/MockFieldsApi";
import { EstimatePanel } from "./EstimatePanel";

const square = { type: "Polygon" as const, coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] };
const FILE: RegionsFile = {
  source: "test",
  grid: "test",
  generated: "2026-12-01",
  countries: [
    {
      code: "US",
      name_ru: "США",
      cells: 80_000,
      regions: [
        { code: "US-AL", name: "Alabama", name_ru: "Алабама", bbox: [0, 0, 1, 1], cells: 1_400, geometry: square },
        { code: "US-IA", name: "Iowa", name_ru: "Айова", bbox: [0, 0, 1, 1], cells: 1_500, geometry: square },
      ],
    },
    { code: "BR", name_ru: "Бразилия", cells: 90_000, regions: [] },
  ],
};

async function variant(id: VariantId): Promise<VariantInfo> {
  return (await new MockFieldsApi().variants()).variants.find((v) => v.id === id)!;
}

function Harness({ start, info }: { start: string | null; info: VariantInfo | undefined }) {
  const [code, setCode] = useState(start);
  return (
    <TooltipProvider>
      <EstimatePanel regions={FILE} area={areaOf(code, FILE)} onArea={setCode} variant={info} />
    </TooltipProvider>
  );
}

describe("EstimatePanel", () => {
  it("a region: its cells and the price on a GPU and a CPU instance, on-demand; spot and the rest in the hint", async () => {
    render(<Harness start="US-IA" info={await variant("fieldsr")} />);
    expect(screen.getByTestId("estimate-cells")).toHaveTextContent("≈ 1 500 ячеек за сезон");
    expect(screen.getByTestId("estimate-gpu")).toHaveTextContent("≈ 161 $"); // 1500 × 0,1074
    expect(screen.getByTestId("estimate-cpu")).toHaveTextContent("≈ 482 $"); // 1500 × 0,3213
    const hint = screen.getByTestId("estimate-gpu").getAttribute("aria-description")!.replace(/\s/g, " ");
    expect(hint).toBe("spot ≈ 55 $ · g4dn.2xlarge · ≈ 214 ч работы · цены на 24 нояб. 2026 г.");
    expect(screen.getByTestId("estimate-runpod")).toHaveTextContent("≈ 34 $"); // 1500 × 513,4 s × 0,16 $/ч
    const runpod = screen.getByTestId("estimate-runpod").getAttribute("aria-description")!.replace(/\s/g, " ");
    expect(runpod).toBe("RunPod RTX A5000 · ≈ 214 ч работы · цены на 2 дек. 2026 г.");
  });

  it("the person picks a country (all of it) or another region; the regions are in alphabetical order", async () => {
    render(<Harness start="US-IA" info={await variant("fieldsr")} />);
    const regions = screen.getByTestId("estimate-region");
    expect([...regions.querySelectorAll("option")].map((o) => o.textContent)).toEqual(["Вся страна", "Айова", "Алабама"]);
    await userEvent.selectOptions(regions, "US");
    expect(screen.getByTestId("estimate-cells")).toHaveTextContent("≈ 80 000 ячеек за сезон");
    await userEvent.selectOptions(screen.getByTestId("estimate-country"), "BR");
    expect(screen.getByTestId("estimate-cells")).toHaveTextContent("≈ 90 000 ячеек за сезон");
  });

  it("nothing chosen and no point: a hint; a variant without figures: no price", async () => {
    const { unmount } = render(<Harness start={null} info={await variant("fieldsr")} />);
    expect(screen.getByTestId("estimate")).toHaveTextContent("Выберите регион — или точку на карте.");
    expect(screen.queryByTestId("estimate-region")).toBeNull();
    unmount();
    render(<Harness start="US-IA" info={await variant("tci-da")} />);
    expect(screen.getByTestId("estimate-none")).toHaveTextContent("Нет оценки: эта версия модели ещё не измерена.");
    expect(screen.queryByTestId("estimate-gpu")).toBeNull();
  });

  it("only the CPU price unknown: a dash in its row", async () => {
    render(<Harness start="US-IA" info={{ ...(await variant("fieldsr")), cpu_figures: null }} />);
    expect(screen.getByTestId("estimate-gpu")).toHaveTextContent("≈ 161 $");
    expect(screen.getByTestId("estimate-cpu")).toHaveTextContent("—");
  });
});
