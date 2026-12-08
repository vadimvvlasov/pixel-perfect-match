import { describe, expect, it } from "vitest";
import type { Job, JobStatus } from "@/services/api";
import { activeCount, finishedSince, seenOf } from "./job-watch";

const job = (id: number, status: JobStatus) => ({ id, status }) as Job;

describe("job-watch", () => {
  it("announces a job only when it goes from in progress to finished", () => {
    const seen = seenOf([job(1, "running"), job(2, "queued"), job(3, "done"), job(4, "running")]);
    const now = [job(1, "done"), job(2, "running"), job(3, "done"), job(4, "failed"), job(5, "done")];
    expect(finishedSince(seen, now).map((j) => j.id)).toEqual([1, 4]); // 5: never seen in progress
  });

  it("counts the jobs in progress", () => {
    expect(activeCount(undefined)).toBe(0);
    expect(activeCount([job(1, "queued"), job(2, "waiting_gpu"), job(3, "cancelled"), job(4, "no_scene")])).toBe(2);
  });
});
