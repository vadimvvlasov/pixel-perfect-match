import { AuthRequiredError, ConflictError, NetworkError, NotFoundError, RateLimitError, ValidationError } from "../errors";
import type { FieldsApi } from "../FieldsApi";
import { dateWindow } from "@/lib/dates";
import { ringAreaHa } from "@/lib/geo";
import type { RegionsFile } from "@/lib/regions";
import { type AppVersion, type Bbox, type CatalogCell, type Download, type Figures, FINISHED, HIDEABLE, type Job, type JobRequest, type JobStatus, type LeadRequest, MAX_BIN_WEEKS, type Me, type Place, type Role, type ResultMeta, type RunLog, type RunStage, STAGES as JOB_STAGES, VARIANTS, type VariantCatalog, type VariantId } from "../types";

// The whole backend in the browser: `npm run dev` (VITE_API_MODE=mock) runs the UI with no Worker and no runner.
// Same rules as the Worker (validation, limits, someone else's job is 404) and a pipeline runner that takes a few
// seconds. Cells are 0.1 degree squares with a deterministic 8 x 8 layout of fields, like runner/fake_runner.py.

/**
 * `tester`: a tester's key (2 weeks left, 1 job at a time, 5 per 24 hours); `expired`: its access has ended;
 * `owner`: the owner (no daily limit; deletes and restores results);
 * `runner-offline`: no runner heartbeat, every variant unavailable; jobs wait in the queue (and fail after 24 hours).
 * `gpu-busy`: the runner's GPU is held by something else: sen2sr-da and fieldsr are marked (their jobs still run).
 * `guest`: the public demo, six showcase cells with every method; calculations, jobs, logs and downloads are locked.
 */
export type Scenario = "default" | "no-scene" | "flaky" | "auth" | "rate-limited" | "tester" | "owner" | "expired" | "runner-offline" | "gpu-busy" | "guest";
export const SCENARIOS: readonly Scenario[] = ["default", "no-scene", "flaky", "auth", "rate-limited", "tester", "owner", "expired", "runner-offline", "gpu-busy", "guest"];

/** What the mock geocoder knows: a few places of the three countries, near the demo's cells. */
const PLACES: Place[] = [
  { name: "Ames", detail: "Iowa, United States", lon: -93.62, lat: 42.03, bbox: [-93.7, 41.98, -93.56, 42.08] },
  { name: "Des Moines", detail: "Iowa, United States", lon: -93.61, lat: 41.59, bbox: [-93.71, 41.5, -93.5, 41.66] },
  { name: "Lincoln", detail: "Nebraska, United States", lon: -96.7, lat: 40.81, bbox: [-96.8, 40.71, -96.6, 40.9] },
  { name: "Rio Verde", detail: "Goiás, Brasil", lon: -50.93, lat: -17.79, bbox: [-50.98, -17.84, -50.88, -17.74] },
  { name: "Краснодар", detail: "Краснодарский край, Россия", lon: 38.98, lat: 45.04, bbox: [38.87, 44.98, 39.15, 45.16] },
];

export interface MockOptions {
  scenario?: Scenario;
  /** The clock the job timeline follows; tests pass their own. */
  now?: () => number;
  /** Delay of every call, to see loading states. */
  latencyMs?: number;
  email?: string;
  /** At most this many jobs wait for the runner (the Worker's MAX_QUEUED_JOBS). */
  maxQueued?: number;
  /** The signed-in person's role; else the scenario's (tester, owner) or member. */
  role?: Role;
  /** What `version()` says is deployed; else unknown, as the Worker in dev mode says. */
  version?: AppVersion;
}

/** The Worker's defaults: MAX_QUEUED_JOBS, QUEUE_TTL_HOURS. */
export const MAX_QUEUED = 10;
export const QUEUE_TTL_HOURS = 24;

