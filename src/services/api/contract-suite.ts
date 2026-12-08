import { describe, expect, it } from "vitest";
import { AuthRequiredError, ConflictError, NotFoundError, RateLimitError, ValidationError } from "./errors";
import type { FieldsApi } from "./FieldsApi";
import { type Figures, ROLES, STAGES, VARIANTS, type VariantId } from "./types";

/** A backend behind a FieldsApi, plus a way to make its runner finish a job. */
export interface Harness {
  api: FieldsApi;
  /**
   * The backend completes the job with fields, as the pipeline runner does: a result for the job's cell, variant and
   * interval, with a run log (the mock's clock moves on; the Worker gets a runner's answers).
   */
  finish(jobId: number): Promise<void>;
  /**
   * The runner's heartbeat: it serves these variants (`gpuBusy`: of them, these would wait for the GPU); null: it
   * stopped. `figures`: fieldsr's measurements it sends, the variants' versions being theirs; `cpuFigures`: those of
   * the variants' CPU configs.
   */
  heartbeat(
    variants: VariantId[] | null,
    gpuBusy?: VariantId[],
    figures?: Partial<Record<VariantId, Figures>>,
    cpuFigures?: Partial<Record<VariantId, Figures>>,
  ): Promise<void>;
  /** Time passes for the queue: jobs get older by `ms` (the mock's clock moves on; the Worker's rows are aged). */
  wait(ms: number): Promise<void>;
}

/** The backend's settings a test needs other than the defaults. */
export interface HarnessOptions {
  /** MAX_QUEUED_JOBS: the jobs of everyone that may wait for the runner. */
  maxQueued?: number;
  /** The signed-in person's role (the Worker in dev mode: the `dev_role` cookie); else member. */
  role?: "owner" | "member" | "tester";
}

const HOUR = 3_600_000;

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
const POINT = { lon: -93.58, lat: 42.03 };
const DAY = { date: "2025-07-15" };
const WINDOW = { start_date: "2025-06-30", end_date: "2025-07-30" }; // DAY ± 15 days
const SEASON = { start: "2021-03-01", end: "2021-09-30" };

/**
 * What the UI relies on, for every FieldsApi: the mock must behave like the Worker behind HttpFieldsApi.
 * Run by mock/MockFieldsApi.test.ts and http/HttpFieldsApi.worker.test.ts.
 */
