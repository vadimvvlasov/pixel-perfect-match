import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { maps, markers } from "./test/fake-maplibre";

vi.mock("maplibre-gl", () => import("./test/fake-maplibre"));
vi.mock("maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url", () => ({ default: "worker.js" }));
const webgl = vi.hoisted(() => ({ ok: true }));
vi.mock("./lib/webgl", () => ({ hasWebGL: () => webgl.ok }));

const { App } = await import("./App");

type Route = (init?: RequestInit) => unknown;
let routes: Record<string, Route>;
let calls: { path: string; init?: RequestInit }[];

beforeEach(() => {
  webgl.ok = true;
  maps.length = 0;
  markers.length = 0;
  calls = [];
  routes = {
    "GET /api/me": () => ({ email: "you@example.com", role: "member", expires_at: null, max_active_jobs: 3, max_jobs_per_day: 20, jobs_today: 0 }),
    "GET /api/jobs": () => [],
    "GET /api/results": () => [],
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path: string, init?: RequestInit) => {
      calls.push({ path, init });
      const key = `${init?.method ?? "GET"} ${path.split("?")[0]}`;
      const route = routes[key];
      if (!route) return new Response(JSON.stringify({ error: "not found" }), { status: 404 });
      const out = route(init);
      if (out instanceof Response) return out;
      return new Response(JSON.stringify(out), { status: 200, headers: { "content-type": "application/json" } });
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
});

const job = (over: Record<string, unknown>) => ({
  id: 5,
  lon: -94.2,
  lat: 42.5,
  date: "2026-11-18",
  status: "running",
  message: null,
  cell: "15TUH_9_9",
  scene_date: "2026-11-16",
  result_id: null,
  created_at: "2026-11-18T14:23:58Z",
  ...over,
});
const polls = () => calls.filter((c) => c.path === "/api/jobs/5").length;

const pointInput = () => screen.getByPlaceholderText(/кликните по карте/);

describe("App", () => {
  it("shows the signed-in user in the account menu", async () => {
    render(<App />);
    await userEvent.click(await screen.findByTitle("you@example.com"));
    expect(await screen.findByTestId("user-email")).toHaveTextContent("you@example.com");
    expect(screen.queryByTestId("app-version")).toBeNull(); // the version is unknown (here: /api/version answers 404)
  });

  it("the account menu says which version is deployed, asked for when it opens", async () => {
    routes["GET /api/version"] = () => ({ commit: "fd400f4a", worker_version: "9a511902-0000", deployed_at: "2026-12-02T12:00:00Z" });
    render(<App />);
    const menu = await screen.findByTitle("you@example.com");
    expect(calls.some((c) => c.path === "/api/version")).toBe(false);
    await userEvent.click(menu);
    expect(await screen.findByTestId("app-version")).toHaveTextContent("Версия fd400f4a · 2 декабря 2026 г.");
  });

  it("says so when the API does not let the user in", async () => {
    vi.mocked(fetch).mockImplementation(async (path) =>
      String(path).startsWith("/api/me") ? new Response("{}", { status: 403 }) : new Response("[]", { status: 200 }),
    );
    render(<App />);
    expect(await screen.findByText(/Нет доступа/)).toBeInTheDocument();
  });

  it("pasting coordinates places the point and flies there", async () => {
    render(<App />);
    const button = screen.getByRole("button", { name: "Найти поля" });
    expect(button).toBeDisabled();
    fireEvent.paste(pointInput(), { clipboardData: { getData: () => "POINT(-90.7765 44.9128)" } });
    expect(pointInput()).toHaveValue("44.91280, -90.77650");
    expect(markers.at(-1)?.lngLat).toEqual([-90.7765, 44.9128]);
    expect(maps[0].flyTo).toHaveBeenCalledWith(expect.objectContaining({ center: [-90.7765, 44.9128] }));
    expect(button).toBeEnabled();
  });

  it("explains coordinates it cannot read", async () => {
    render(<App />);
    await userEvent.type(pointInput(), "somewhere{Enter}");
    expect(screen.getByText(/Не понял координаты/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Найти поля" })).toBeDisabled();
  });

  it("a click on the map sets the point", async () => {
    render(<App />);
    act(() => maps[0].handlers.click[0]({ point: [0, 0], lngLat: { lng: -93.6, lat: 42 } }));
    expect(pointInput()).toHaveValue("42.00000, -93.60000");
    expect(maps[0].flyTo).not.toHaveBeenCalled();
  });

  it("a click on a copy of the world past 180° sets the point at its own longitude", async () => {
    render(<App />);
    act(() => maps[0].handlers.click[0]({ point: [0, 0], lngLat: { lng: 180.5, lat: 67 } }));
    expect(pointInput()).toHaveValue("67.00000, -179.50000");
  });

  it("submits the point and date and shows the queued job", async () => {
    routes["POST /api/jobs"] = (init) => ({
      id: 7,
      ...JSON.parse(String(init?.body)),
      date: "2025-07-15",
      start_date: "2025-07-15",
      end_date: "2025-07-15",
      status: "queued",
      message: null,
      cell: null,
      scene_date: null,
      result_id: null,
      created_at: "2026-11-18T00:00:00Z",
    });
    render(<App />);
    fireEvent.paste(pointInput(), { clipboardData: { getData: () => "42, -93.6" } });
    await userEvent.click(screen.getByRole("radio", { name: "Одна дата" })); // a custom date instead of the season
    fireEvent.change(screen.getByDisplayValue(/^\d{4}-\d{2}-\d{2}$/), { target: { value: "2025-07-15" } });
    await userEvent.click(screen.getByRole("button", { name: "Найти поля" }));
    const post = calls.find((c) => c.init?.method === "POST");
    expect(JSON.parse(String(post?.init?.body))).toEqual({ lon: -93.6, lat: 42, date: "2025-07-15" }); // the backend searches its window
    await waitFor(() => expect(screen.getAllByText("В очереди").length).toBeGreaterThan(0));
    await waitFor(() => expect(screen.getByTestId("submit")).toBeEnabled()); // no waiting: the next job can be sent at once
    expect(screen.getByTestId("active-jobs")).toHaveTextContent("1 в работе");
    expect(screen.getByTestId("active-jobs-total")).toHaveTextContent("Расчётов в работе: 1"); // on top of the panel
    expect(screen.getByTestId("active-jobs-split")).toHaveTextContent("считается 0 · в очереди 1");
  });

  it("a job not followed is announced when it finishes: a toast that shows it", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let other = job({ id: 6, cell: "15TUH_1_1", status: "queued" }); // sent before; the page follows job 5
    routes["GET /api/jobs"] = () => [job({}), other];
    routes["GET /api/jobs/5"] = () => job({});
    routes["GET /api/results/8"] = () => ({ id: 8, cell: "15TUH_1_1", scene_date: "2026-11-16", model_version: "m", cell_geom: { type: "Polygon", coordinates: [[[-94.3, 42.4], [-94.1, 42.4], [-94.1, 42.6], [-94.3, 42.4]]] }, n_fields: 3 });
    routes["GET /api/results/8/fields.geojson"] = () => ({ type: "FeatureCollection", features: [] });
    render(<App />);
    expect(await screen.findByTestId("active-jobs")).toHaveTextContent("2 в работе");
    other = job({ id: 6, cell: "15TUH_1_1", status: "done", result_id: 8 });
    await act(() => vi.advanceTimersByTimeAsync(10_000)); // «Мои расчёты» is re-read while a job is in progress
    expect(await screen.findByText("Готово: 15TUH_1_1")).toBeInTheDocument();
    expect(screen.getByTestId("active-jobs")).toHaveTextContent("1 в работе");
    expect(calls.some((c) => c.path === "/api/results/8/fields.geojson")).toBe(false); // not shown by itself
    fireEvent.click(screen.getByRole("button", { name: "Показать" })); // sonner captures the pointer: no jsdom API
    await waitFor(() => expect(calls.some((c) => c.path === "/api/results/8/fields.geojson")).toBe(true));
  });

  it("after a reload keeps following a job still in progress and shows its fields", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let current = job({}); // the backend's view of the job
    routes["GET /api/jobs"] = () => [current];
    routes["GET /api/jobs/5"] = () => current;
    routes["GET /api/results/9"] = () => ({ id: 9, cell: "15TUH_9_9", scene_date: "2026-11-16", model_version: "m", cell_geom: { type: "Polygon", coordinates: [[[-94.3, 42.4], [-94.1, 42.4], [-94.1, 42.6], [-94.3, 42.4]]] }, n_fields: 542 });
    routes["GET /api/results/9/fields.geojson"] = () => ({ type: "FeatureCollection", features: [] });
    render(<App />);
    expect(await screen.findAllByText("Считаю поля")).not.toHaveLength(0);
    current = job({ status: "done", result_id: 9, message: "542 fields" });
    await act(() => vi.advanceTimersByTimeAsync(3000));
    await waitFor(() => expect(screen.getAllByText("Готово").length).toBeGreaterThan(0));
    expect(screen.queryByText("Считаю поля")).toBeNull(); // the history entry is updated too
    expect(calls.some((c) => c.path === "/api/results/9/fields.geojson")).toBe(true);
  });

  it("a failed poll is retried, not dropped", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    routes["GET /api/jobs"] = () => [job({})];
    let failing = true;
    routes["GET /api/jobs/5"] = () => (failing ? new Response("upstream error", { status: 502 }) : job({ status: "failed", message: "boom" }));
    render(<App />);
    await screen.findAllByText("Считаю поля");
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(await screen.findByText(/Нет связи с сервером/)).toBeInTheDocument();
    failing = false;
    await act(() => vi.advanceTimersByTimeAsync(6000)); // the second try waits twice as long
    await waitFor(() => expect(screen.getAllByText("Ошибка").length).toBeGreaterThan(0));
    expect(screen.queryByText(/Нет связи с сервером/)).toBeNull();
    expect(polls()).toBe(2);
  });

  it("without WebGL says how to fix it instead of an empty map; history and account still load", async () => {
    webgl.ok = false;
    routes["GET /api/jobs"] = () => [job({ status: "done", result_id: 9 })];
    render(<App />);
    expect(screen.getByRole("alert")).toHaveTextContent(/браузер не даёт WebGL/);
    expect(screen.getByRole("alert")).toHaveTextContent(/графическое ускорение/);
    expect(maps).toHaveLength(0);
    expect(screen.queryByText("Наведите курсор на карту")).toBeNull();
    expect(await screen.findByTitle("you@example.com")).toBeInTheDocument();
    expect(await screen.findByText("Готово")).toBeInTheDocument();
  });

  it("with WebGL there is no such notice", async () => {
    render(<App />);
    await screen.findByTitle("you@example.com");
    expect(screen.queryByText(/не даёт WebGL/)).toBeNull();
    expect(maps).toHaveLength(1);
  });
});