/** When a job reaches each status, in ms after it was created (a real cell takes ~3 min). */
export const TIMELINE: readonly [number, JobStatus][] = [
  [1_000, "locating"],
  [3_000, "running"],
  [8_000, "done"],
];
/** When a running job enters each stage, in ms after the runner took it (within TIMELINE's `running`). */
export const STAGE_TIMELINE: readonly [number, (typeof JOB_STAGES)[number]][] = [
  [3_000, "fetch"],
  [4_500, "predict"],
  [6_500, "finish"],
  [7_500, "upload"],
];
/** A stage of the job at `elapsed` ms since the runner took it, its start and the seconds of the stages before it. */
function stageAt(elapsed: number, done: boolean) {
  const times: Record<string, number> = {};
  let current: { stage: string; at: number } | null = null;
  STAGE_TIMELINE.forEach(([at, stage], i) => {
    const next = STAGE_TIMELINE[i + 1]?.[0] ?? TIMELINE.at(-1)![0];
    if (done || elapsed >= next) times[stage] = (next - at) / 1000;
    else if (elapsed >= at) current = { stage, at };
  });
  return { current: current as { stage: string; at: number } | null, times: Object.keys(times).length ? times : null };
}
/** The Worker's DEFAULT_VARIANT (worker/wrangler.toml). */
export const DEFAULT_VARIANT: VariantId = "fieldsr";
/** The Worker's static catalog texts (worker/src/variants.ts). */
const ABOUT: Record<VariantId, { title: string; description: string }> = {
  fieldsr: {
    title: "fieldsr",
    description: "Ясные даты по отдельности, модель fieldsr ×4 (обучена на полях США, Бразилии и России), сведение по датам.",
  },
  "sen2sr-da": {
    title: "SEN2SR → Delineate Anything",
    description: "Помесячные композиты, сверхразрешение SEN2SR ×4 до 2,5 м, Delineate Anything.",
  },
  "tci-da": {
    title: "TCI → Delineate Anything",
    description: "Помесячные композиты в естественных цветах, Delineate Anything.",
  },
};
const SEASON = { cell: "15TWJ_0_8", start: "2021-03-01", end: "2021-09-30", date: "2026-11-24" };
/** The runner's figures until a test sends others: fieldsr's T57 ones, tci-da not measured. */
export const MOCK_FIGURES: Partial<Record<VariantId, Omit<Figures, "version">>> = {
  fieldsr: {
    quality: { S: 0.535, cut: 0.02, missed: 0.029, cells: 13, date: "2026-11-24" },
    time_x99: { cold_s: 513.4, warm_s: 196.7, ...SEASON },
    cost_aws: { instance: "g4dn.2xlarge", seconds: 514, on_demand_usd: 0.1074, spot_usd: 0.0364, prices_date: "2026-11-24" },
  },
  "sen2sr-da": {
    quality: { S: 0.502, cut: 0.036, missed: 0.029, cells: 13, date: "2026-11-24" },
    time_x99: { cold_s: 901.7, warm_s: 398.5, ...SEASON },
    cost_aws: { instance: "g4dn.2xlarge", seconds: 771, on_demand_usd: 0.1611, spot_usd: 0.0546, prices_date: "2026-11-24" },
  },
};
/** The figures of the variants' CPU configs (made up: fieldsr has not measured `fieldsr-cpu` yet, F11). */
export const MOCK_CPU_FIGURES: Partial<Record<VariantId, Figures>> = {
  fieldsr: {
    version: "mock-fieldsr-cpu-v1",
    quality: null,
    time_x99: null,
    cost_aws: { instance: "c7i.4xlarge", seconds: 1620, on_demand_usd: 0.3213, spot_usd: 0.1301, prices_date: "2026-11-24" },
  },
};
/** The result version: like fieldsr's, it changes with the bin size (null: the config's default bin). */
export const modelVersion = (v: VariantId, binWeeks: number | null = null) => `mock-${v}-v1${binWeeks === null ? "" : `-w${binWeeks}`}`;
/** The Worker's limits per role (worker/wrangler.toml): in progress, per 24 hours (null: none). */
export const QUOTAS: Record<Role, { active: number; daily: number | null }> = {
  owner: { active: 3, daily: null },
  member: { active: 3, daily: 20 },
  tester: { active: 1, daily: 5 },
  guest: { active: 0, daily: 0 },
};
const DAY_MS = 86_400_000;
const TESTER_DAYS = 14;
const FIRST_SCENE = "2017-01-01";
const MAX_INTERVAL_DAYS = 366;
const CELL_DEG = 0.1;
const GRID = 8;

interface StoredResult extends ResultMeta {
  fields: GeoJSON.FeatureCollection;
  runLog: RunLog;
  createdBy: number; // the job that computed it; later jobs for the same cell, variant, version and interval reuse it
  /** When the owner deleted it (null: not): hidden everywhere until restored (the mock never purges). */
  deletedAt: number | null;
}

interface StoredJob {
  id: number;
  lon: number;
  lat: number;
  date: string;
  start: string;
  end: string;
  variant: VariantId;
  binWeeks: number | null;
  createdAt: number;
  /** When the runner took it (the timeline starts there); null: it waits in the queue. */
  startedAt: number | null;
  /** When the person cancelled it: its timeline stops there. */
  cancelledAt: number | null;
  /** When the person hid it from their history (null: not). */
  hiddenAt?: number | null;
  requestedBy: string;
}

export class MockFieldsApi implements FieldsApi {
  private jobs: StoredJob[] = [];
  private results: StoredResult[] = [];
  private leads: { at: number }[] = [];
  private calls = 0;
  private readonly scenario: Scenario;
  private readonly now: () => number;
  private readonly latencyMs: number;
  private readonly email: string;
  private readonly role: Role;
  private readonly expiresAt: string | null;
  /** The variants the runner's last heartbeat named; null: it never sent one (or sent an empty one). */
  private served: readonly VariantId[] | null;
  /** The heartbeat's `gpu_busy`. */
  private gpuBusy: readonly VariantId[];
  private readonly deployed: AppVersion;
  /** The heartbeat's `figures`; null: the mock's own (MOCK_FIGURES for `modelVersion`). */
  private figures: Partial<Record<VariantId, Figures>> | null = null;
  /** The heartbeat's `cpu_figures`; null: MOCK_CPU_FIGURES. */
  private cpuFigures: Partial<Record<VariantId, Figures>> | null = null;
  private readonly maxQueued: number;

