// The API's data, as openapi.yaml (repository root) describes it. Only what the UI uses.

export type JobStatus = "queued" | "locating" | "waiting_gpu" | "running" | "done" | "failed" | "no_scene" | "cancelled";

/** Statuses after which a job never changes; any other can be cancelled. */
export const FINISHED: readonly JobStatus[] = ["done", "failed", "no_scene", "cancelled"];
/** Finished without a result: the person may hide such a job from «Мои расчёты» (`FieldsApi.hideJobs`). */
export const HIDEABLE: readonly JobStatus[] = ["failed", "no_scene", "cancelled"];

/** The inference variants of `fieldsr pipeline`; jobs and results from before variants are `fieldsr`. */
export const VARIANTS = ["fieldsr", "sen2sr-da", "tci-da"] as const;
export type VariantId = (typeof VARIANTS)[number];

/** Why a variant cannot be computed now (GET /api/variants); the UI translates it. */
export type UnavailableReason = "runner offline" | "not served by the runner";

/** A variant of the catalog, with what the runner serves now. */
export interface VariantInfo {
  id: VariantId;
  title: string; // "SEN2SR → Delineate Anything"
  description: string; // one or two sentences, Russian
  /** The backend's default: exactly one variant has it. */
  default: boolean;
  /** The runner is online and serves it; a job of an unavailable variant still waits in the queue. */
  available: boolean;
  unavailable_reason: UnavailableReason | null;
  /** The result version with the config's bin, as the runner reported it; null until it has. */
  version: string | null;
  /** Available, but a run would now wait for GPU memory something else holds (up to 5 minutes old). */
  gpu_busy: boolean;
  /** fieldsr's measurements of `version`; null: not measured (or the runner sends none). */
  figures: Figures | null;
  /** fieldsr's measurements of the variant's CPU config (not run here): the price without a GPU; null: none. */
  cpu_figures: Figures | null;
}

/** fieldsr's measurements of one version of a variant (its catalogue, T57). A kind not measured is null. */
export interface Figures {
  version: string;
  /** On fieldsr's season cells (`cells`) against the teacher: S (higher is better); shares of fields cut, missed. */
  quality: { S: number; cut: number; missed: number; cells: number; date: string } | null;
  /** One cell (`cell`) from `start` to `end` on the runner's machine (x99), the imagery cache filled / empty. */
  time_x99: { cold_s: number; warm_s: number; cell: string; start: string; end: string; date: string } | null;
  /** An estimate of one such cell on one AWS instance, USD (from the x99 times, no AWS run); `seconds` its time there. */
  cost_aws: { instance: string; seconds?: number; on_demand_usd: number; spot_usd: number; prices_date: string } | null;
}

/** GET /api/variants: every variant in a fixed order, built from the runner's heartbeat. */
export interface VariantCatalog {
  /** The runner's last heartbeat (ISO timestamp); null: never. */
  runner_seen_at: string | null;
  variants: VariantInfo[];
}

export interface Job {
  id: number;
  lon: number;
  lat: number;
  date: string; // YYYY-MM-DD: the date asked for (one date), else = start_date
  start_date: string; // the interval searched; one date: date ± 15 days, cut to 2017-01-01 .. today
  end_date: string;
  variant: VariantId;
  /** Weeks per bin of the pipeline (0: every clear date); null: fieldsr's default. Absent from an older Worker. */
  bin_weeks?: number | null;
  status: JobStatus;
  message: string | null;
  cell: string | null;
  scene_date: string | null; // the one scene of the v1 runner; null for the pipeline
  result_id: number | null;
  /**
   * The stage the runner is in: fieldsr's `fetch`, `predict`, `finish`, then the runner's `upload` (STAGES); another
   * name is shown as it is. Null before, between and after them; absent from an older Worker, null with an older runner.
   */
  stage?: string | null;
  /** When `stage` began (ISO). */
  stage_started_at?: string | null;
  /** Seconds of the stages finished so far; kept after the job ends. */
  stage_times?: Record<string, number> | null;
  created_at: string;
  /** A queued job: how many jobs of everyone, queued or in progress, came before it; null once taken; absent from an older Worker. */
  queue_ahead?: number | null;
}

/** The stages of a job in their order, as the pipeline runner reports them. */
export const STAGES = ["fetch", "predict", "finish", "upload"] as const;

/**
 * An interval (YYYY-MM-DD, 2017-01-01 .. today, start <= end, at most 366 days), or one date that the backend
 * widens to date ± 15 days. Without `variant` the backend's default; without `bin_weeks` (0 .. MAX_BIN_WEEKS)
 * fieldsr's default bin.
 */
