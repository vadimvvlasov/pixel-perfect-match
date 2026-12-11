import { describe, expect, it } from "vitest";
import { AuthRequiredError, NotFoundError, RateLimitError, ValidationError } from "../errors";
import type { LeadRequest } from "../types";
import { MockFieldsApi } from "./MockFieldsApi";

const LEAD: LeadRequest = {
  name: "Анна",
  email: "anna@example.com",
  company: null,
  region: "42.03000, -93.58000 — Айова",
  lon: -93.58,
  lat: 42.03,
  season: "2025",
  purpose: "monitoring",
  comment: null,
};

describe("MockFieldsApi guest scenario", () => {
  it("has a guest identity and six public cells with three methods each", async () => {
    const api = new MockFieldsApi({ scenario: "guest" });
    expect(await api.me()).toMatchObject({ role: "guest", email: "", max_active_jobs: 0, max_jobs_per_day: 0 });
    const cells = await api.catalog();
    expect(cells).toHaveLength(6);
    expect(cells.every((c) => c.results === 3)).toBe(true);
    expect(await api.listResults([-180, -90, 180, 90])).toHaveLength(18);
    expect(await api.cellResults(cells[0].cell)).toHaveLength(3);
    expect((await api.getFields(cells[0].result_id)).features.length).toBeGreaterThan(0);
    await expect(api.getResult(999)).rejects.toBeInstanceOf(NotFoundError);
    await expect(api.getFields(999)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("rejects every job, history, run-log, deletion and download call", async () => {
    const api = new MockFieldsApi({ scenario: "guest" });
    const id = (await api.catalog())[0].result_id;
    const calls: (() => Promise<unknown>)[] = [
      () => api.createJob({ lon: -93.58, lat: 42.03, date: "2025-07-15" }),
      () => api.listJobs(),
      () => api.getJob(1),
      () => api.hideJobs([1]),
      () => api.restoreJobs([1]),
      () => api.cancelJob(1),
      () => api.getRunLog(id),
      () => api.deleteResults({ ids: [id] }),
      () => api.restoreResults([id]),
    ];
    for (const call of calls) await expect(call()).rejects.toBeInstanceOf(AuthRequiredError);
    expect(() => api.downloadUrl(id)).toThrow(AuthRequiredError);
  });

  it("accepts a lead, validates it, and allows three per day", async () => {
    const api = new MockFieldsApi({ scenario: "guest" });
    await expect(api.createLead({ ...LEAD, email: "bad" })).rejects.toMatchObject({ field: "email" });
    await api.createLead(LEAD);
    await api.createLead(LEAD);
    await api.createLead(LEAD);
    await expect(api.createLead(LEAD)).rejects.toBeInstanceOf(RateLimitError);
  });

  it("rejects comments longer than 1000 characters at the service boundary", async () => {
    const api = new MockFieldsApi();
    await expect(api.createLead({ ...LEAD, comment: "x".repeat(1001) })).rejects.toBeInstanceOf(ValidationError);
    await expect(api.createLead({ ...LEAD, comment: "x".repeat(1000) })).resolves.toBeUndefined();
  });

  it("the rate-limited scenario rejects a valid lead", async () => {
    await expect(new MockFieldsApi({ scenario: "rate-limited" }).createLead(LEAD)).rejects.toBeInstanceOf(RateLimitError);
  });
});
