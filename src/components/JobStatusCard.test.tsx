import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Job } from "@/services/api";
import { JobStatusCard } from "./JobStatusCard";

const JOB: Job = {
  id: 7,
  lon: -93.58,
  lat: 42.03,
  date: "2025-07-15",
  start_date: "2025-06-30",
  end_date: "2025-07-30",
  variant: "sen2sr-da",
  bin_weeks: null,
  status: "running",
  message: null,
  cell: "15TWJ_0_8",
  scene_date: null,
  result_id: null,
  created_at: "2025-07-15T10:00:00Z",
};

describe("JobStatusCard", () => {
  it("a job in progress is cancelled after a second click; «Нет» keeps it", async () => {
    const onCancel = vi.fn();
    render(<JobStatusCard job={JOB} disconnected={false} onCancel={onCancel} />);
    await userEvent.click(screen.getByRole("button", { name: "Отменить расчёт" }));
    expect(screen.getByTestId("job-cancel")).toHaveTextContent("Остановить расчёт?");
    await userEvent.click(screen.getByRole("button", { name: "Нет" }));
    expect(onCancel).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Отменить расчёт" }));
    await userEvent.click(screen.getByRole("button", { name: "Да, отменить" }));
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it("a finished or cancelled job has no cancel button; a cancelled one says so", () => {
    const { rerender } = render(<JobStatusCard job={{ ...JOB, status: "done" }} disconnected={false} onCancel={() => {}} />);
    expect(screen.queryByTestId("job-cancel")).toBeNull();
    rerender(<JobStatusCard job={{ ...JOB, status: "cancelled", message: "cancelled by the user" }} disconnected={false} onCancel={() => {}} />);
    expect(screen.queryByTestId("job-cancel")).toBeNull();
    expect(screen.getByTestId("job-status")).toHaveTextContent("Отменена");
    expect(screen.getByTestId("job-message")).toHaveTextContent("Расчёт отменён");
  });
});

describe("JobStages", () => {
  const stages = () => [...screen.getByTestId("job-stages").querySelectorAll("li")].map((li) => `${li.dataset.stage}:${li.dataset.state}`);

  it("shows the finished stages with their seconds, the current one with the time since it began, the rest to come", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2025-07-15T10:01:12Z"));
    try {
      render(<JobStatusCard job={{ ...JOB, stage: "predict", stage_started_at: "2025-07-15T10:00:00Z", stage_times: { fetch: 42.4 } }} disconnected={false} />);
      expect(stages()).toEqual(["fetch:done", "predict:current", "finish:pending", "upload:pending"]);
      expect(screen.getByTestId("job-stages")).toHaveTextContent("Снимки42 сМодель1 мин 12 сПоляСохранение");
    } finally {
      vi.useRealTimers();
    }
  });

  it("a finished job keeps the times; a stage it does not know is shown by its name", () => {
    render(<JobStatusCard job={{ ...JOB, status: "done", stage: null, stage_times: { fetch: 1, predict: 2, finish: 3, upload: 0.5, vectors: 4 } }} disconnected={false} />);
    expect(stages()).toEqual(["fetch:done", "predict:done", "finish:done", "upload:done", "vectors:done"]);
    expect(screen.getByTestId("job-stages")).toHaveTextContent("vectors4 с");
  });

  it("nothing without stages: a runner from before them, a job not started or answered from a stored result", () => {
    const { rerender } = render(<JobStatusCard job={JOB} disconnected={false} />); // an older Worker: no fields at all
    expect(screen.queryByTestId("job-stages")).toBeNull();
    rerender(<JobStatusCard job={{ ...JOB, status: "done", stage: null, stage_started_at: null, stage_times: null }} disconnected={false} />);
    expect(screen.queryByTestId("job-stages")).toBeNull();
  });

  it("a cancelled job shows no stage as current", () => {
    render(<JobStatusCard job={{ ...JOB, status: "cancelled", stage: "predict", stage_started_at: "2025-07-15T10:00:00Z", stage_times: { fetch: 3 } }} disconnected={false} />);
    expect(stages()).toEqual(["fetch:done", "predict:pending", "finish:pending", "upload:pending"]);
  });
});
