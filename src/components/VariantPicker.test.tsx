import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { VariantCatalog, VariantId } from "@/services/api";
import { MockFieldsApi } from "@/services/api/mock/MockFieldsApi";
import { PointForm } from "./PointForm";
import { defaultVariant, VariantPicker } from "./VariantPicker";

/** The mock's catalog with the runner serving `served` (null: offline): the same catalog as the Worker's. */
async function catalogOf(served: VariantId[] | null): Promise<VariantCatalog> {
  const api = new MockFieldsApi();
  api.setRunner(served);
  return api.variants();
}

const radio = (name: RegExp) => screen.getByRole("radio", { name });

describe("VariantPicker", () => {
  it("one card per variant, the default marked; another variant is reported when chosen", async () => {
    const catalog = await catalogOf(["fieldsr", "sen2sr-da", "tci-da"]);
    const onChange = vi.fn();
    render(<VariantPicker catalog={catalog} failed={false} value={defaultVariant(catalog)} onChange={onChange} />);
    expect(screen.getAllByTestId("variant-card").map((c) => c.dataset.variant)).toEqual(["fieldsr", "sen2sr-da", "tci-da"]);
    expect(radio(/^fieldsr/)).toBeChecked();
    expect(screen.getAllByTestId("variant-card")[0]).toHaveTextContent("по умолчанию");
    await userEvent.click(screen.getByText("TCI → Delineate Anything"));
    expect(onChange).toHaveBeenCalledWith("tci-da");
  });

  it("each card has fieldsr's figures of its version, or says they are not measured", async () => {
    const catalog = await catalogOf(["fieldsr", "sen2sr-da", "tci-da"]); // the mock: T57 figures, none for tci-da
    render(<VariantPicker catalog={catalog} failed={false} value="fieldsr" onChange={() => {}} />);
    const [fieldsr, sen2sr, tci] = screen.getAllByTestId("variant-card");
    expect(fieldsr).toHaveTextContent("S 0,535 · ячейка за сезон 3–9 мин · AWS ≈ 0,11 $");
    expect(sen2sr).toHaveTextContent("S 0,502 · ячейка за сезон 7–15 мин");
    expect(tci).toHaveTextContent("качество и время этой версии ещё не измерены");
    expect(screen.getAllByTestId("variant-figures")).toHaveLength(2);
  });

  it("no figures line without a version (the runner never reported one)", async () => {
    render(<VariantPicker catalog={await catalogOf(null)} failed={false} value="tci-da" onChange={() => {}} />);
    expect(screen.queryByTestId("variant-figures")).toBeNull();
    expect(screen.queryByTestId("variant-figures-none")).toBeNull();
  });

  it("a variant the runner does not serve is greyed out with the reason and cannot be chosen", async () => {
    const catalog = await catalogOf(["sen2sr-da"]);
    const onChange = vi.fn();
    render(<VariantPicker catalog={catalog} failed={false} value="sen2sr-da" onChange={onChange} />);
    expect(radio(/^fieldsr/)).toBeDisabled();
    expect(radio(/TCI/)).toBeDisabled();
    expect(radio(/SEN2SR/)).toBeEnabled();
    expect(screen.getAllByTestId("variant-reason")).toHaveLength(2);
    expect(screen.getAllByTestId("variant-reason")[0]).toHaveTextContent("раннер сейчас не считает этим способом");
    await userEvent.click(screen.getByText("TCI → Delineate Anything"));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("a variant whose run would wait for the GPU says so and can still be chosen", async () => {
    const api = new MockFieldsApi();
    api.setRunner(["fieldsr", "sen2sr-da", "tci-da"], ["sen2sr-da"]);
    const onChange = vi.fn();
    render(<VariantPicker catalog={await api.variants()} failed={false} value="tci-da" onChange={onChange} />);
    expect(screen.getAllByTestId("variant-gpu-busy")).toHaveLength(1);
    expect(screen.getAllByTestId("variant-card")[1]).toHaveTextContent("GPU занята, расчёт начнётся позже");
    expect(radio(/SEN2SR/)).toBeEnabled();
    await userEvent.click(screen.getByText("SEN2SR → Delineate Anything"));
    expect(onChange).toHaveBeenCalledWith("sen2sr-da");
  });

  it("runner offline: every card greyed without a reason each, the choice kept (ModelLine says the job waits)", async () => {
    const catalog = await catalogOf(null);
    render(<VariantPicker catalog={catalog} failed={false} value="sen2sr-da" onChange={() => {}} />);
    for (const r of screen.getAllByRole("radio")) expect(r).toBeDisabled();
    expect(radio(/SEN2SR/)).toBeChecked();
    expect(screen.queryByTestId("variant-reason")).toBeNull();
  });

  it("loading shows placeholders; a failed catalog nothing (ModelLine says the default is used)", () => {
    const { container, rerender } = render(<VariantPicker catalog={undefined} failed={false} value={null} onChange={() => {}} />);
    expect(screen.queryAllByRole("radio")).toHaveLength(0);
    expect(container).not.toBeEmptyDOMElement();
    rerender(<VariantPicker catalog={undefined} failed value={null} onChange={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("PointForm: the variant and the submit button", () => {
  async function renderForm(served: VariantId[] | null, variantId: VariantId) {
    const catalog = await catalogOf(served);
    render(
      <TooltipProvider>
        <PointForm
          point={{ lon: -93.6, lat: 42 }}
          onPoint={() => {}}
          dates={{ mode: "one", start: "2025-07-15", end: "2025-07-15" }}
          onDates={() => {}}
          season={null}
          hemisphere="north"
          onSeason={() => {}}
          intervalsEnabled
          binWeeks={2}
          binAuto
          onBinWeeks={() => {}}
          catalog={catalog}
          catalogFailed={false}
          variantId={variantId}
          onVariant={() => {}}
          busy={false}
          onSubmit={() => {}}
          error=""
        />
      </TooltipProvider>,
    );
    return screen.getByTestId("submit");
  }

  it("a variant the online runner does not serve (a job from the history) cannot be sent", async () => {
    expect(await renderForm(["sen2sr-da"], "tci-da")).toBeDisabled();
  });

  it("a served variant can", async () => {
    expect(await renderForm(["sen2sr-da"], "sen2sr-da")).toBeEnabled();
  });

  it("with the runner offline the job is still sent: it waits in the queue", async () => {
    expect(await renderForm(null, "tci-da")).toBeEnabled();
  });
});
