import type { RegionsFile } from "@/lib/regions";
import type { AppVersion, Bbox, CatalogCell, Download, Job, JobRequest, LeadRequest, Me, Place, ResultMeta, RunLog, VariantCatalog, VariantId } from "./types";

/**
 * Everything the UI asks of the backend. `HttpFieldsApi` talks to the Worker; `MockFieldsApi` implements the same
 * interface so the UI runs without a backend. Methods reject with the errors of `errors.ts`.
 */
export interface FieldsApi {
  me(): Promise<Me>;
  /** What is deployed: the account menu shows it; null fields when unknown (dev, a deploy without `make deploy`). */
  version(): Promise<AppVersion>;
  /** The variant catalog: which variants there are, the default, and which the runner serves now. */
  variants(): Promise<VariantCatalog>;
  /** A guest (or anyone) asks for access; 201 on success; RateLimitError past 3 a day from one address. */
  createLead(lead: LeadRequest): Promise<void>;
  createJob(request: JobRequest): Promise<Job>;
  /** The signed-in person's last 20 jobs, newest first, without the ones they hid. */
  listJobs(): Promise<Job[]>;
  /**
   * The person hides their own jobs that ended without a result (`failed`, `no_scene`, `cancelled`) from «Мои
   * расчёты»; the ids hidden now (others are left out). `getJob` still finds them; they count for the day.
   */
  hideJobs(ids: number[]): Promise<number[]>;
  /** Hidden jobs are back in the history (the toast's «Вернуть»); the ids restored now. */
  restoreJobs(ids: number[]): Promise<number[]>;
  getJob(id: number): Promise<Job>;
  /**
   * Cancel a job that has not finished: it is `cancelled` at once (the runner stops its run within a minute or two).
   * A finished job is a ConflictError, someone else's a NotFoundError.
   */
  cancelJob(id: number): Promise<Job>;
  /** Computed cells in the box: the dashed overview on the map; optionally of one variant. */
  listResults(bbox: Bbox, variant?: VariantId): Promise<ResultMeta[]>;
  /** Every computed cell (at most 5000), by cell id: the catalogue. */
  catalog(): Promise<CatalogCell[]>;
  /** The regions of the catalogue and the estimate (static `regions.json`, served behind the same session). */
  regions(): Promise<RegionsFile>;
  /**
   * Towns and villages by name, at most 5: not the Worker but the public Photon geocoder (komoot, OpenStreetMap).
   * Only the typed text leaves the browser: no cookie, no referrer. A failure is a NetworkError.
   */
  places(query: string, signal?: AbortSignal): Promise<Place[]>;
  /** Every complete result of a cell, the newest first (at most 50): what a result can be compared with. */
  cellResults(cell: string): Promise<ResultMeta[]>;
  getResult(id: number): Promise<ResultMeta>;
  getFields(id: number): Promise<GeoJSON.FeatureCollection>;
  /** The run log of a pipeline result; null when it has none (a v1 result) or there is no such result. */
  getRunLog(resultId: number): Promise<RunLog | null>;
  /**
   * The owner deletes results: by id, or every result of some cells (the catalogue's selection). They are hidden at
   * once everywhere (also the jobs that brought them, from «Мои расчёты»), restorable for 30 days. The ids deleted
   * now. Anyone else: AuthRequiredError (403).
   */
  deleteResults(selection: { ids?: number[]; cells?: string[] }): Promise<number[]>;
  /** The owner brings deleted results back (the toast's «Вернуть»); the ids restored now. */
  restoreResults(ids: number[]): Promise<number[]>;
  /** A link that downloads the result as GeoJSON, or as one of its `formats`. */
  downloadUrl(id: number, format?: Download): string;
}
