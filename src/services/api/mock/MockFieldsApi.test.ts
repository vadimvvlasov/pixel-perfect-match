import { describe, expect, it } from "vitest";
import { contractSuite } from "../contract-suite";
import { AuthRequiredError, NetworkError, RateLimitError } from "../errors";
import { STAGES } from "../types";
import { cellOf, DEFAULT_VARIANT, MockFieldsApi, TIMELINE } from "./MockFieldsApi";

const clock = (start = Date.now()) => {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
};

contractSuite("MockFieldsApi", async (o) => {
  const c = clock();
  const api = new MockFieldsApi({ now: c.now, ...o });
  return {
    api,
    finish: async () => void c.advance(TIMELINE.at(-1)![0]),
    heartbeat: async (v, busy, figures, cpu) => api.setRunner(v, busy, figures, cpu),
    wait: async (ms) => void c.advance(ms),
  };
});

describe("MockFieldsApi", () => {
  const POINT = { lon: -93.58, lat: 42.03, date: "2025-07-15" };

  it("walks a job through the statuses on its clock", async () => {
    const c = clock();
    const api = new MockFieldsApi({ now: c.now });
    const { id } = await api.createJob(POINT);
    const seen = [];
    for (let i = 0; i < 10; i++, c.advance(1000)) seen.push((await api.getJob(id)).status);
    expect([...new Set(seen)]).toEqual(["queued", "locating", "running", "done"]);
  });

  it("a running job goes through the stages, each with its start and the seconds of the ones before", async () => {
    const c = clock();
    const api = new MockFieldsApi({ now: c.now });
    const { id } = await api.createJob(POINT);
    await api.getJob(id); // the runner takes it
    const seen: string[] = [];
    for (let i = 0; i < 20; i++, c.advance(500)) {
      const j = await api.getJob(id);
      if (j.stage && !seen.includes(j.stage)) {
        seen.push(j.stage);
        expect(Object.keys(j.stage_times ?? {})).toEqual(STAGES.slice(0, seen.length - 1));
        expect(new Date(j.stage_started_at!).getTime()).toBeLessThanOrEqual(c.now());
      }
    }
    expect(seen).toEqual([...STAGES]);
  });

  it("the same cell, variant and interval again reuse the stored result", async () => {
    const c = clock();
    const api = new MockFieldsApi({ now: c.now });
    const first = await api.createJob(POINT);
    c.advance(10_000);
    const again = await api.createJob({ ...POINT, lon: POINT.lon + 0.01 }); // same 0.1 degree cell
    c.advance(10_000);
    const [a, b] = [await api.getJob(first.id), await api.getJob(again.id)];
    expect(b.result_id).toBe(a.result_id);
    expect(b.message).toBe("already computed");
    expect(a.message).toMatch(/^\d+ fields$/);
  });

  it("another variant or interval is another result; the variants find a few more or fewer fields", async () => {
    const c = clock();
    const api = new MockFieldsApi({ now: c.now });
    expect((await api.createJob(POINT)).variant).toBe(DEFAULT_VARIANT);
    await api.createJob({ ...POINT, variant: "tci-da" });
    await api.createJob({ ...POINT, date: "2025-08-15" });
    c.advance(10_000);
    const results = await Promise.all([1, 2, 3].map(async (id) => api.getResult((await api.getJob(id)).result_id!)));
    expect(new Set(results.map((r) => r.id)).size).toBe(3);
    expect(results[0].n_fields).not.toBe(results[1].n_fields);
    expect(results[0]).toMatchObject({ variant: "fieldsr", model_version: "mock-fieldsr-v1", start_date: "2025-06-30", end_date: "2025-07-30" });
  });

  it("the run log is like the pipeline's {cell}.json", async () => {
    const c = clock();
    const api = new MockFieldsApi({ now: c.now });
    await api.createJob({ lon: POINT.lon, lat: POINT.lat, start: "2021-03-01", end: "2021-09-30", variant: "fieldsr" });
    await api.createJob({ lon: POINT.lon, lat: POINT.lat, start: "2021-03-01", end: "2021-09-30", variant: "sen2sr-da" });
    c.advance(10_000);
    const [fsr, da] = await Promise.all([1, 2].map(async (id) => (await api.getRunLog((await api.getJob(id)).result_id!))!));
    expect(fsr.candidates).toBeGreaterThan(fsr.dates!.length);
    expect(Object.keys(fsr.selection!)).toHaveLength(fsr.candidates!); // every candidate's decision, as fieldsr's
    const chosen = Object.keys(fsr.selection!).filter((d) => fsr.selection![d].startsWith("selected"));
    const insteadOf = new Map(fsr.replaced?.map((r) => [r.used, r.chosen]));
    expect(fsr.dates!.map((d) => insteadOf.get(d.date) ?? d.date).sort()).toEqual(chosen); // a failed read: the next of its bin
    expect(fsr.bin_days).toBe(7);
    expect(fsr.n_images).toBe(fsr.dates!.length); // fieldsr's run log counts the chosen dates
    expect(da.n_images).toBe(da.dates!.length);
    expect(Object.keys(da.times_s!)).toContain("enhance");
    expect(Object.keys(fsr.times_s!)).not.toContain("enhance");
    expect(Object.values(da.times_s!).reduce((a, b) => a + b, 0)).toBeCloseTo(600, -1); // ≈ 10 warm minutes
    const months = new Set(da.dates!.map((d) => d.date.slice(0, 7))).size; // the model saw monthly composites
    expect(await api.getResult((await api.getJob(2)).result_id!)).toMatchObject({ n_images: months });
    expect(await api.getResult((await api.getJob(1)).result_id!)).toMatchObject({ n_images: fsr.dates!.length });
  });

  it("the run log follows the job's bin", async () => {
    const c = clock();
    const api = new MockFieldsApi({ now: c.now });
    for (const bin_weeks of [0, 4]) await api.createJob({ lon: POINT.lon, lat: POINT.lat, start: "2021-03-01", end: "2021-09-30", bin_weeks });
    c.advance(10_000);
    const [every, monthly] = await Promise.all([1, 2].map(async (id) => (await api.getRunLog((await api.getJob(id)).result_id!))!));
    expect(every.bin_days).toBe(0);
    expect(monthly.bin_days).toBe(28);
    expect(every.dates!.length).toBeGreaterThan(monthly.dates!.length);
  });

  it("fields are deterministic and inside their cell", async () => {
    const c = clock();
    const one = new MockFieldsApi({ now: c.now });
    const two = new MockFieldsApi({ now: c.now });
    for (const api of [one, two]) await api.createJob(POINT);
    c.advance(10_000);
    const [fa, fb] = [await one.getFields((await one.getJob(1)).result_id!), await two.getFields((await two.getJob(1)).result_id!)];
    expect(fa).toEqual(fb);
    const [[x0, y0], , [x1, y1]] = cellOf(POINT.lon, POINT.lat).ring;
    for (const f of fa.features) {
      for (const [x, y] of (f.geometry as GeoJSON.Polygon).coordinates[0]) {
        expect(x).toBeGreaterThanOrEqual(x0);
        expect(x).toBeLessThanOrEqual(x1);
        expect(y).toBeGreaterThanOrEqual(y0);
        expect(y).toBeLessThanOrEqual(y1);
      }
      expect(f.properties?.area_ha).toBeGreaterThan(0);
    }
  });

  it("scenario no-scene: jobs end without a scene", async () => {
    const c = clock();
    const api = new MockFieldsApi({ now: c.now, scenario: "no-scene" });
    const { id } = await api.createJob(POINT);
    c.advance(10_000);
    expect(await api.getJob(id)).toMatchObject({ status: "no_scene", result_id: null, message: "no clear images in the interval" });
  });

  it("scenarios auth, rate-limited and flaky fail like the backend would", async () => {
    await expect(new MockFieldsApi({ scenario: "auth" }).me()).rejects.toBeInstanceOf(AuthRequiredError);
    await expect(new MockFieldsApi({ scenario: "rate-limited" }).createJob(POINT)).rejects.toBeInstanceOf(RateLimitError);
    const flaky = new MockFieldsApi({ scenario: "flaky" });
    const outcomes = await Promise.all(Array.from({ length: 8 }, () => flaky.me().then(() => "ok", (e) => e)));
    expect(outcomes.filter((o) => o instanceof NetworkError)).toHaveLength(2);
  });

  it("scenario tester: two weeks of access, one job at a time and five per 24 hours", async () => {
    const c = clock();
    const api = new MockFieldsApi({ now: c.now, scenario: "tester" });
    expect(await api.me()).toMatchObject({ role: "tester", expires_at: new Date(c.now() + 14 * 86_400_000).toISOString(), max_active_jobs: 1, max_jobs_per_day: 5, jobs_today: 0 });
    await api.createJob(POINT);
    await expect(api.createJob(POINT)).rejects.toThrow("at most 1 jobs in progress per user");
    for (let i = 0; i < 4; i++) {
      c.advance(10_000);
      await api.createJob(POINT);
    }
    c.advance(10_000);
    expect((await api.me()).jobs_today).toBe(5);
    await expect(api.createJob(POINT)).rejects.toThrow("at most 5 jobs per 24 hours per user");
    c.advance(86_400_000); // a day later the old jobs no longer count
    expect((await api.me()).jobs_today).toBe(0);
    await api.createJob(POINT);
  });

  it("scenario runner-offline: every variant is unavailable, jobs wait until it is back; by default it serves all", async () => {
    const c = clock();
    const offline = new MockFieldsApi({ now: c.now, scenario: "runner-offline" });
    const catalog = await offline.variants();
    expect(catalog.runner_seen_at).toBeNull();
    for (const v of catalog.variants) expect(v).toMatchObject({ available: false, unavailable_reason: "runner offline", version: null });
    const { id } = await offline.createJob(POINT);
    c.advance(10_000);
    expect((await offline.getJob(id)).status).toBe("queued");
    offline.setRunner(["fieldsr"]); // back, but not for every variant
    const other = await offline.createJob({ ...POINT, variant: "tci-da" });
    c.advance(10_000);
    expect((await offline.getJob(id)).status).toBe("done");
    expect((await offline.getJob(other.id)).status).toBe("queued");
    const online = await new MockFieldsApi().variants();
    expect(online.variants.every((v) => v.available)).toBe(true);
    expect(online.variants.find((v) => v.default)?.id).toBe(DEFAULT_VARIANT);
  });

  it("scenario expired: every call says the access has ended", async () => {
    const api = new MockFieldsApi({ scenario: "expired" });
    await expect(api.me()).rejects.toThrow(new AuthRequiredError("access expired", 403));
    await expect(api.listJobs()).rejects.toBeInstanceOf(AuthRequiredError);
  });

  it("the download link carries the GeoJSON", async () => {
    const c = clock();
    const api = new MockFieldsApi({ now: c.now });
    await api.createJob(POINT);
    c.advance(10_000);
    const { result_id } = await api.getJob(1);
    const url = api.downloadUrl(result_id!);
    expect(url.startsWith("data:application/geo+json,")).toBe(true);
    expect(JSON.parse(decodeURIComponent(url.split(",").slice(1).join(","))).features.length).toBeGreaterThan(0);
  });

  it("knows a few places by name, like the geocoder", async () => {
    const api = new MockFieldsApi({ latencyMs: 0 });
    expect((await api.places("ame")).map((p) => p.name)).toEqual(["Ames"]);
    expect((await api.places("КРАСНО"))[0]).toMatchObject({ name: "Краснодар", detail: "Краснодарский край, Россия" });
    expect(await api.places("atlantis")).toEqual([]);
    expect(await api.places(" ")).toEqual([]);
  });
});