export function contractSuite(name: string, make: (o?: HarnessOptions) => Promise<Harness>) {
  describe(`${name}: the FieldsApi contract`, () => {
    it("the catalogue is empty before anything is computed", async () => {
      const { api } = await make();
      expect(await api.catalog()).toEqual([]);
    });

    it("says what is deployed: commit, Worker version and upload time, each a string or null", async () => {
      const v = await (await make()).api.version();
      expect(Object.keys(v).sort()).toEqual(["commit", "deployed_at", "worker_version"]);
      for (const x of Object.values(v)) expect(x === null || typeof x === "string").toBe(true);
    });

    it("says who is signed in, their role and limits; jobs_today counts the jobs of the last 24 hours", async () => {
      const { api } = await make();
      const me = await api.me();
      expect(me.email).toMatch(/@/);
      expect(ROLES).toContain(me.role);
      expect(me).toMatchObject({ role: "member", expires_at: null, max_active_jobs: 3, max_jobs_per_day: 20, jobs_today: 0 });
      await api.createJob({ ...POINT, ...DAY });
      expect((await api.me()).jobs_today).toBe(1);
    });

    it("a new job is in no stage yet and has no stage times", async () => {
      const { api } = await make();
      const job = await api.createJob({ ...POINT, ...DAY });
      expect(await api.getJob(job.id)).toMatchObject({ stage: null, stage_started_at: null, stage_times: null });
    });

    it("queues a job and lists it first", async () => {
      const { api } = await make();
      const job = await api.createJob({ ...POINT, ...DAY });
      expect(job).toMatchObject({ ...POINT, date: "2025-07-15", ...WINDOW, status: "queued", result_id: null });
      expect(VARIANTS).toContain(job.variant); // the backend's default
      expect(await api.getJob(job.id)).toMatchObject({ id: job.id, status: "queued" });
      expect((await api.listJobs())[0].id).toBe(job.id);
    });

    it("at most MAX_QUEUED_JOBS jobs wait for the runner: the next is a RateLimitError until one is taken", async () => {
      const h = await make({ maxQueued: 2 });
      const first = await h.api.createJob({ ...POINT, ...DAY });
      await h.api.createJob({ ...POINT, ...DAY });
      const err = await h.api.createJob({ ...POINT, ...DAY }).catch((e) => e);
      expect(err).toBeInstanceOf(RateLimitError);
      expect(err.message).toBe("the queue is full: at most 2 jobs wait for the runner");
      await h.finish(first.id);
      expect(await h.api.createJob({ ...POINT, ...DAY })).toMatchObject({ status: "queued" });
    });

    it("a queued job says how many jobs not finished are before it; a taken or finished one: null", async () => {
      const h = await make();
      await h.heartbeat(null); // the runner is off: the jobs wait
      const a = await h.api.createJob({ ...POINT, ...DAY });
      const b = await h.api.createJob({ ...POINT, ...DAY });
      expect([a.queue_ahead, b.queue_ahead]).toEqual([0, 1]);
      expect((await h.api.listJobs()).map((j) => j.queue_ahead)).toEqual([1, 0]);
      await h.api.cancelJob(a.id);
      expect(await h.api.getJob(b.id)).toMatchObject({ queue_ahead: 0 });
      expect(await h.api.getJob(a.id)).toMatchObject({ queue_ahead: null });

      const done = await make();
      const job = await done.api.createJob({ ...POINT, ...DAY });
      await done.finish(job.id);
      expect(await done.api.getJob(job.id)).toMatchObject({ status: "done", queue_ahead: null });
    });

    it("a job the runner does not take within 24 hours fails with that message and frees its place", async () => {
      const h = await make();
      await h.heartbeat(null); // the runner is off: the job waits
      const job = await h.api.createJob({ ...POINT, ...DAY });
      await h.wait(23 * HOUR);
      expect(await h.api.getJob(job.id)).toMatchObject({ status: "queued", message: null });
      await h.wait(2 * HOUR);
      expect(await h.api.getJob(job.id)).toMatchObject({ status: "failed", message: "not started within 24 hours" });
      expect((await h.api.listJobs())[0]).toMatchObject({ id: job.id, status: "failed" });
      for (let i = 0; i < 3; i++) await h.api.createJob({ ...POINT, ...DAY }); // the failed one is not in progress
    });

    it("a job not finished yet is cancelled at once and frees its place; a finished one is a ConflictError", async () => {
      const h = await make();
      const [first, second] = [await h.api.createJob({ ...POINT, ...DAY }), await h.api.createJob({ ...POINT, ...DAY })];
      await h.api.createJob({ ...POINT, ...DAY });
      await expect(h.api.createJob({ ...POINT, ...DAY })).rejects.toBeInstanceOf(RateLimitError); // three in progress
      expect(await h.api.cancelJob(first.id)).toMatchObject({ id: first.id, status: "cancelled", message: "cancelled by the user", result_id: null });
      expect(await h.api.getJob(first.id)).toMatchObject({ status: "cancelled" });
      expect((await h.api.listJobs()).find((j) => j.id === first.id)).toMatchObject({ status: "cancelled" });
      await h.api.createJob({ ...POINT, ...DAY }); // its place is free
      await expect(h.api.cancelJob(first.id)).rejects.toThrow("the job has already finished (cancelled)");
      await h.finish(second.id);
      const err = await h.api.cancelJob(second.id).catch((e) => e);
      expect(err).toBeInstanceOf(ConflictError);
      expect(err.message).toBe("the job has already finished (done)");
      expect(await h.api.getJob(first.id)).toMatchObject({ status: "cancelled", result_id: null }); // stays cancelled
      await expect(h.api.cancelJob(999)).rejects.toBeInstanceOf(NotFoundError);
    });

    it("rejects invalid input with a ValidationError", async () => {
      const { api } = await make();
      await expect(api.createJob({ lon: 200, lat: 0, ...DAY })).rejects.toBeInstanceOf(ValidationError);
      await expect(api.createJob({ ...POINT, start: "2016-12-31", end: "2016-12-31" })).rejects.toBeInstanceOf(ValidationError);
      await expect(api.createJob({ ...POINT, start: daysAgo(-2), end: daysAgo(-2) })).rejects.toBeInstanceOf(ValidationError);
      await expect(api.createJob({ ...POINT, start: "2021-09-30", end: "2021-03-01" })).rejects.toThrow("start must not be after end");
      await expect(api.createJob({ ...POINT, start: "2020-01-01", end: "2021-06-01" })).rejects.toThrow("the interval is at most 366 days");
      await expect(api.createJob({ ...POINT, date: "2016-12-31" })).rejects.toBeInstanceOf(ValidationError);
      await expect(api.createJob({ ...POINT, date: daysAgo(-2) })).rejects.toBeInstanceOf(ValidationError);
      for (const bin_weeks of [-1, 1.5, 53]) {
        await expect(api.createJob({ ...POINT, ...SEASON, bin_weeks })).rejects.toThrow("bin_weeks must be an integer from 0 to 52");
      }
      // @ts-expect-error: an unknown variant, as an older or a foreign client could send it
      await expect(api.createJob({ ...POINT, ...DAY, variant: "gpt" })).rejects.toThrow("variant must be one of fieldsr, sen2sr-da, tci-da");
    });

    it("one date is searched as date ± 15 days, never past today; a one-day interval stays as asked", async () => {
      const { api } = await make();
      const recent = daysAgo(3);
      expect(await api.createJob({ ...POINT, date: recent })).toMatchObject({ date: recent, start_date: daysAgo(18), end_date: daysAgo(0) });
      expect(await api.createJob({ ...POINT, start: "2025-07-15", end: "2025-07-15" })).toMatchObject({ date: "2025-07-15", start_date: "2025-07-15", end_date: "2025-07-15" });
    });

    it("the catalog lists every variant once, in a fixed order; the default is the variant of a job without one", async () => {
      const { api } = await make();
      const { variants } = await api.variants();
      expect(variants.map((v) => v.id)).toEqual([...VARIANTS]);
      const defaults = variants.filter((v) => v.default);
      expect(defaults).toHaveLength(1);
      expect((await api.createJob({ ...POINT, ...DAY })).variant).toBe(defaults[0].id);
      for (const v of variants) expect(v.title && v.description).toBeTruthy();
    });

    it("gpu_busy marks the available variants the runner says would wait for the GPU", async () => {
      const h = await make();
      await h.heartbeat(["sen2sr-da", "tci-da"], ["sen2sr-da", "fieldsr"]);
      const busy = (await h.api.variants()).variants.map((v) => [v.id, v.gpu_busy]);
      expect(busy).toEqual([["fieldsr", false], ["sen2sr-da", true], ["tci-da", false]]); // fieldsr: not served
      await h.heartbeat(["sen2sr-da", "tci-da"]);
      for (const v of (await h.api.variants()).variants) expect(v.gpu_busy).toBe(false);
    });

    it("a variant has the figures the runner measured of its version; one without: null", async () => {
      const h = await make();
      const figures: Figures = {
        version: "v-sen2sr",
        quality: { S: 0.502, cut: 0.036, missed: 0.029, cells: 13, date: "2026-11-24" },
        time_x99: { cold_s: 901.7, warm_s: 398.5, cell: "15TWJ_0_8", start: "2021-03-01", end: "2021-09-30", date: "2026-11-24" },
        cost_aws: null,
      };
      await h.heartbeat(["sen2sr-da", "tci-da"], [], { "sen2sr-da": figures });
      const v = Object.fromEntries((await h.api.variants()).variants.map((x) => [x.id, x]));
      expect(v["sen2sr-da"]).toMatchObject({ version: "v-sen2sr", figures });
      expect(v["tci-da"].figures).toBeNull();
      expect(v.fieldsr.figures).toBeNull();
    });

    it("a variant has the figures of its CPU config the runner sent, whatever their version; one without: null", async () => {
      const h = await make();
      const cost = { instance: "c7i.4xlarge", seconds: 1620, on_demand_usd: 0.3213, spot_usd: 0.1301, prices_date: "2026-11-24" };
      const cpu: Figures = { version: "v-cpu", quality: null, time_x99: null, cost_aws: cost };
      await h.heartbeat(["fieldsr", "tci-da"], [], {}, { fieldsr: cpu });
      const v = Object.fromEntries((await h.api.variants()).variants.map((x) => [x.id, x]));
      expect(v.fieldsr.cpu_figures).toEqual(cpu);
      expect(v["tci-da"].cpu_figures).toBeNull();
    });

    it("a variant is available while the runner's heartbeat names it, else it says why", async () => {
      const h = await make();
      await h.heartbeat(["sen2sr-da", "tci-da"]);
      let c = await h.api.variants();
      expect(c.runner_seen_at).toEqual(expect.any(String));
      expect(c.variants.map((v) => [v.id, v.available, v.unavailable_reason])).toEqual([
        ["fieldsr", false, "not served by the runner"],
        ["sen2sr-da", true, null],
        ["tci-da", true, null],
      ]);
      await h.heartbeat(null);
      c = await h.api.variants();
      for (const v of c.variants) expect(v).toMatchObject({ available: false, unavailable_reason: "runner offline" });
    });

    it("takes the variant asked for", async () => {
      const { api } = await make();
      for (const variant of VARIANTS) expect(await api.createJob({ ...POINT, ...DAY, variant })).toMatchObject({ variant });
    });

    it("takes a date interval", async () => {
      const { api } = await make();
      const job = await api.createJob({ ...POINT, ...SEASON });
      expect(job).toMatchObject({ start_date: SEASON.start, end_date: SEASON.end, date: SEASON.start });
      expect((await api.listJobs())[0]).toMatchObject({ start_date: SEASON.start, end_date: SEASON.end });
    });

    it("keeps the weeks per bin asked for; without them null (fieldsr's default)", async () => {
      const { api } = await make();
      expect((await api.createJob({ ...POINT, ...SEASON })).bin_weeks).toBeNull();
      const job = await api.createJob({ ...POINT, ...SEASON, bin_weeks: 2 });
      expect(job.bin_weeks).toBe(2);
      expect(await api.getJob(job.id)).toMatchObject({ bin_weeks: 2 });
      expect((await api.listJobs())[0]).toMatchObject({ id: job.id, bin_weeks: 2 });
      expect(await api.createJob({ ...POINT, ...SEASON, bin_weeks: 0 })).toMatchObject({ bin_weeks: 0 }); // every date
    });

    it("a result is reused only for the same bin size", async () => {
      const h = await make();
      const { api } = h;
      const resultOf = async (bin_weeks: number) => {
        const job = await api.createJob({ ...POINT, ...SEASON, bin_weeks });
        await h.finish(job.id);
        return (await api.getJob(job.id)).result_id;
      };
      const two = await resultOf(2);
      const four = await resultOf(4);
      expect(four).not.toBe(two);
      expect(await resultOf(2)).toBe(two);
      expect((await api.getResult(four!)).model_version).not.toBe((await api.getResult(two!)).model_version);
    });

    it("unknown ids are a NotFoundError", async () => {
      const { api } = await make();
      await expect(api.getJob(9999)).rejects.toBeInstanceOf(NotFoundError);
      await expect(api.getResult(9999)).rejects.toBeInstanceOf(NotFoundError);
      await expect(api.getFields(9999)).rejects.toBeInstanceOf(NotFoundError);
    });

    it("limits jobs in progress with a RateLimitError", async () => {
      const { api } = await make();
      for (let i = 0; i < 3; i++) await api.createJob({ ...POINT, ...DAY });
      await expect(api.createJob({ ...POINT, ...DAY })).rejects.toBeInstanceOf(RateLimitError);
    });

    it("a person hides their jobs that ended without a result from the history; restored, they are back", async () => {
      const h = await make();
      const { api } = h;
      const done = await api.createJob({ ...POINT, ...SEASON });
      await h.finish(done.id);
      const cancelled = await api.cancelJob((await api.createJob({ ...POINT, ...DAY })).id);
      const running = await api.createJob({ ...POINT, ...DAY });
      expect(await api.hideJobs([done.id, cancelled.id, running.id, 9999])).toEqual([cancelled.id]);
      expect(await api.hideJobs([cancelled.id])).toEqual([]); // already hidden
      expect((await api.listJobs()).map((j) => j.id)).toEqual([running.id, done.id]);
      expect(await api.getJob(cancelled.id)).toMatchObject({ status: "cancelled" }); // the job itself stays
      expect((await api.me()).jobs_today).toBe(3); // and counts for the day
      expect(await api.restoreJobs([cancelled.id, done.id])).toEqual([cancelled.id]);
      expect((await api.listJobs()).map((j) => j.id)).toEqual([running.id, cancelled.id, done.id]);
      await expect(api.hideJobs([])).rejects.toBeInstanceOf(ValidationError);
      await expect(api.restoreJobs([0])).rejects.toBeInstanceOf(ValidationError);
    });

    it("only the owner deletes or restores results: anyone else gets an AuthRequiredError", async () => {
      const h = await make();
      const job = await h.api.createJob({ ...POINT, ...SEASON });
      await h.finish(job.id);
      const { result_id } = await h.api.getJob(job.id);
      await expect(h.api.deleteResults({ ids: [result_id!] })).rejects.toBeInstanceOf(AuthRequiredError);
      await expect(h.api.restoreResults([result_id!])).rejects.toBeInstanceOf(AuthRequiredError);
      expect(await h.api.getResult(result_id!)).toMatchObject({ id: result_id });
      const owner = await make({ role: "owner" });
      expect(await owner.api.me()).toMatchObject({ role: "owner", max_jobs_per_day: null });
      await expect(owner.api.deleteResults({})).rejects.toBeInstanceOf(ValidationError);
      await expect(owner.api.deleteResults({ cells: ["a/b"] })).rejects.toBeInstanceOf(ValidationError);
    });

    it("a deleted result is hidden everywhere, its job from the history; restored, it is back", async () => {
      const h = await make({ role: "owner" });
      const { api } = h;
      const job = await api.createJob({ ...POINT, ...SEASON });
      await h.finish(job.id);
      const meta = await api.getResult((await api.getJob(job.id)).result_id!);
      const box: [number, number, number, number] = [POINT.lon - 0.2, POINT.lat - 0.2, POINT.lon + 0.2, POINT.lat + 0.2];
      expect(await api.deleteResults({ ids: [meta.id, 9999] })).toEqual([meta.id]);
      expect(await api.deleteResults({ ids: [meta.id] })).toEqual([]); // already deleted
      expect(await api.listResults(box)).toEqual([]);
      expect(await api.catalog()).toEqual([]);
      expect(await api.cellResults(meta.cell)).toEqual([]);
      await expect(api.getResult(meta.id)).rejects.toBeInstanceOf(NotFoundError);
      expect(await api.listJobs()).toEqual([]);
      expect(await api.getJob(job.id)).toMatchObject({ status: "done", result_id: meta.id }); // the job itself stays
      expect(await api.restoreResults([meta.id, 9999])).toEqual([meta.id]);
      expect(await api.restoreResults([meta.id])).toEqual([]); // not deleted any more
      expect(await api.getResult(meta.id)).toEqual(meta);
      expect((await api.listResults(box)).map((r) => r.id)).toEqual([meta.id]);
      expect((await api.listJobs()).map((j) => j.id)).toEqual([job.id]);
    });

    it("the owner deletes every result of a cell; computed again, a deleted result comes back with its id", async () => {
      const h = await make({ role: "owner" });
      const { api } = h;
      const ids = [];
      for (const variant of ["fieldsr", "tci-da"] as const) {
        const job = await api.createJob({ ...POINT, ...SEASON, variant });
        await h.finish(job.id);
        ids.push((await api.getJob(job.id)).result_id!);
      }
      const { cell } = await api.getResult(ids[0]);
      expect((await api.deleteResults({ cells: [cell, "NO_CELL"] })).sort()).toEqual([...ids].sort());
      expect(await api.cellResults(cell)).toEqual([]);
      const again = await api.createJob({ ...POINT, ...SEASON, variant: "fieldsr" });
      await h.finish(again.id);
      expect((await api.getJob(again.id)).result_id).toBe(ids[0]);
      expect((await api.cellResults(cell)).map((r) => r.id)).toEqual([ids[0]]);
      expect((await api.catalog()).map((c) => c.cell)).toEqual([cell]);
    });

    it("a finished job leads to its result, its fields and the overview", async () => {
      const h = await make();
      const { api } = h;
      const job = await api.createJob({ ...POINT, ...DAY });
      await h.finish(job.id);
      const done = await api.getJob(job.id);
      expect(done).toMatchObject({ status: "done", date: "2025-07-15", scene_date: null, stage: null, stage_started_at: null });
      expect(Object.keys(done.stage_times ?? {})).toEqual([...STAGES]); // every stage the runner went through, with its seconds
      for (const t of Object.values(done.stage_times!)) expect(t).toBeGreaterThanOrEqual(0);
      expect(done.cell).toEqual(expect.any(String));
      const meta = await api.getResult(done.result_id!);
      expect(meta).toMatchObject({ id: done.result_id, cell: done.cell, variant: job.variant, scene_date: null, ...WINDOW });
      expect(meta.n_images).toBeGreaterThan(0);
      expect(meta.cell_geom.type).toBe("Polygon");
      const log = await api.getRunLog(meta.id);
      expect(log).toMatchObject({ cell: meta.cell, variant: meta.variant, version: meta.model_version, start: WINDOW.start_date, end: WINDOW.end_date, status: "done" });
      expect(await api.getRunLog(9999)).toBeNull();
      const fc = await api.getFields(meta.id);
      expect(fc.type).toBe("FeatureCollection");
      expect(fc.features.length).toBeGreaterThan(0);
      expect(fc.features).toHaveLength(meta.n_fields!);
      const { lon, lat } = POINT;
      const box: [number, number, number, number] = [lon - 0.2, lat - 0.2, lon + 0.2, lat + 0.2];
      expect((await api.listResults(box)).map((r) => r.id)).toContain(meta.id);
      expect((await api.listResults(box, meta.variant)).map((r) => r.id)).toContain(meta.id);
      const other = VARIANTS.find((v) => v !== meta.variant)!;
      expect((await api.listResults(box, other)).map((r) => r.id)).not.toContain(meta.id);
      expect((await api.cellResults(meta.cell)).map((r) => r.id)).toContain(meta.id);
      const entry = (await api.catalog()).find((c) => c.cell === meta.cell);
      expect(entry).toMatchObject({ result_id: meta.id, results: 1, end_date: WINDOW.end_date });
      const [w, s, e, n] = entry!.bbox;
      expect(w < POINT.lon && POINT.lon < e && s < POINT.lat && POINT.lat < n).toBe(true); // the cell of the point
      expect(await api.cellResults(`${meta.cell}0`)).toEqual([]);
      await expect(api.cellResults("a/b")).rejects.toBeInstanceOf(ValidationError);
      expect((await api.listJobs())[0]).toMatchObject({ id: job.id, status: "done", result_id: meta.id });
      expect(api.downloadUrl(meta.id)).toEqual(expect.any(String));
      expect([...meta.formats!].sort()).toEqual(["gpkg", "parquet"]); // as the pipeline runner uploads them
      for (const f of meta.formats!) expect(api.downloadUrl(meta.id, f)).not.toBe(api.downloadUrl(meta.id));
    });
  });
}