  constructor(o: MockOptions = {}) {
    this.scenario = o.scenario ?? "default";
    this.now = o.now ?? Date.now;
    this.latencyMs = o.latencyMs ?? 0;
    this.role = o.role ?? (this.scenario === "tester" ? "tester" : this.scenario === "owner" ? "owner" : this.scenario === "guest" ? "guest" : "member");
    this.email = this.role === "guest" ? "" : (o.email ?? "demo@example.com");
    this.expiresAt = this.role === "tester" ? new Date(this.now() + TESTER_DAYS * DAY_MS).toISOString() : null;
    if (this.role === "guest") this.results = showcaseResults();
    this.served = this.scenario === "runner-offline" ? null : VARIANTS;
    this.maxQueued = o.maxQueued ?? MAX_QUEUED;
    this.gpuBusy = this.scenario === "gpu-busy" ? ["sen2sr-da", "fieldsr"] : [];
    this.deployed = o.version ?? { commit: null, worker_version: null, deployed_at: null };
  }

  /**
   * The runner's heartbeat: the variants it serves now (null or empty: it is offline); `figures`: what it measured of
   * each, the version of a variant then being the figures' one (as the runner's `versions` would say); `cpuFigures`:
   * those of the variants' CPU configs.
   */
  setRunner(
    variants: readonly VariantId[] | null,
    gpuBusy: readonly VariantId[] = [],
    figures?: Partial<Record<VariantId, Figures>>,
    cpuFigures?: Partial<Record<VariantId, Figures>>,
  ): void {
    this.served = variants?.length ? variants : null;
    this.gpuBusy = gpuBusy;
    if (figures) this.figures = figures;
    if (cpuFigures) this.cpuFigures = cpuFigures;
    // the runner takes what still waits for it (a job past its time has already failed)
    for (const j of this.jobs) if (j.startedAt === null && j.cancelledAt === null && !this.expired(j) && this.served?.includes(j.variant)) j.startedAt = this.now();
  }

  /** Every call: latency, then the scenario's failures. */
  private async enter(): Promise<void> {
    this.calls++;
    if (this.latencyMs) await new Promise((r) => setTimeout(r, this.latencyMs));
    if (this.scenario === "auth") throw new AuthRequiredError("forbidden", 403);
    if (this.scenario === "expired") throw new AuthRequiredError("access expired", 403);
    if (this.scenario === "flaky" && this.calls % 4 === 0) throw new NetworkError();
  }

  /** A guest sees only the owner's showcase, never a result created by another session. */
  private visible(r: StoredResult): boolean {
    return this.role !== "guest" || r.createdBy === 0;
  }

  /** Locked demo calls behave as the Worker's 403; the UI turns this into «Оставить заявку». */
  private guestLocked(): void {
    if (this.role === "guest") throw new AuthRequiredError("guest demo", 403);
  }

  async version(): Promise<AppVersion> {
    await this.enter();
    return { ...this.deployed };
  }

  async me(): Promise<Me> {
    await this.enter();
    const q = QUOTAS[this.role];
    return { email: this.email, role: this.role, expires_at: this.expiresAt, max_active_jobs: q.active, max_jobs_per_day: q.daily, jobs_today: this.jobsToday() };
  }

  private jobsToday(): number {
    return this.jobs.filter((j) => j.requestedBy === this.email && j.createdAt > this.now() - DAY_MS).length;
  }

  async variants(): Promise<VariantCatalog> {
    await this.enter();
    const served = this.served;
    return {
      runner_seen_at: served ? new Date(this.now()).toISOString() : null,
      variants: VARIANTS.map((id) => {
        const reason = !served ? "runner offline" : served.includes(id) ? null : "not served by the runner";
        const available = reason === null;
        if (!served) return { id, ...ABOUT[id], default: id === DEFAULT_VARIANT, available, unavailable_reason: reason, version: null, gpu_busy: false, figures: null, cpu_figures: null };
        const own = served.includes(id) ? MOCK_FIGURES[id] : undefined;
        const figures = this.figures ? (this.figures[id] ?? null) : own ? { version: modelVersion(id), ...own } : null;
        const version = this.figures ? (figures?.version ?? null) : served.includes(id) ? modelVersion(id) : null;
        return { id, ...ABOUT[id], default: id === DEFAULT_VARIANT, available, unavailable_reason: reason, version, gpu_busy: available && this.gpuBusy.includes(id), figures, cpu_figures: (this.cpuFigures ?? MOCK_CPU_FIGURES)[id] ?? null };
      }),
    };
  }

