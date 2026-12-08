import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { type Dates, type Hemisphere, lastSeason, season } from "@/lib/dates";
import { PointForm } from "./PointForm";

const SEASON: Dates = { mode: "interval", start: "2021-03-01", end: "2021-09-30" };

function renderForm(dates: Dates, intervalsEnabled: boolean, binWeeks = 2, binAuto = true, season: number | null = null, hemisphere: Hemisphere = "north") {
  const onBinWeeks = vi.fn();
  const onSeason = vi.fn();
  render(
    <TooltipProvider>
      <PointForm point={null} onPoint={() => {}} dates={dates} onDates={() => {}} season={season} hemisphere={hemisphere} onSeason={onSeason} intervalsEnabled={intervalsEnabled} binWeeks={binWeeks} binAuto={binAuto} onBinWeeks={onBinWeeks} catalog={undefined} catalogFailed={false} variantId={null} onVariant={() => {}} busy={false} onSubmit={() => {}} error="" />
    </TooltipProvider>,
  );
  return Object.assign(onBinWeeks, { onSeason });
}

describe("PointForm: weeks per bin", () => {
  it("an interval has the field with its hint; a choice is reported as a number", async () => {
    const onBinWeeks = renderForm(SEASON, true);
    const bin = screen.getByLabelText("Недель в бине");
    expect(bin).toHaveValue("2");
    expect(screen.getByText(/Из каждого бина берётся самый безоблачный снимок/)).toHaveTextContent("Сейчас — по длине интервала.");
    await userEvent.selectOptions(bin, "0 — все даты");
    expect(onBinWeeks).toHaveBeenCalledWith(0);
  });

  it("a value chosen elsewhere (a job of the API) is still shown; the default note only when it is the default", () => {
    renderForm(SEASON, true, 8, false);
    expect(screen.getByLabelText("Недель в бине")).toHaveValue("8");
    expect(screen.getByText(/Из каждого бина/)).not.toHaveTextContent("по длине интервала");
  });

  it("no field for one date", () => {
    renderForm({ mode: "one", start: "2025-07-15", end: "2025-07-15" }, true);
    expect(screen.queryByLabelText("Недель в бине")).toBeNull();
  });

  it("no field while intervals are off, even for an interval job from the history", () => {
    renderForm(SEASON, false);
    expect(screen.queryByLabelText("Недель в бине")).toBeNull();
  });
});

describe("PointForm: «Подробнее»", () => {
  it("folded by default with the bin and the variant cards in it; opening it is remembered in this browser", async () => {
    localStorage.clear();
    renderForm(SEASON, true);
    const more = screen.getByTestId("more-options");
    expect(more).not.toHaveAttribute("open");
    expect(more).toContainElement(screen.getByLabelText("Недель в бине"));
    expect(screen.getByTestId("model-line")).not.toBeNull();
    await userEvent.click(screen.getByText("Подробнее"));
    expect(more).toHaveAttribute("open");
    expect(localStorage.getItem("fieldsr.more-open")).toBe("1");
  });
});

describe("PointForm: «Когда» is a season", () => {
  it("the season of the point's hemisphere, the chosen one in the select; custom dates are in «Подробнее»", async () => {
    const { onSeason } = renderForm({ mode: "interval", ...season(2021, "north") }, true, 2, true, 2021);
    const select = screen.getByRole("combobox", { name: "Сезон" });
    expect(select).toHaveValue("2021");
    expect(screen.getAllByRole("option", { name: /^\d{4}$/ }).at(-1)).toHaveTextContent("2017");
    expect(screen.getByTestId("season-dates")).toHaveTextContent("1 мар. 2021 г. – 30 сент. 2021 г.");
    expect(screen.getByText(/Северное полушарие: 1 марта – 30 сентября/)).toBeInTheDocument();
    expect(screen.getByTestId("more-options")).toContainElement(screen.getByRole("radio", { name: "Одна дата" }));
    await userEvent.selectOptions(select, "2019");
    expect(onSeason).toHaveBeenCalledWith(2019);
  });

  it("in the south the season crosses the new year", () => {
    renderForm({ mode: "interval", ...season(2023, "south") }, true, 2, true, 2023, "south");
    expect(screen.getByRole("combobox", { name: "Сезон" })).toHaveDisplayValue("2023/24");
    expect(screen.getByTestId("season-dates")).toHaveTextContent("1 сент. 2023 г. – 31 мар. 2024 г.");
    expect(screen.getByText(/Южное полушарие/)).toBeInTheDocument();
  });

  it("custom dates are named, and the season can be had back (the last ended one)", async () => {
    const { onSeason } = renderForm({ mode: "one", start: "2025-07-15", end: "2025-07-15" }, true);
    expect(screen.queryByRole("combobox", { name: "Сезон" })).toBeNull();
    expect(screen.getByTestId("custom-dates")).toHaveTextContent("Свои даты: 15 июл. 2025 г. ± 15 дней");
    await userEvent.click(screen.getByRole("button", { name: "Вернуть сезон" }));
    expect(onSeason).toHaveBeenCalledWith(lastSeason("north"));
  });

  it("with intervals off «Когда» is one date, as before the season", () => {
    renderForm({ mode: "one", start: "2025-07-15", end: "2025-07-15" }, false);
    expect(screen.queryByRole("combobox", { name: "Сезон" })).toBeNull();
    expect(screen.getByRole("radio", { name: "Одна дата" })).toBeVisible();
    expect(screen.queryByText("Свои даты")).toBeNull();
  });
});
