import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Job, JobStatus } from "@/services/api";
import { ActiveJobs } from "./ActiveJobs";

const job = (id: number, status: JobStatus, cell: string | null = null) =>
  ({ id, status, cell, lon: -93.6, lat: 42, date: "2025-07-15", start_date: "2025-07-15", end_date: "2025-07-15" }) as Job;

describe("ActiveJobs", () => {
  it("nothing while no job is in progress", () => {
    const { container } = render(<ActiveJobs jobs={[job(1, "done")]} followedId={null} onSelect={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("one line: how many are in progress, how many still queued; unfolded, a row opens its job", async () => {
    const onSelect = vi.fn();
    render(<ActiveJobs jobs={[job(1, "done"), job(2, "running", "15TUH_9_9"), job(3, "queued"), job(4, "waiting_gpu")]} followedId={2} onSelect={onSelect} />);
    expect(screen.getByTestId("active-jobs-total")).toHaveTextContent("Расчётов в работе: 3");
    expect(screen.getByTestId("active-jobs-split")).toHaveTextContent("считается 2 · в очереди 1");
    const toggle = screen.getByTestId("active-jobs-toggle");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryAllByTestId("active-job")).toHaveLength(0);
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const rows = screen.getAllByTestId("active-job");
    expect(rows).toHaveLength(3);
    expect(rows[2]).toHaveTextContent("15TUH_9_9"); // the newest first
    expect(rows[2]).toHaveAttribute("data-open", "true");
    await userEvent.click(rows[0]);
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 4 }));
  });

  it("a queued job says its place in the queue of everyone", async () => {
    const jobs = [{ ...job(3, "queued"), queue_ahead: 0 }, { ...job(4, "queued"), queue_ahead: 2 }, { ...job(5, "queued"), queue_ahead: 5 }, job(6, "running")];
    render(<ActiveJobs jobs={jobs} followedId={null} onSelect={() => {}} />);
    await userEvent.click(screen.getByTestId("active-jobs-toggle"));
    expect(screen.getAllByTestId("queue-ahead").map((e) => e.textContent)).toEqual([" · перед ней 5 задач", " · перед ней 2 задачи", " · следующая в очереди"]);
  });
});