  async createLead(lead: LeadRequest): Promise<void> {
    await this.enter();
    if (!lead.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)) throw new ValidationError("name and a valid email are required", 400);
    if (!["monitoring", "insurance", "cadastre", "research", "other"].includes(lead.purpose)) throw new ValidationError("unknown purpose", 400);
    if (lead.lon !== null && (!Number.isFinite(lead.lon) || Math.abs(lead.lon) > 180)) throw new ValidationError("lon out of range", 400);
    if (lead.lat !== null && (!Number.isFinite(lead.lat) || Math.abs(lead.lat) > 90)) throw new ValidationError("lat out of range", 400);
    this.leads = this.leads.filter((l) => l.at > this.now() - DAY_MS);
    if (this.leads.length >= 3) throw new RateLimitError("at most 3 leads per 24 hours", 429);
    this.leads.push({ at: this.now() });
  }

  async createJob(r: JobRequest): Promise<Job> {
    await this.enter();
    this.guestLocked();
    const { lon, lat } = r;
    if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lon) > 180 || Math.abs(lat) > 90) {
      throw new ValidationError("lon/lat out of range", 400);
    }
    const today = new Date(this.now()).toISOString().slice(0, 10);
    const isDate = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
    let date: string;
    let start: string;
    let end: string;
    if ("date" in r) {
      if (!isDate(r.date) || r.date < FIRST_SCENE || r.date > today) throw new ValidationError(`date must be YYYY-MM-DD between ${FIRST_SCENE} and today`, 400);
      ({ start, end } = dateWindow(r.date, today));
      date = r.date;
    } else {
      ({ start, end } = r);
      if (!isDate(start) || !isDate(end) || start < FIRST_SCENE || end > today) {
        throw new ValidationError(`start and end must be YYYY-MM-DD between ${FIRST_SCENE} and today`, 400);
      }
      if (start > end) throw new ValidationError("start must not be after end", 400);
      if (daysBetween(start, end) > MAX_INTERVAL_DAYS) throw new ValidationError(`the interval is at most ${MAX_INTERVAL_DAYS} days`, 400);
      date = start;
    }
    const variant = r.variant ?? DEFAULT_VARIANT;
    if (!VARIANTS.includes(variant)) throw new ValidationError(`variant must be one of ${VARIANTS.join(", ")}`, 400);
    const binWeeks = r.bin_weeks ?? null;
    if (binWeeks !== null && !(Number.isInteger(binWeeks) && binWeeks >= 0 && binWeeks <= MAX_BIN_WEEKS)) {
      throw new ValidationError(`bin_weeks must be an integer from 0 to ${MAX_BIN_WEEKS}`, 400);
    }
    const q = QUOTAS[this.role];
    const active = this.jobs.filter((j) => j.requestedBy === this.email && !isFinished(this.view(j).status)).length;
    if (this.scenario === "rate-limited" || active >= q.active) {
      throw new RateLimitError(`at most ${q.active} jobs in progress per user`, 429);
    }
    if (q.daily !== null && this.jobsToday() >= q.daily) throw new RateLimitError(`at most ${q.daily} jobs per 24 hours per user`, 429);
    if (this.jobs.filter((j) => this.view(j).status === "queued").length >= this.maxQueued) {
      throw new RateLimitError(`the queue is full: at most ${this.maxQueued} jobs wait for the runner`, 429);
    }
    const startedAt = this.served?.includes(variant) ? this.now() : null; // an online runner of the variant takes it
    const job: StoredJob = { id: this.jobs.length + 1, lon, lat, date, start, end, variant, binWeeks, createdAt: this.now(), startedAt, cancelledAt: null, requestedBy: this.email };
    this.jobs.push(job);
    return this.view(job);
  }

  async listJobs(): Promise<Job[]> {
    await this.enter();
    this.guestLocked();
    // as the Worker: the hidden jobs and those whose result the owner deleted are left out, then the newest 20
    return this.jobs
      .filter((j) => j.requestedBy === this.email && !j.hiddenAt)
      .map((j) => this.view(j))
      .filter((j) => !(j.result_id !== null && this.results.find((r) => r.id === j.result_id)?.deletedAt != null))
      .slice(-20)
      .reverse();
  }

  async getJob(id: number): Promise<Job> {
    await this.enter();
    this.guestLocked();
    const job = this.jobs.find((j) => j.id === id && j.requestedBy === this.email);
    if (!job) throw new NotFoundError("not found", 404);
    return this.view(job);
  }

  async hideJobs(ids: number[]): Promise<number[]> {
    await this.enter();
    this.guestLocked();
    this.select(ids, ids.every((i) => Number.isSafeInteger(i) && i > 0), "ids (job ids)");
    const hit = this.jobs.filter((j) => j.requestedBy === this.email && !j.hiddenAt && ids.includes(j.id) && HIDEABLE.includes(this.view(j).status));
    for (const j of hit) j.hiddenAt = this.now();
    return hit.map((j) => j.id);
  }

  async restoreJobs(ids: number[]): Promise<number[]> {
    await this.enter();
    this.guestLocked();
    this.select(ids, ids.every((i) => Number.isSafeInteger(i) && i > 0), "ids (job ids)");
    const hit = this.jobs.filter((j) => j.requestedBy === this.email && j.hiddenAt && ids.includes(j.id));
    for (const j of hit) j.hiddenAt = null;
    return hit.map((j) => j.id);
  }

  async cancelJob(id: number): Promise<Job> {
    await this.enter();
    this.guestLocked();
    const job = this.jobs.find((j) => j.id === id && j.requestedBy === this.email);
    if (!job) throw new NotFoundError("not found", 404);
    const { status } = this.view(job);
    if (FINISHED.includes(status)) throw new ConflictError(`the job has already finished (${status})`, 409);
    job.cancelledAt = this.now();
    return this.view(job);
  }

  async listResults(bbox: Bbox, variant?: VariantId): Promise<ResultMeta[]> {
    await this.enter();
    if (variant && !VARIANTS.includes(variant)) throw new ValidationError(`variant must be one of ${VARIANTS.join(", ")}`, 400);
    this.jobs.forEach((j) => this.view(j)); // finish due jobs
    const [minx, miny, maxx, maxy] = bbox;
    return this.results
      .filter((r) => {
        const [[x0, y0], , [x1, y1]] = r.cell_geom.coordinates[0];
        return this.visible(r) && r.deletedAt === null && x0 <= maxx && x1 >= minx && y0 <= maxy && y1 >= miny && (!variant || r.variant === variant);
      })
      .map(meta);
  }

  async catalog(): Promise<CatalogCell[]> {
    await this.enter();
    this.jobs.forEach((j) => this.view(j)); // finish due jobs
    const end = (r: ResultMeta) => r.end_date ?? r.scene_date ?? "";
    const live = this.results.filter((r) => this.visible(r) && r.deletedAt === null);
    const cells = [...new Set(live.map((r) => r.cell))].sort();
    return cells.slice(0, 5000).map((cell) => {
      const rs = live.filter((r) => r.cell === cell).sort((a, b) => end(b).localeCompare(end(a)) || b.id - a.id);
      const [[x0, y0], , [x1, y1]] = rs[0].cell_geom.coordinates[0];
      return { cell, result_id: rs[0].id, results: rs.length, end_date: end(rs[0]) || null, bbox: [x0, y0, x1, y1] };
    });
  }

  async places(query: string): Promise<Place[]> {
    await this.enter();
    const q = query.trim().toLowerCase();
    return q ? PLACES.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 5) : [];
  }

  async regions(): Promise<RegionsFile> {
    await this.enter();
    // the static file of web/public, as a separate chunk: loaded only when asked (the mock runs in `npm run dev`)
    return (await import("../../../../public/regions.json")).default as unknown as RegionsFile;
  }

  async cellResults(cell: string): Promise<ResultMeta[]> {
    await this.enter();
    if (!/^[A-Za-z0-9_-]{1,32}$/.test(cell)) throw new ValidationError("cell: a grid cell id like 15TUH_9_9", 400);
    this.jobs.forEach((j) => this.view(j)); // finish due jobs
    const end = (r: ResultMeta) => r.end_date ?? r.scene_date ?? "";
    return this.results
      .filter((r) => this.visible(r) && r.cell === cell && r.deletedAt === null)
      .sort((a, b) => end(b).localeCompare(end(a)) || b.id - a.id)
      .slice(0, 50)
      .map(meta);
  }

  async getResult(id: number): Promise<ResultMeta> {
    await this.enter();
    const r = this.results.find((x) => x.id === id && x.deletedAt === null && this.visible(x));
    if (!r) throw new NotFoundError("not found", 404);
    return meta(r);
  }

  async getFields(id: number): Promise<GeoJSON.FeatureCollection> {
    await this.enter();
    const r = this.results.find((x) => x.id === id && this.visible(x));
    if (!r) throw new NotFoundError("not found", 404);
    return r.fields;
  }

  async getRunLog(resultId: number): Promise<RunLog | null> {
    await this.enter();
    this.guestLocked();
    return this.results.find((x) => x.id === resultId)?.runLog ?? null;
  }

  async deleteResults({ ids = [], cells = [] }: { ids?: number[]; cells?: string[] }): Promise<number[]> {
    await this.enter();
    this.owner("deletes");
    this.select([...ids, ...cells], ids.every((i) => Number.isSafeInteger(i) && i > 0) && cells.every((c) => /^[A-Za-z0-9_-]{1,32}$/.test(c)), "ids (result ids) and/or cells (grid cell ids)");
    this.jobs.forEach((j) => this.view(j)); // finish due jobs
    const hit = this.results.filter((r) => r.deletedAt === null && (ids.includes(r.id) || cells.includes(r.cell)));
    for (const r of hit) r.deletedAt = this.now();
    return hit.map((r) => r.id);
  }

  async restoreResults(ids: number[]): Promise<number[]> {
    await this.enter();
    this.owner("restores");
    this.select(ids, ids.every((i) => Number.isSafeInteger(i) && i > 0), "ids (result ids)");
    const hit = this.results.filter((r) => r.deletedAt !== null && ids.includes(r.id));
    for (const r of hit) r.deletedAt = null;
    return hit.map((r) => r.id);
  }

  /** Only the owner deletes and restores (403 as the Worker). */
  private owner(does: string) {
    if (this.role !== "owner") throw new AuthRequiredError(`only the owner ${does} results`, 403);
  }

  /** 1 to 500 valid items, as the Worker. */
  private select(items: unknown[], valid: boolean, what: string) {
    if (!valid) throw new ValidationError(`${what}: bad item`, 400);
    if (items.length < 1 || items.length > 500) throw new ValidationError(`${what}: 1 to 500 in all`, 400);
  }

  downloadUrl(id: number, format: Download = "geojson"): string {
    this.guestLocked();
    const r = this.results.find((x) => x.id === id);
    // no GeoPackage or GeoParquet writer in the browser: a stand-in file names what the Worker would send
    if (format !== "geojson") return `data:text/plain,${encodeURIComponent(`mock: fields-${id}.${format} of the pipeline runner`)}`;
    return `data:application/geo+json,${encodeURIComponent(JSON.stringify(r?.fields ?? { type: "FeatureCollection", features: [] }))}`;
  }

  /** Waited for the runner longer than QUEUE_TTL_HOURS: failed, as the Worker does. */
  private expired(j: StoredJob): boolean {
    return j.startedAt === null && (j.cancelledAt ?? this.now()) - j.createdAt >= QUEUE_TTL_HOURS * 3_600_000;
  }

  /** The job as the API shows it now, with the jobs of everyone not finished before it while it is queued. */
  private view(j: StoredJob): Job {
    const job = this.state(j);
    const ahead = job.status === "queued" ? this.jobs.filter((a) => a.id < j.id && !isFinished(this.state(a).status)).length : null;
    return { ...job, queue_ahead: ahead };
  }

  /** The job as the API shows it now: queued until the runner takes it, then its status follows TIMELINE. */
  private state(j: StoredJob): Job {
    const now = j.cancelledAt ?? this.now(); // a cancelled job stays as it was then
    let status: JobStatus = "queued";
    if (j.startedAt !== null) for (const [at, s] of TIMELINE) if (now - j.startedAt >= at) status = s;
    const { cell, ring } = cellOf(j.lon, j.lat);
    const located = status !== "queued";
    const base: Job = {
      id: j.id,
      lon: j.lon,
      lat: j.lat,
      date: j.date,
      start_date: j.start,
      end_date: j.end,
      variant: j.variant,
      bin_weeks: j.binWeeks,
      status,
      message: null,
      cell: located ? cell : null,
      scene_date: null,
      result_id: null,
      stage: null,
      stage_started_at: null,
      stage_times: null,
      created_at: new Date(j.createdAt).toISOString(),
    };
    if (j.startedAt !== null && (status === "running" || status === "done") && this.scenario !== "no-scene") {
      const { current, times } = stageAt(now - j.startedAt, status === "done");
      Object.assign(base, { stage_times: times }, current && { stage: current.stage, stage_started_at: new Date(j.startedAt + current.at).toISOString() });
    }
    if (this.expired(j)) return { ...base, status: "failed", message: `not started within ${QUEUE_TTL_HOURS} hours` };
    if (j.cancelledAt !== null) return { ...base, status: "cancelled", message: "cancelled by the user" };
    if (this.scenario === "no-scene" && located) return { ...base, status: "no_scene", message: "no clear images in the interval" };
    if (status === "locating") return { ...base, message: "cell located" };
    if (status !== "done") return base;
    const version = modelVersion(j.variant, j.binWeeks); // another bin size is another result
    let result = this.results.find((r) => r.cell === cell && r.variant === j.variant && r.model_version === version && r.start_date === j.start && r.end_date === j.end);
    // a job done after the owner deleted its result: computed again, the result is back with its id (as the Worker)
    if (result && result.deletedAt !== null && j.startedAt! + TIMELINE.at(-1)![0] > result.deletedAt) Object.assign(result, { deletedAt: null, createdBy: j.id });
    if (!result) {
      const features = fields(cell, ring, j.variant);
      const binDays = j.binWeeks == null ? BIN_DAYS : 7 * j.binWeeks;
      const runLog = runLogOf(cell, j.variant, version, j.start, j.end, features.length, binDays);
      result = {
        id: this.results.length + 1,
        cell,
        variant: j.variant,
        scene_date: null,
        start_date: j.start,
        end_date: j.end,
        n_images: modelImages(j.variant, runLog),
        model_version: version,
        cell_geom: { type: "Polygon", coordinates: [ring] },
        n_fields: features.length,
        formats: ["parquet", "gpkg"], // as the pipeline runner uploads them (the mock has only the GeoJSON's content)
        fields: { type: "FeatureCollection", features },
        runLog,
        createdBy: j.id,
        deletedAt: null,
      };
      this.results.push(result);
    }
    const message = result.createdBy === j.id ? `${result.n_fields} fields` : "already computed";
    return { ...base, result_id: result.id, message };
  }
}

