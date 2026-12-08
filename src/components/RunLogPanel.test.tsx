import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ApiProvider, type FieldsApi, type RunLog } from "@/services/api";
import { RunLogPanel } from "./RunLogPanel";

const LOG: RunLog = {
  cell: "15TUF_6_9",
  variant: "sen2sr-da",
  version: "abc123",
  start: "2025-06-01",
  end: "2025-06-30",
  status: "done",
  candidates: 5,
  n_images: 2,
  dates: [
    { date: "2025-06-03", valid: 1, cloud: 0.012 },
    { date: "2025-06-12", valid: 0.98, cloud: 0.04 },
  ],
  selection: {
    "2025-06-02": "selected (bin 0)",
    "2025-06-03": "bin 0: clearer date 2025-06-02 (rank 2)",
    "2025-06-08": "selected (bin 1)",
    "2025-06-12": "bin 1: clearer date 2025-06-08 (rank 2)",
    "2025-06-20": "cloud 0.412 >= 0.05",
    "2025-06-25": "SCL read failed: RasterioIOError: boom",
  },
  failed_reads: [
    { date: "2025-06-25", what: "SCL", error: "RasterioIOError: boom" },
    { date: "2025-06-02", what: "B08", error: "RasterioIOError: Read failed" },
    { date: "2025-06-08", what: "B04", error: "RasterioIOError: Read failed" },
  ],
  replaced: [
    { chosen: "2025-06-02", used: "2025-06-03" },
    { chosen: "2025-06-08", used: "2025-06-12" },
  ],
  times_s: { search: 2.5, model: 120, postprocess: 30 },
  bin_days: 14,
};

/** The text as a person reads it (Intl puts no-break spaces before "%"). */
const text = (el: Element) => (el.textContent ?? "").replace(/\s+/g, " ");

function renderPanel(getRunLog: FieldsApi["getRunLog"]) {
  const api = { getRunLog: vi.fn(getRunLog) } as unknown as FieldsApi;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ApiProvider api={api}>
        <RunLogPanel resultId={7} />
      </ApiProvider>
    </QueryClientProvider>,
  );
  return api.getRunLog as ReturnType<typeof vi.fn>;
}

describe("RunLogPanel", () => {
  it("is loaded only when opened, then shows the dates, the bin, replacements, failed reads and stage times", async () => {
    const get = renderPanel(async () => LOG);
    expect(get).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Журнал запуска" }));
    expect(get).toHaveBeenCalledWith(7);
    expect(await screen.findByTestId("run-log-candidates")).toHaveTextContent("5");
    expect(screen.getByTestId("run-log-bin")).toHaveTextContent("2 нед.");
    expect(screen.getByText("Время расчёта").nextSibling).toHaveTextContent("2 мин 33 с");
    const rows = within(screen.getByTestId("run-log-dates")).getAllByRole("row").slice(1);
    expect(rows.map(text)).toEqual(["3 июн. 2025 г. вместо 2 июн. 2025 г.1,2 %100 %", "12 июн. 2025 г. вместо 8 июн. 2025 г.4 %98 %"]);
    const failed = within(screen.getByTestId("run-log-failed")).getAllByRole("listitem").map(text);
    expect(failed).toEqual([
      "25 июн. 2025 г. SCL — дата не рассматривалась",
      "2 июн. 2025 г. B08 — заменена на 3 июн. 2025 г.",
      "8 июн. 2025 г. B04 — заменена на 12 июн. 2025 г.",
    ]);
    const dropped = within(screen.getByTestId("run-log-dropped")).getAllByRole("listitem").map(text);
    expect(dropped).toEqual([
      "3 июн. 2025 г. — в том же бине чище 2 июн. 2025 г.",
      "12 июн. 2025 г. — в том же бине чище 8 июн. 2025 г.",
      "20 июн. 2025 г. — облачность 41,2 %",
      "25 июн. 2025 г. — не прочиталась маска облаков",
    ]);
    const stages = within(screen.getByTestId("run-log-stages")).getAllByRole("listitem").map(text);
    expect(stages).toEqual(["поиск снимков — 2,5 с", "модель — 2 мин", "векторизация — 30 с"]);
  });

  it("a dropped bin and an older log without bin, replacements or times", async () => {
    renderPanel(async () => ({ ...LOG, replaced: [{ chosen: "2025-06-02", used: null }], failed_reads: [{ date: "2025-06-02" }], bin_days: undefined, times_s: undefined, selection: undefined }));
    await userEvent.click(screen.getByRole("button", { name: "Журнал запуска" }));
    expect(await screen.findByTestId("run-log-failed")).toHaveTextContent("2 июн. 2025 г. — бин пропущен");
    expect(screen.queryByTestId("run-log-bin")).toBeNull();
    expect(screen.queryByTestId("run-log-stages")).toBeNull();
    expect(screen.queryByTestId("run-log-dropped")).toBeNull();
  });

  it("a result without a run log (v1) says so", async () => {
    renderPanel(async () => null);
    await userEvent.click(screen.getByRole("button", { name: "Журнал запуска" }));
    expect(await screen.findByTestId("run-log-unavailable")).toHaveTextContent("Журнал недоступен");
  });
});