export type JobRequest = { lon: number; lat: number; variant?: VariantId; bin_weeks?: number | null } & ({ start: string; end: string } | { date: string });

/** The largest `bin_weeks` the backend takes (a year). */
export const MAX_BIN_WEEKS = 52;

/** A computed cell: one scene (v1: `scene_date`), or all images of an interval (pipeline: `start_date`, `n_images`). */
export interface ResultMeta {
  id: number;
  cell: string;
  variant: VariantId;
  scene_date: string | null;
  start_date: string | null;
  end_date: string | null;
  n_images: number | null;
  model_version: string; // the result version, e.g. "a3d3a5600f80"
  cell_geom: GeoJSON.Polygon;
  n_fields: number | null;
  /** Downloads besides the GeoJSON; none on v1 results and those of a runner from before files (and older Workers). */
  formats?: FileFormat[];
}

/** GET /api/catalog: one computed cell (the UI finds its region in regions.json by the centre of its bbox). */
export interface CatalogCell {
  cell: string;
  /** The newest complete result of the cell. */
  result_id: number;
  /** Complete results of the cell, of every variant and interval. */
  results: number;
  /** The end of the newest result's interval (or its scene date). */
  end_date: string | null;
  bbox: Bbox;
}

/** A file of a result besides its GeoJSON: fieldsr's GeoParquet (fiboa, every column) or a GeoPackage made from it. */
export type FileFormat = "parquet" | "gpkg";
/** What a result can be downloaded as. */
export type Download = "geojson" | FileFormat;

/** GET /api/results/:id/run: the pipeline's {cell}.json without the config and the traceback. */
export interface RunLog {
  cell: string;
  variant: VariantId;
  version: string;
  model?: string;
  start: string;
  end: string;
  status: "done" | "no_images" | "failed";
  candidates?: number; // scenes found in the interval
  n_images?: number; // the chosen dates, as fieldsr counts them (the result's n_images: what the model saw)
  dates?: { date: string; valid?: number; cloud?: number; items?: string[] }[]; // the chosen dates; fractions 0..1
  /** fieldsr's decision on every candidate date: date -> "selected (bin 3)", "cloud 0.412 >= 0.05", ... */
  selection?: Record<string, string>;
  /** Reads that failed after the retries; a failed SCL read drops the date from the choice. */
  failed_reads?: { date: string; what?: string; error?: string }[];
  /** Chosen dates whose read failed and the next date of their bin used instead (null: the bin was dropped). */
  replaced?: { chosen: string; used: string | null }[];
  /** Days per bin (0: every clear date); from the runner, absent from older logs. */
  bin_days?: number;
  times_s?: Partial<Record<RunStage, number>>; // seconds per stage
  n_fields?: number | null;
  process_peak_rss_gb?: number | null;
}

export type RunStage =
  | "search" | "select" | "download" | "cloud" | "images" | "enhance" | "encode" | "model"
  | "fuse" | "instances" | "postprocess" | "write";

/** What the person's access key allows; people signed in without a key are members. */
export type Role = "owner" | "member" | "tester" | "guest";
export const ROLES: readonly Role[] = ["owner", "member", "tester", "guest"];

/** POST /api/leads: a request for access from the demo. */
export interface LeadRequest {
  name: string;
  email: string;
  company: string | null;
  /** Free text, prefilled "lat, lon — Region" from the selected point. */
  region: string | null;
  lon: number | null;
  lat: number | null;
  season: string | null;
  purpose: "monitoring" | "insurance" | "cadastre" | "research" | "other";
  comment: string | null;
}

/** GET /api/version: what is deployed (the UI and the Worker are one deployment); each null when unknown. */
export interface AppVersion {
  /** The git commit `make deploy` deployed (short SHA). */
  commit: string | null;
  /** Cloudflare's id of the running Worker version. */
  worker_version: string | null;
  /** When that version was uploaded (ISO). */
  deployed_at: string | null;
}

/** GET /api/me: who is signed in and their job limits. */
export interface Me {
  email: string;
  role: Role;
  /** When a tester's access ends (ISO timestamp); null: no end. */
  expires_at: string | null;
  max_active_jobs: number;
  /** null: no daily limit (the owner). */
  max_jobs_per_day: number | null;
  /** Jobs created in the last 24 hours, whatever their status. */
  jobs_today: number;
}

/** [minx, miny, maxx, maxy] in degrees. */
export type Bbox = [number, number, number, number];

/** A town or village found by name (`FieldsApi.places`). */
export interface Place {
  name: string;
  /** Where it is: state and country, e.g. "Iowa, United States". */
  detail: string;
  lon: number;
  lat: number;
  /** What the map shows when it is chosen: the place's extent, or a few km around it. */
  bbox: Bbox;
}