const isFinished = (s: JobStatus) => FINISHED.includes(s);

const meta = ({ fields: _, runLog: __, createdBy: ___, deletedAt: ____, ...r }: StoredResult): ResultMeta => r;

/** Six real-region examples, each with all three methods; createdBy 0 marks the owner's public showcase. */
const SHOWCASE_POINTS = [
  { lon: -93.58, lat: 42.03, south: false }, // Iowa
  { lon: -98.32, lat: 38.48, south: false }, // Kansas
  { lon: -55.72, lat: -12.52, south: true }, // Mato Grosso
  { lon: -51.52, lat: -24.52, south: true }, // Paraná
  { lon: 38.98, lat: 45.04, south: false }, // Krasnodar
  { lon: 43.02, lat: 45.04, south: false }, // Stavropol
];

function showcaseResults(): StoredResult[] {
  const out: StoredResult[] = [];
  for (const p of SHOWCASE_POINTS) {
    const { cell, ring } = cellOf(p.lon, p.lat);
    const start = p.south ? "2024-09-01" : "2025-03-01";
    const end = p.south ? "2025-03-31" : "2025-09-30";
    for (const variant of VARIANTS) {
      const version = modelVersion(variant);
      const features = fields(cell, ring, variant);
      const runLog = runLogOf(cell, variant, version, start, end, features.length);
      out.push({
        id: out.length + 1,
        cell,
        variant,
        scene_date: null,
        start_date: start,
        end_date: end,
        n_images: modelImages(variant, runLog),
        model_version: version,
        cell_geom: { type: "Polygon", coordinates: [ring] },
        n_fields: features.length,
        formats: ["parquet", "gpkg"],
        fields: { type: "FeatureCollection", features },
        runLog,
        createdBy: 0,
        deletedAt: null,
      });
    }
  }
  return out;
}

