import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { type Dates, today } from "../lib/dates";
import { DatesInput } from "./DatesInput";

function Harness({ enabled, initial }: { enabled: boolean; initial: Dates }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <DatesInput value={value} onChange={setValue} intervalsEnabled={enabled} />
      <output>{JSON.stringify(value)}</output>
    </>
  );
}
const shown = () => JSON.parse(document.querySelector("output")!.textContent!);

describe("DatesInput", () => {
  it("until the runner understands intervals the mode is visible but disabled, with a reason", () => {
    render(<Harness enabled={false} initial={{ mode: "one", start: "2025-07-15", end: "2025-07-15" }} />);
    expect(screen.getByRole("radio", { name: "Интервал" })).toBeDisabled();
    expect(screen.getByText(/Интервал появится/)).toBeInTheDocument();
    expect(document.querySelectorAll('input[type="date"]')).toHaveLength(1);
  });

  it("switching to an interval starts from the season of the chosen date's year; back keeps the start", async () => {
    render(<Harness enabled initial={{ mode: "one", start: "2023-07-15", end: "2023-07-15" }} />);
    await userEvent.click(screen.getByRole("radio", { name: "Интервал" }));
    expect(shown()).toEqual({ mode: "interval", start: "2023-03-01", end: "2023-09-30" });
    expect(screen.getByRole("radio", { name: "Интервал" })).toHaveAttribute("aria-checked", "true");
    await userEvent.click(screen.getByRole("button", { name: "Весь год" }));
    expect(shown()).toEqual({ mode: "interval", start: "2023-01-01", end: "2023-12-31" });
    await userEvent.click(screen.getByRole("radio", { name: "Одна дата" }));
    expect(shown()).toEqual({ mode: "one", start: "2023-01-01", end: "2023-01-01" });
  });

  it("the presets' year: 2017 to this year; the whole year stays whole, anything else becomes that season", async () => {
    render(<Harness enabled initial={{ mode: "interval", start: "2023-03-01", end: "2023-09-30" }} />);
    const year = screen.getByRole("combobox", { name: "Год пресетов" });
    expect(year).toHaveValue("2023");
    const options = screen.getAllByRole("option").map((o) => o.textContent);
    expect(options[0]).toBe(today().slice(0, 4));
    expect(options.at(-1)).toBe("2017");
    await userEvent.selectOptions(year, "2021");
    expect(shown()).toEqual({ mode: "interval", start: "2021-03-01", end: "2021-09-30" });
    await userEvent.click(screen.getByRole("button", { name: "Весь год" }));
    await userEvent.selectOptions(year, "2019");
    expect(shown()).toEqual({ mode: "interval", start: "2019-01-01", end: "2019-12-31" });
    fireEvent.change(screen.getByLabelText("Конец интервала"), { target: { value: "2019-06-30" } });
    await userEvent.selectOptions(year, "2018");
    expect(shown()).toEqual({ mode: "interval", start: "2018-03-01", end: "2018-09-30" });
  });

  it("explains an interval longer than a year", () => {
    render(<Harness enabled initial={{ mode: "interval", start: "2020-01-01", end: "2020-06-01" }} />);
    fireEvent.change(screen.getByLabelText("Конец интервала"), { target: { value: "2021-06-01" } });
    expect(screen.getByRole("alert")).toHaveTextContent("Интервал — не больше года");
  });
});
