import { describe, expect, it, vi } from "vitest";
import { ApiError, AuthRequiredError, ConflictError, NetworkError, NotFoundError, RateLimitError, ValidationError } from "../errors";
import { HttpFieldsApi, PHOTON_URL } from "./HttpFieldsApi";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const apiAnswering = (res: Response | (() => never)) => {
  const fetchImpl = vi.fn(async () => (typeof res === "function" ? res() : res));
  return { api: new HttpFieldsApi("", fetchImpl as unknown as typeof fetch), fetchImpl };
};

describe("HttpFieldsApi", () => {
  it("calls the contract's paths on the same origin", async () => {
    const { api, fetchImpl } = apiAnswering(json({ id: 1 }, 201));
    await api.createJob({ lon: -93.6, lat: 42, start: "2021-03-01", end: "2021-09-30" });
    const [path, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(path).toBe("/api/jobs");
    expect(init).toMatchObject({ method: "POST", credentials: "same-origin" });
    expect(JSON.parse(String(init.body))).toEqual({ lon: -93.6, lat: 42, start: "2021-03-01", end: "2021-09-30" });

    const calls: string[] = [];
    const recording = new HttpFieldsApi("", (async (p: string) => (calls.push(p), json([]))) as unknown as typeof fetch);
    await recording.me();
    await recording.listJobs();
    await recording.getJob(7);
    await recording.listResults([-94, 41, -93, 42]);
    await recording.getResult(9);
    await recording.getFields(9);
    await recording.listResults([-94, 41, -93, 42], "sen2sr-da");
    await recording.getRunLog(9);
    await recording.cellResults("15TUF_6_9");
    await recording.catalog();
    await recording.regions();
    expect(calls).toEqual([
      "/api/me",
      "/api/jobs",
      "/api/jobs/7",
      "/api/results?bbox=-94,41,-93,42",
      "/api/results/9",
      "/api/results/9/fields.geojson",
      "/api/results?bbox=-94,41,-93,42&variant=sen2sr-da",
      "/api/results/9/run",
      "/api/cells/15TUF_6_9/results",
      "/api/catalog",
      "/regions.json", // a static file behind the same session
    ]);
    expect(recording.downloadUrl(9)).toBe("/api/results/9/fields.geojson?download=1");
  });

  it("posts a lead and accepts an empty 201 answer", async () => {
    const { api, fetchImpl } = apiAnswering(new Response(null, { status: 201 }));
    const lead = { name: "Анна", email: "anna@example.com", company: null, region: "Айова", lon: -93.58, lat: 42.03, season: "2025", purpose: "monitoring", comment: null } as const;
    await api.createLead(lead);
    const [path, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(path).toBe("/api/leads");
    expect(init).toMatchObject({ method: "POST", credentials: "same-origin" });
    expect(JSON.parse(String(init.body))).toEqual(lead);
  });

  it("preserves the validation field returned with a lead error", async () => {
    const { api } = apiAnswering(json({ error: "Email is invalid", field: "email" }, 400));
    const lead = { name: "Анна", email: "anna@example.com", company: null, region: null, lon: null, lat: null, season: null, purpose: "monitoring", comment: null } as const;
    await expect(api.createLead(lead)).rejects.toMatchObject({ field: "email", message: "Email is invalid", status: 400 });
  });

  it("returns the JSON body (GeoJSON too)", async () => {
    expect(await apiAnswering(json({ email: "a@b.co" })).api.me()).toEqual({ email: "a@b.co" });
    const geo = new Response('{"type":"FeatureCollection","features":[]}', { headers: { "content-type": "application/geo+json" } });
    expect(await apiAnswering(geo).api.getFields(1)).toEqual({ type: "FeatureCollection", features: [] });
  });

  it.each([
    [400, ValidationError],
    [403, AuthRequiredError],
    [404, NotFoundError],
    [409, ConflictError],
    [429, RateLimitError],
    [500, ApiError],
  ])("maps %i to %o with the server's message", async (status, kind) => {
    const err = await apiAnswering(json({ error: "at most 3 jobs in progress per user" }, status)).api.me().catch((e) => e);
    expect(err).toBeInstanceOf(kind);
    expect(err).toMatchObject({ status, message: "at most 3 jobs in progress per user" });
  });

  it("a result without a run log is null; other failures stay errors", async () => {
    expect(await apiAnswering(json({ error: "no run log" }, 404)).api.getRunLog(9)).toBeNull();
    await expect(apiAnswering(json({ error: "forbidden" }, 403)).api.getRunLog(9)).rejects.toBeInstanceOf(AuthRequiredError);
  });

    it("a login page instead of JSON means the session is gone", async () => {
    const page = new Response("<!doctype html><form>", { headers: { "content-type": "text/html" } });
    await expect(apiAnswering(page).api.listJobs()).rejects.toBeInstanceOf(AuthRequiredError);
  });

  it("an HTML error page keeps its status", async () => {
    const err = await apiAnswering(new Response("<html>bad gateway", { status: 502, statusText: "Bad Gateway", headers: { "content-type": "text/html" } }))
      .api.me()
      .catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 502, message: "502 Bad Gateway" });
  });

  it("a request that never reaches the server is a NetworkError", async () => {
    const err = await apiAnswering(() => {
      throw new TypeError("Failed to fetch");
    })
      .api.me()
      .catch((e) => e);
    expect(err).toBeInstanceOf(NetworkError);
    expect(err.status).toBe(0);
  });

  describe("places (Photon)", () => {
    const AMES = {
      type: "Feature",
      geometry: { type: "Point", coordinates: [-93.62, 42.03] },
      properties: { name: "Ames", state: "Iowa", country: "United States", osm_value: "city", extent: [-93.7, 42.08, -93.56, 41.98] },
    };
    const VILLAGE = { type: "Feature", geometry: { type: "Point", coordinates: [10, 50] }, properties: { name: "Dorf", country: "Deutschland" } };

    it("asks Photon for towns and villages without the cookie or the referrer", async () => {
      const { api, fetchImpl } = apiAnswering(json({ type: "FeatureCollection", features: [] }));
      await api.places("des moines");
      const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
      const u = new URL(url);
      expect(u.origin + u.pathname).toBe(PHOTON_URL);
      expect(u.searchParams.get("q")).toBe("des moines");
      expect(u.searchParams.get("limit")).toBe("5");
      expect(u.searchParams.getAll("osm_tag")).toEqual(["place:city", "place:town", "place:village"]);
      expect(init).toMatchObject({ credentials: "omit", referrerPolicy: "no-referrer" });
      expect(init.headers).toBeUndefined();
    });

    it("turns the features into places; the extent [w, n, e, s] into a bbox, or a box around the point", async () => {
      const { api } = apiAnswering(json({ type: "FeatureCollection", features: [AMES, VILLAGE, { ...VILLAGE, properties: {} }] }));
      expect(await api.places("a")).toEqual([
        { name: "Ames", detail: "Iowa, United States", lon: -93.62, lat: 42.03, bbox: [-93.7, 41.98, -93.56, 42.08] },
        { name: "Dorf", detail: "Deutschland", lon: 10, lat: 50, bbox: [9.95, 49.95, 10.05, 50.05] },
      ]);
    });

    it("a failure is a NetworkError, an abort stays an abort", async () => {
      await expect(apiAnswering(json({}, 503)).api.places("x")).rejects.toBeInstanceOf(NetworkError);
      await expect(
        apiAnswering(() => {
          throw new TypeError("offline");
        }).api.places("x"),
      ).rejects.toBeInstanceOf(NetworkError);
      const ctl = new AbortController();
      ctl.abort();
      const abort = new DOMException("aborted", "AbortError");
      await expect(
        apiAnswering(() => {
          throw abort;
        }).api.places("x", ctl.signal),
      ).rejects.toBe(abort);
    });
  });
});
