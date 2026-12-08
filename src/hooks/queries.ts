import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FINISHED, type FieldsApi, type Job, type JobRequest, type LeadRequest, useApi } from "../services/api";

// Server state of the UI, in TanStack Query's cache. Keys: ["me"], ["jobs"], ["job", id], ["result", id],
// ["fields", id], ["run", id], ["variants"], ["version"], ["cell-results", cell], ["catalog"], ["regions"], ["places", query]. Results, fields and run logs never change, so they are fetched once per session.

export const POLL_MS = 3000;
/** A failed poll is retried after 6, 12, 24, 30, 30... s: never dropped. */
export const pollRetryDelay = (attempt: number) => Math.min(POLL_MS * 2 ** (attempt + 1), 30_000);

export const useMe = () => {
  const api = useApi();
  return useQuery({ queryKey: ["me"], queryFn: () => api.me(), retry: false, staleTime: Infinity });
};

/** What is deployed (the account menu, read when it opens); a deploy is rare, so it is re-read after 5 minutes at most. */
export const useVersion = () => {
  const api = useApi();
  return useQuery({ queryKey: ["version"], queryFn: () => api.version(), retry: false, staleTime: 5 * 60_000 });
};

/** The variant catalog; what the runner serves changes with its heartbeat (every 5 min), so it is re-read every minute. */
export const useVariants = () => {
  const api = useApi();
  return useQuery({ queryKey: ["variants"], queryFn: () => api.variants(), retry: 1, refetchInterval: 60_000 });
};

/** How often «Мои расчёты» is re-read while a job is in progress (the followed one is polled every 3 s by `useJob`). */
export const JOBS_POLL_MS = 10_000;

/**
 * The signed-in person's last 20 jobs («Мои расчёты»); re-read while one is in progress, also in a background tab,
 * so a job that was not followed is announced when it finishes.
 */
export const useJobs = (enabled = true) => {
  const api = useApi();
  return useQuery({
    queryKey: ["jobs"],
    queryFn: () => api.listJobs(),
    enabled,
    retry: false,
    refetchInterval: (q) => (q.state.data?.some((j) => !FINISHED.includes(j.status)) ? JOBS_POLL_MS : false),
    refetchIntervalInBackground: true,
  });
};

/** Every computed cell («Посчитано»); re-read when a job brings a result. */
export const useCatalog = () => {
  const api = useApi();
  return useQuery({ queryKey: ["catalog"], queryFn: () => api.catalog(), retry: 1 });
};

/** regions.json: static, read once per session. */
export const useRegions = () => {
  const api = useApi();
  return useQuery({ queryKey: ["regions"], queryFn: () => api.regions(), retry: 1, staleTime: Infinity });
};

/** Towns found by name are searched from this many letters on. */
export const PLACES_MIN_LENGTH = 3;

/** Towns and villages by name (Photon); the same query is not asked twice in a session, a failure is not retried. */
export const usePlaces = (query: string) => {
  const api = useApi();
  const q = query.trim();
  return useQuery({
    queryKey: ["places", q],
    queryFn: ({ signal }) => api.places(q, signal),
    enabled: q.length >= PLACES_MIN_LENGTH,
    retry: false,
    staleTime: Infinity,
  });
};

/**
 * A job's new state into «Мои расчёты». Only when it changed: every write restarts the list's own poll timer, and the
 * followed job is polled more often than the list.
 */
function replaceInList(qc: QueryClient, job: Job) {
  const old = qc.getQueryData<Job[]>(["jobs"])?.find((j) => j.id === job.id);
  if (!old || JSON.stringify(old) === JSON.stringify(job)) return;
  qc.setQueryData<Job[]>(["jobs"], (list) => list?.map((j) => (j.id === job.id ? job : j)));
}

/**
 * Follow a job until it is finished: polled every 3 s, starting from `seed` (the job as last seen, so the first
 * poll comes after 3 s, not at once). Every new state also updates the history entry.
 */
export function useJob(seed: Job | null) {
  const api = useApi();
  const qc = useQueryClient();
  return useQuery({
    queryKey: ["job", seed?.id],
    enabled: seed !== null,
    queryFn: async () => {
      const job = await api.getJob(seed!.id);
      replaceInList(qc, job);
      return job;
    },
    initialData: seed ?? undefined,
    staleTime: POLL_MS,
    refetchInterval: (q) => (q.state.data && FINISHED.includes(q.state.data.status) ? false : POLL_MS),
    refetchIntervalInBackground: true,
    retry: true,
    retryDelay: pollRetryDelay,
  });
}

/** A request for access from the demo; anyone may send one. */
export function useCreateLead() {
  const api = useApi();
  return useMutation({ mutationFn: (lead: LeadRequest) => api.createLead(lead) });
}

export function useCreateJob() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (r: JobRequest) => api.createJob(r),
    onSuccess: (job) => {
      qc.setQueryData<Job[]>(["jobs"], (list) => [job, ...(list ?? [])]);
      qc.invalidateQueries({ queryKey: ["me"] }); // jobs_today
    },
  });
}

/** Cancel a job: the job's entry and the history show it cancelled at once. */
export function useCancelJob() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.cancelJob(id),
    onSuccess: (job) => {
      qc.setQueryData(["job", job.id], job);
      replaceInList(qc, job);
    },
    // a ConflictError: it finished meanwhile; the next poll brings how
    onError: (_e, id) => qc.invalidateQueries({ queryKey: ["job", id] }),
  });
}

/** A result's metadata and fields, cached for the session. */
export const fetchResult = (qc: QueryClient, api: FieldsApi, id: number) =>
  Promise.all([
    qc.fetchQuery({ queryKey: ["result", id], queryFn: () => api.getResult(id), staleTime: Infinity }),
    qc.fetchQuery({ queryKey: ["fields", id], queryFn: () => api.getFields(id), staleTime: Infinity }),
  ]);

/** A result's fields: already in the cache once `fetchResult` has shown the result on the map. */
export const useFields = (resultId: number) => {
  const api = useApi();
  return useQuery({ queryKey: ["fields", resultId], queryFn: () => api.getFields(resultId), staleTime: Infinity });
};

/** Every result of a cell, to compare with; re-read when the comparison is opened again (new results may have come). */
export const useCellResults = (cell: string, enabled: boolean) => {
  const api = useApi();
  return useQuery({ queryKey: ["cell-results", cell], queryFn: () => api.cellResults(cell), enabled, retry: 1 });
};

/** A result's run log (null: it has none), fetched when `enabled` and kept for the session: it never changes. */
export const useRunLog = (resultId: number, enabled: boolean) => {
  const api = useApi();
  return useQuery({ queryKey: ["run", resultId], queryFn: () => api.getRunLog(resultId), enabled, staleTime: Infinity, retry: 1 });
};