/** The 0.1 degree square of a point: id and closed ring (counter-clockwise from the south-west corner). */
export function cellOf(lon: number, lat: number): { cell: string; ring: [number, number][] } {
  const x = Math.floor(lon / CELL_DEG);
  const y = Math.floor(lat / CELL_DEG);
  const r = (v: number) => Math.round(v * 1e6) / 1e6;
  const [x0, y0] = [r(x * CELL_DEG), r(y * CELL_DEG)];
  const [x1, y1] = [r(x0 + CELL_DEG), r(y0 + CELL_DEG)];
  return { cell: `MOCK_${x}_${y}`, ring: [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]] };
}

/** Monthly composites (the DA variants) or every clear date (fieldsr); the stages each variant runs. */
const MONTHLY: Record<VariantId, boolean> = { fieldsr: false, "sen2sr-da": true, "tci-da": true };
const STAGES: Record<VariantId, RunStage[]> = {
  fieldsr: ["search", "select", "download", "cloud", "encode", "model", "fuse", "instances", "postprocess"],
  "sen2sr-da": ["search", "select", "download", "cloud", "images", "enhance", "model", "instances", "postprocess"],
  "tci-da": ["search", "select", "download", "cloud", "images", "model", "instances", "postprocess"],
};
const WARM_MINUTES: Record<VariantId, number> = { fieldsr: 3, "sen2sr-da": 10, "tci-da": 3 };

