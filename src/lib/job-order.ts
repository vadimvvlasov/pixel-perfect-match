import { FINISHED, type Job } from "@/services/api";

/** «Мои расчёты»: jobs in progress first, then the newest; at most 20. */
export function orderJobs(jobs: readonly Job[]): Job[] {
  return [...jobs]
    .sort((a, b) => Number(FINISHED.includes(a.status)) - Number(FINISHED.includes(b.status)) || b.id - a.id)
    .slice(0, 20);
}
