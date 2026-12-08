import { describe, expect, it } from "vitest";
import type { Job } from "@/services/api";
import { orderJobs } from "./job-order";

const job = (id: number, status: Job["status"]) => ({ id, status }) as Job;

describe("orderJobs", () => {
  it("puts jobs in progress first, then the newest, at most 20", () => {
    const jobs = [job(1, "done"), job(2, "running"), job(3, "failed"), job(4, "queued")];
    expect(orderJobs(jobs).map((j) => j.id)).toEqual([4, 2, 3, 1]);
    expect(orderJobs(Array.from({ length: 25 }, (_, i) => job(i, "done")))).toHaveLength(20);
  });
});
