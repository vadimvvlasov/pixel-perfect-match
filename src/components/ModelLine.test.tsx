import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { VariantCatalog, VariantId } from "@/services/api";
import { MockFieldsApi } from "@/services/api/mock/MockFieldsApi";
import { ModelLine } from "./ModelLine";

const ALL: VariantId[] = ["fieldsr", "sen2sr-da", "tci-da"];

async function catalogOf(served: VariantId[] | null, gpuBusy: VariantId[] = []): Promise<VariantCatalog> {
  const api = new MockFieldsApi();
  api.setRunner(served, gpuBusy);
  return api.variants();
}

const about = () => userEvent.click(screen.getByRole("button", { name: "О модели" }));

describe("ModelLine", () => {
  it("fieldsr is the global model; the info popover says where it is trained and has its figures in full", async () => {
    render(<ModelLine catalog={await catalogOf(ALL)} failed={false} variantId="fieldsr" />);
    expect(screen.getByTestId("model-line")).toHaveTextContent("Модель: глобальная (США, Бразилия, Россия)");
    expect(screen.queryByTestId("quality-note")).toBeNull();
    await about();
    expect(screen.getByTestId("quality-note")).toHaveTextContent("обучена на полях США, Бразилии и России");
    const note = screen.getByTestId("figures-note");
    expect(note).toHaveTextContent("Качество S 0,535 на 13 эталонных ячейках США (больше — лучше): разрезано или пропущено 4,9 % полей.");
    expect(note).toHaveTextContent("Ячейка 15TWJ_0_8 за 1 мар. 2021 г. – 30 сент. 2021 г. на сервере демо: 3 мин 17 с, если снимки уже скачаны, 8 мин 33 с — если нет.");
    expect(note).toHaveTextContent("На AWS (g4dn.2xlarge) такая ячейка стоила бы ≈ 0,11 $, spot ≈ 0,04 $");
    expect(note.textContent).toMatch(/Измерено 24 нояб\. 2026 г\.$/);
    expect(screen.queryByTestId("runner-offline")).toBeNull();
  });

  it("another variant shows its catalog title and its own note; no figures note for one without figures", async () => {
    render(<ModelLine catalog={await catalogOf(ALL)} failed={false} variantId="tci-da" />);
    expect(screen.getByTestId("model-name")).toHaveTextContent("TCI → Delineate Anything");
    await about();
    expect(screen.getByTestId("quality-note")).toHaveTextContent("Качество проверялось только на полях США");
    expect(screen.queryByTestId("figures-note")).toBeNull();
  });

  it("runner offline: one line says the job waits in the queue", async () => {
    render(<ModelLine catalog={await catalogOf(null)} failed={false} variantId="fieldsr" />);
    expect(screen.getByTestId("runner-offline")).toHaveTextContent("задача подождёт в очереди");
  });

  it("the chosen variant's GPU is busy: said under the line", async () => {
    const { rerender } = render(<ModelLine catalog={await catalogOf(ALL, ["sen2sr-da"])} failed={false} variantId="sen2sr-da" />);
    expect(screen.getByTestId("model-gpu-busy")).toHaveTextContent("GPU занята, расчёт начнётся позже");
    rerender(<ModelLine catalog={await catalogOf(ALL, ["sen2sr-da"])} failed={false} variantId="fieldsr" />);
    expect(screen.queryByTestId("model-gpu-busy")).toBeNull();
  });

  it("loading: a placeholder name; a failed catalog says the default is used", () => {
    const { rerender } = render(<ModelLine catalog={undefined} failed={false} variantId={null} />);
    expect(screen.getByTestId("model-name")).toHaveTextContent("…");
    rerender(<ModelLine catalog={undefined} failed variantId={null} />);
    expect(screen.getByTestId("variants-failed")).toHaveTextContent("способом по умолчанию");
  });
});
