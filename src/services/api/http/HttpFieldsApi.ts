import { ApiError, AuthRequiredError, errorFor, NetworkError, NotFoundError, ValidationError } from "../errors";
import type { FieldsApi } from "../FieldsApi";
import { REGIONS_URL, type RegionsFile } from "@/lib/regions";
import type { AppVersion, Bbox, CatalogCell, Download, Job, JobRequest, LeadRequest, Me, Place, ResultMeta, RunLog, VariantCatalog, VariantId } from "../types";

/** The public Photon geocoder (komoot, OpenStreetMap data): towns and villages by name, no key. */
export const PHOTON_URL = "https://photon.komoot.io/api/";
const PLACE_TAGS = ["place:city", "place:town", "place:village"];
/** Half the side of the box shown around a place without an extent, in degrees (~5 km). */
const AROUND = 0.05;

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: { name?: string; state?: string; country?: string; extent?: [number, number, number, number] };
}

/** Photon's answer as places; its `extent` is [west, north, east, south]. */
export function photonPlaces(body: { features?: PhotonFeature[] }): Place[] {
  return (body.features ?? []).flatMap(({ geometry, properties: p }) => {
    if (!p.name) return [];
    const [lon, lat] = geometry.coordinates;
    const bbox: Bbox = p.extent ? [p.extent[0], p.extent[3], p.extent[2], p.extent[1]] : [lon - AROUND, lat - AROUND, lon + AROUND, lat + AROUND];
    return [{ name: p.name, detail: [p.state, p.country].filter(Boolean).join(", "), lon, lat, bbox }];
  });
}

/** The Worker's API on the same origin (the session cookie goes along). The only place that calls `fetch`. */
export class HttpFieldsApi implements FieldsApi {
  constructor(
    private readonly base = "",
    private readonly fetchImpl: typeof fetch = (...a) => fetch(...a),
    private readonly photonUrl = PHOTON_URL,
  ) {}

  private async call<T>(path: string, init?: RequestInit, emptyOk = false): Promise<T> {
    let res: Response;
    try {
      res = await this.fetchImpl(this.base + path, { ...init, headers: { "content-type": "application/json" }, credentials: "same-origin" });
    } catch {
      throw new NetworkError();
    }
    const json = (res.headers.get("content-type") ?? "").includes("json");
    if (emptyOk && res.ok && !json) return undefined as T; // POST /api/leads answers 201 without a body
    if (!json && res.ok) throw new AuthRequiredError("нет доступа: войдите заново", res.status); // a login page
    if (!res.ok) {
      const body = json ? await res.json().catch(() => ({})) : {};
      if (res.status === 400 && typeof body.field === "string") throw new ValidationError(typeof body.error === "string" ? body.error : "Invalid request", 400, body.field);
      throw errorFor(res.status, typeof body.error === "string" ? body.error : `${res.status} ${res.statusText}`.trim());
    }
    try {
      const text = await res.text();
      if (emptyOk && !text) return undefined as T;
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("сервер ответил не JSON", res.status);
    }
  }

  me = () => this.call<Me>("/api/me");
  version = () => this.call<AppVersion>("/api/version");
  variants = () => this.call<VariantCatalog>("/api/variants");
  createLead = (lead: LeadRequest) => this.call<void>("/api/leads", { method: "POST", body: JSON.stringify(lead) }, true);
  createJob = (r: JobRequest) => this.call<Job>("/api/jobs", { method: "POST", body: JSON.stringify(r) });
  listJobs = () => this.call<Job[]>("/api/jobs");
  getJob = (id: number) => this.call<Job>(`/api/jobs/${id}`);
  hideJobs = async (ids: number[]) =>
    (await this.call<{ hidden: number[] }>("/api/jobs/hide", { method: "POST", body: JSON.stringify({ ids }) })).hidden;
  restoreJobs = async (ids: number[]) =>
    (await this.call<{ restored: number[] }>("/api/jobs/restore", { method: "POST", body: JSON.stringify({ ids }) })).restored;
  cancelJob = (id: number) => this.call<Job>(`/api/jobs/${id}/cancel`, { method: "POST" });
  listResults = (b: Bbox, variant?: VariantId) => this.call<ResultMeta[]>(`/api/results?bbox=${b.join(",")}${variant ? `&variant=${variant}` : ""}`);
  catalog = () => this.call<CatalogCell[]>("/api/catalog");
  regions = () => this.call<RegionsFile>(REGIONS_URL);
  places = async (query: string, signal?: AbortSignal): Promise<Place[]> => {
    const params = new URLSearchParams({ q: query, limit: "5" });
    for (const tag of PLACE_TAGS) params.append("osm_tag", tag);
    let res: Response;
    try {
      // another origin: no session cookie, no referrer (the page's URL)
      res = await this.fetchImpl(`${this.photonUrl}?${params}`, { credentials: "omit", referrerPolicy: "no-referrer", signal });
    } catch (e) {
      if (signal?.aborted) throw e;
      throw new NetworkError();
    }
    if (!res.ok) throw new NetworkError(`поиск городов: ${res.status}`);
    return photonPlaces(await res.json().catch(() => ({})));
  };
  cellResults = (cell: string) => this.call<ResultMeta[]>(`/api/cells/${encodeURIComponent(cell)}/results`);
  getResult = (id: number) => this.call<ResultMeta>(`/api/results/${id}`);
  getFields = (id: number) => this.call<GeoJSON.FeatureCollection>(`/api/results/${id}/fields.geojson`);
  getRunLog = (id: number) =>
    this.call<RunLog>(`/api/results/${id}/run`).catch((e) => {
      if (e instanceof NotFoundError) return null; // a v1 result has none
      throw e;
    });
  deleteResults = async (selection: { ids?: number[]; cells?: string[] }) =>
    (await this.call<{ deleted: number[] }>("/api/results/delete", { method: "POST", body: JSON.stringify(selection) })).deleted;
  restoreResults = async (ids: number[]) =>
    (await this.call<{ restored: number[] }>("/api/results/restore", { method: "POST", body: JSON.stringify({ ids }) })).restored;
  downloadUrl = (id: number, format: Download = "geojson") =>
    `${this.base}/api/results/${id}/fields.${format}${format === "geojson" ? "?download=1" : ""}`; // the others always download
}