/** fieldsr's configs: the clearest date of every week. */
export const BIN_DAYS = 7;

/**
 * A run log like the pipeline's {cell}.json (plus the runner's `bin_days`), the same for the same cell, variant,
 * interval and bin. As fieldsr: the clearest qualifying date of every `binDays` bin from the start (0: every
 * qualifying date), `selection` has every candidate's decision; the first bin with two qualifying dates has its best
 * date's read fail and the next one used instead. runner/fake_runner.py makes the same.
 */
export function runLogOf(cell: string, variant: VariantId, version: string, start: string, end: string, nFields: number, binDays = BIN_DAYS): RunLog {
  const rnd = random(hash(`${cell}|${variant}|${start}|${end}`));
  const days = daysBetween(start, end) + 1;
  const candidates = Math.max(2, Math.round(days / 3.5)); // a Sentinel-2 pass every ~3.5 days (two tiles)
  type Dated = NonNullable<RunLog["dates"]>[number] & { cloud: number };
  const selection: Record<string, string> = {};
  const bins = new Map<number, Dated[]>();
  for (let i = 0; i < candidates; i++) {
    const day = Math.floor(((i + 0.5) * days) / candidates);
    const d = new Date(`${start}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + day);
    const date = d.toISOString().slice(0, 10);
    const cloud = Math.round(rnd() ** 2 * 1000) / 1000;
    if (cloud >= 0.05) {
      selection[date] = `cloud ${cloud.toFixed(3)} >= 0.05`;
      continue;
    }
    const bin = binDays ? Math.floor(day / binDays) : i;
    bins.set(bin, [...(bins.get(bin) ?? []), { date, valid: 1, cloud, items: [`S2B_MOCK_${date.replaceAll("-", "")}_L2A`] }]);
  }
  const dates: Dated[] = [];
  const failed_reads: NonNullable<RunLog["failed_reads"]> = [];
  const replaced: NonNullable<RunLog["replaced"]> = [];
  for (const [b, ranked] of [...bins].sort((x, y) => x[0] - y[0])) {
    ranked.sort((x, y) => x.cloud - y.cloud || x.date.localeCompare(y.date));
    selection[ranked[0].date] = `selected (bin ${b})`;
    ranked.slice(1).forEach((d, k) => (selection[d.date] = `bin ${b}: clearer date ${ranked[0].date} (rank ${k + 2})`));
    if (ranked.length > 1 && replaced.length === 0) {
      failed_reads.push({ date: ranked[0].date, what: "B08", error: "RasterioIOError: Read failed" });
      replaced.push({ chosen: ranked[0].date, used: ranked[1].date });
      dates.push(ranked[1]);
    } else dates.push(ranked[0]);
  }
  dates.sort((x, y) => x.date.localeCompare(y.date));
  const stages = STAGES[variant];
  const total = WARM_MINUTES[variant] * 60;
  const weights = stages.map(() => 0.2 + rnd());
  const sum = weights.reduce((a, b) => a + b, 0);
  return {
    cell,
    variant,
    version,
    model: `mock-${variant}-model`,
    start,
    end,
    status: "done",
    candidates,
    n_images: dates.length, // fieldsr counts the chosen dates, also for the monthly variants
    dates,
    selection: Object.fromEntries(Object.entries(selection).sort(([x], [y]) => x.localeCompare(y))),
    ...(replaced.length ? { failed_reads, replaced } : {}),
    times_s: Object.fromEntries(stages.map((s, i) => [s, Math.round((weights[i] / sum) * total * 100) / 100])),
    n_fields: nFields,
    process_peak_rss_gb: Math.round((8 + rnd() * 12) * 100) / 100,
    bin_days: binDays,
  };
}

/** The images the model saw (the result's `n_images`): every chosen date, or one composite per month of them. */
function modelImages(variant: VariantId, log: RunLog): number {
  const dates = log.dates ?? [];
  return Math.max(1, MONTHLY[variant] ? new Set(dates.map((d) => d.date.slice(0, 7))).size : dates.length);
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** mulberry32: a small seeded PRNG, so a cell always gets the same fields. */
function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const areaHa = (ring: [number, number][]) => Math.round(ringAreaHa(ring) * 100) / 100;

/** How many of the layout's places are not a field: the variants see a few more or fewer fields. */
const EMPTY: Record<VariantId, number> = { fieldsr: 0.15, "sen2sr-da": 0.1, "tci-da": 0.22 };

/** A GRID x GRID layout of rectangles with road gaps; some left empty (not a field). */
export function fields(cell: string, ring: [number, number][], variant: VariantId = "fieldsr"): GeoJSON.Feature[] {
  const rnd = random(hash(cell));
  const [[x0, y0], , [x1, y1]] = ring;
  const sx = (x1 - x0) / GRID;
  const sy = (y1 - y0) / GRID;
  const r = (v: number) => Math.round(v * 1e6) / 1e6;
  const out: GeoJSON.Feature[] = [];
  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      if (rnd() < EMPTY[variant]) continue;
      const gap = 0.04 + rnd() * 0.06;
      // the outer row and column reach the cell's sides: cut there, like fieldsr's fields (`edges`: N, E, S, W)
      const [ax, ay] = [r(x0 + (i === 0 ? 0 : i + gap) * sx), r(y0 + (j === 0 ? 0 : j + gap) * sy)];
      const [bx, by] = [r(x0 + (i === GRID - 1 ? GRID : i + 1 - gap) * sx), r(y0 + (j === GRID - 1 ? GRID : j + 1 - gap) * sy)];
      const edges = (j === GRID - 1 ? "N" : "") + (i === GRID - 1 ? "E" : "") + (j === 0 ? "S" : "") + (i === 0 ? "W" : "");
      const poly: [number, number][] = [[ax, ay], [bx, ay], [bx, by], [ax, by], [ax, ay]];
      out.push({ type: "Feature", geometry: { type: "Polygon", coordinates: [poly] }, properties: { id: out.length + 1, area_ha: areaHa(poly), edges } });
    }
  }
  return out;
}
