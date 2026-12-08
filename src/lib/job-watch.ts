import { FINISHED, type Job, type JobStatus } from "@/services/api";

/** The status of every job seen in «Мои расчёты», by id. */
export type Seen = ReadonlyMap<number, JobStatus>;

export const seenOf = (jobs: readonly Job[]): Seen => new Map(jobs.map((j) => [j.id, j.status]));

/**
 * Jobs that were in progress when last seen and are finished now: each is announced once (a toast, a notification).
 * A job not seen before is not announced: it finished before the page knew of it.
 */
export const finishedSince = (seen: Seen, jobs: readonly Job[]): Job[] =>
  jobs.filter((j) => {
    const before = seen.get(j.id);
    return before !== undefined && !FINISHED.includes(before) && FINISHED.includes(j.status);
  });

/** How many jobs are in progress: the badge of «Мои расчёты». */
export const activeCount = (jobs: readonly Job[] | undefined) => jobs?.filter((j) => !FINISHED.includes(j.status)).length ?? 0;
