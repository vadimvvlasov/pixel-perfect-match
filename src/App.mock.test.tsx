import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider } from "./services/api";
import { MockFieldsApi, type Scenario, TIMELINE } from "./services/api/mock/MockFieldsApi";
import { formatImages, formatRange } from "./i18n/ru";
import { lastSeason } from "./lib/dates";
import { maps } from "./test/fake-maplibre";

// The whole UI on the mock backend (what `npm run dev` shows): components, queries and polling together.
vi.mock("maplibre-gl", () => import("./test/fake-maplibre"));
vi.mock("maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url", () => ({ default: "worker.js" }));
vi.mock("./lib/webgl", () => ({ hasWebGL: () => true }));
vi.mock("./config", () => ({ INTERVALS_ENABLED: true }));
const { App } = await import("./App");

let t = Date.now();
beforeEach(() => {
  maps.length = 0;
  t = Date.now();
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => vi.useRealTimers());

function renderOn(scenario: Scenario = "default") {
  const api = new MockFieldsApi({ scenario, now: () => t });
  render(
    <ApiProvider api={api}>
      <App />
    </ApiProvider>,
  );
  act(() => maps[0].handlers.load[0]()); // the style is loaded: the app's layers exist
  return api;
}

const firstEntry = () => screen.getAllByTestId("history-item")[0];

async function ask(coords: string, date = "2025-07-15") {
  fireEvent.paste(screen.getByPlaceholderText(/кликните по карте/), { clipboardData: { getData: () => coords } });
  await userEvent.click(screen.getByRole("radio", { name: "Одна дата" })); // a custom date instead of the season
  fireEvent.change(screen.getByDisplayValue(/^\d{4}-\d{2}-\d{2}$/), { target: { value: date } });
  await userEvent.click(screen.getByRole("button", { name: "Найти поля" }));
}

/** The mock's runner moves on, then the UI's next poll sees it. */
async function later(ms: number) {
  t += ms;
  await act(() => vi.advanceTimersByTimeAsync(3000));
}

describe("App on the mock backend", () => {
  it("a point and a date: the job runs, then its fields are on the map and in the history", async () => {
    renderOn();
    expect(await screen.findByTitle("demo@example.com")).toBeInTheDocument();
    await ask("42.03, -93.58");
    expect(await screen.findAllByText("В очереди")).not.toHaveLength(0);
    expect(screen.getByTestId("submit")).toBeEnabled(); // no waiting: the next job can be sent at once

    await later(TIMELINE[1][0]); // running
    expect(await screen.findAllByText("Считаю поля")).not.toHaveLength(0);
    await later(TIMELINE.at(-1)![0]);
    await waitFor(() => expect(screen.getByText(/^\d+ полей$/)).toBeInTheDocument());

    const n = Number(screen.getByText(/^\d+ полей$/).textContent!.split(" ")[0]);
    const drawn = maps[0].sources.fields.setData.mock.lastCall![0] as GeoJSON.FeatureCollection;
    expect(drawn.features).toHaveLength(n);
    expect(screen.getByRole("link", { name: "GeoJSON" }).getAttribute("href")).toMatch(/^data:application\/geo\+json,/);
    expect(screen.getByRole("link", { name: "GeoPackage" })).toHaveAttribute("download");
    expect(firstEntry()).toHaveAttribute("data-status", "done");
    expect(firstEntry()).toHaveTextContent("Готово");
    // the job and its result are a screen over the tabs; «Назад» takes the fields off the map and shows the form again
    expect(screen.queryByRole("button", { name: "Найти поля" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Назад" }));
    expect(screen.queryByTestId("result-panel")).toBeNull();
    expect((maps[0].sources.fields.setData.mock.lastCall![0] as GeoJSON.FeatureCollection).features).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Найти поля" })).toBeEnabled();
  });

  it("a history entry shows its fields again", async () => {
    renderOn();
    await ask("42.03, -93.58");
    await later(10_000);
    await waitFor(() => expect(firstEntry()).toHaveAttribute("data-status", "done"));
    maps[0].sources.fields.setData.mockClear();
    expect(firstEntry()).toHaveTextContent(/MOCK_/);
    await userEvent.click(firstEntry());
    await waitFor(() => expect(maps[0].sources.fields.setData).toHaveBeenCalled());
  });

  it("«Посчитано»: empty at first; a finished job's cell is listed under its state, a click shows the state, then its result", async () => {
    renderOn();
    const catalog = await screen.findByTestId("catalog");
    await waitFor(() => expect(catalog).toHaveTextContent("Пока ничего не посчитано"), { timeout: 5000 });
    await ask("42.03, -93.58");
    await later(10_000);
    await waitFor(() => expect(firstEntry()).toHaveAttribute("data-status", "done"));
    await userEvent.click(screen.getByRole("tab", { name: "Посчитано" }));
    const region = await screen.findByRole("button", { name: /Айова/ });
    expect(catalog).toHaveTextContent("США1 ячейка");
    expect(region).toHaveTextContent(/1 из 1\s?4\d\d/); // of Iowa's ~1 480 cells
    maps[0].fitBounds.mockClear();
    await userEvent.click(region);
    expect(maps[0].fitBounds).toHaveBeenCalled(); // the state's box
    maps[0].sources.fields.setData.mockClear();
    await userEvent.click(screen.getByTestId("catalog-cell"));
    await waitFor(() => expect(maps[0].sources.fields.setData).toHaveBeenCalled());
  });

  it("«Оценка»: a region or a country picked in its lists is fitted on the map", async () => {
    renderOn();
    fireEvent.paste(screen.getByPlaceholderText(/кликните по карте/), { clipboardData: { getData: () => "42.03, -93.58" } });
    await userEvent.click(screen.getByRole("tab", { name: "Посчитано" }));
    const region = await screen.findByTestId("estimate-region");
    await waitFor(() => expect(region).toHaveValue("US-IA"));
    maps[0].fitBounds.mockClear();
    await userEvent.selectOptions(region, "US-NE");
    expect(maps[0].fitBounds).toHaveBeenCalledTimes(1); // Nebraska's box
    const [[w, s], [e, n]] = maps[0].fitBounds.mock.calls[0][0];
    expect(w < -100 && e > -96 && s < 41 && n > 42.5).toBe(true);
    await userEvent.selectOptions(screen.getByTestId("estimate-country"), "BR");
    expect(maps[0].fitBounds).toHaveBeenCalledTimes(2); // Brazil's box
    const [[bw, bs], [be, bn]] = maps[0].fitBounds.mock.calls[1][0];
    expect(bw < -73 && be > -35 && bs < -33 && bn > 5).toBe(true);
  });

  it("a season: by default, of a chosen year; the job and its history entry carry it", async () => {
    const api = renderOn();
    fireEvent.paste(screen.getByPlaceholderText(/кликните по карте/), { clipboardData: { getData: () => "42.03, -93.58" } });
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Сезон" }), "2021");
    expect(screen.getByLabelText("Начало интервала")).toHaveValue("2021-03-01");
    expect(screen.getByLabelText("Конец интервала")).toHaveValue("2021-09-30");
    await userEvent.click(screen.getByRole("button", { name: "Найти поля" }));
    const season = formatRange("2021-03-01", "2021-09-30");
    expect(await screen.findByText(`Интервал ${season}`)).toBeInTheDocument();
    await later(10_000);
    await waitFor(() => expect(firstEntry()).toHaveAttribute("data-status", "done"));
    expect(firstEntry()).toHaveTextContent(new RegExp(`^${season}MOCK_`));
    const { n_images } = await api.getResult((await api.listJobs())[0].result_id!);
    expect(screen.getByTestId("result-dates")).toHaveTextContent(`${season} · ${formatImages(n_images!)}`);
    expect(screen.getByTestId("result-method")).toHaveTextContent(/^Способ расчёта fieldsr · версия mock-fieldsr-v1-w2$/);
  });

  it("a southern point: the last ended southern season is sent; a season job from the history brings its season back", async () => {
    const api = renderOn();
    const spy = vi.spyOn(api, "createJob");
    fireEvent.paste(screen.getByPlaceholderText(/кликните по карте/), { clipboardData: { getData: () => "-12.5, -55.7" } });
    const season = screen.getByRole("combobox", { name: "Сезон" });
    const last = lastSeason("south");
    expect(season).toHaveValue(String(last));
    expect(season).toHaveDisplayValue(`${last}/${String(last + 1).slice(2)}`);
    await userEvent.click(screen.getByRole("button", { name: "Найти поля" }));
    expect(spy.mock.lastCall![0]).toMatchObject({ lat: -12.5, start: `${last}-09-01`, end: `${last + 1}-03-31`, bin_weeks: 2 });
    await later(10_000);
    await waitFor(() => expect(firstEntry()).toHaveAttribute("data-status", "done"));

    const calcTab = screen.getByRole("tab", { name: "Расчёт" });
    await userEvent.click(calcTab); // the result's screen put away: the form again
    await userEvent.selectOptions(season, "2019");
    await userEvent.click(firstEntry());
    await userEvent.click(calcTab);
    expect(screen.getByRole("combobox", { name: "Сезон" })).toHaveValue(String(last));
  });

  it("weeks per bin: the interval's default until the person chooses, sent and shown with the job; none for one date", async () => {
    const api = renderOn();
    const spy = vi.spyOn(api, "createJob");
    fireEvent.paste(screen.getByPlaceholderText(/кликните по карте/), { clipboardData: { getData: () => "42.03, -93.58" } });
    const bin = () => screen.getByLabelText("Недель в бине");
    expect(bin()).toHaveValue("2"); // the season (the default)
    await userEvent.click(screen.getByRole("radio", { name: "Одна дата" }));
    expect(screen.queryByLabelText("Недель в бине")).toBeNull(); // one date: no bins
    await userEvent.click(screen.getByRole("radio", { name: "Интервал" }));
    expect(bin()).toHaveValue("2"); // the US season of the date's year
    expect(screen.getByText(/0 — все безоблачные даты/)).toHaveTextContent("по длине интервала");
    await userEvent.click(screen.getByRole("button", { name: "Весь год" }));
    expect(bin()).toHaveValue("4");
    fireEvent.change(screen.getByLabelText("Конец интервала"), { target: { value: screen.getByLabelText<HTMLInputElement>("Начало интервала").value.slice(0, 4) + "-01-31" } });
    expect(bin()).toHaveValue("1");
    expect([...bin().querySelectorAll("option")].map((o) => o.textContent)).toEqual(["0 — все даты", "1", "2", "3", "4"]);

    await userEvent.selectOptions(bin(), "0"); // chosen: it no longer follows the interval
    await userEvent.click(screen.getByRole("button", { name: "Весь год" }));
    expect(bin()).toHaveValue("0");
    expect(screen.getByText(/0 — все безоблачные даты/)).not.toHaveTextContent("по длине интервала");
    await userEvent.click(screen.getByRole("button", { name: "Найти поля" }));
    expect(spy.mock.lastCall![0]).toMatchObject({ bin_weeks: 0 });
    expect(await screen.findByTestId("job-bin")).toHaveTextContent("Недель в бине: 0 (все даты)");
    await later(10_000);
    await waitFor(() => expect(firstEntry()).toHaveAttribute("data-status", "done"));

    await userEvent.click(screen.getByRole("tab", { name: "Расчёт" }));
    await userEvent.click(screen.getByRole("radio", { name: "Одна дата" }));
    expect(screen.queryByLabelText("Недель в бине")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Найти поля" }));
    expect(spy.mock.lastCall![0]).not.toHaveProperty("bin_weeks");
    await waitFor(() => expect(screen.getAllByTestId("history-item")).toHaveLength(2));
    expect(screen.queryByTestId("job-bin")).toBeNull();

    await userEvent.click(screen.getAllByTestId("history-item")[1]); // the interval job again: its bin too
    await userEvent.click(screen.getByRole("tab", { name: "Расчёт" }));
    expect(bin()).toHaveValue("0");
  });

  it("a wrong interval is explained and cannot be sent", async () => {
    renderOn();
    fireEvent.paste(screen.getByPlaceholderText(/кликните по карте/), { clipboardData: { getData: () => "42.03, -93.58" } });
    await userEvent.click(screen.getByRole("radio", { name: "Интервал" }));
    fireEvent.change(screen.getByLabelText("Начало интервала"), { target: { value: "2021-10-01" } });
    fireEvent.change(screen.getByLabelText("Конец интервала"), { target: { value: "2021-03-01" } });
    expect(screen.getByRole("alert")).toHaveTextContent("Начало интервала позже конца");
    expect(screen.getByRole("button", { name: "Найти поля" })).toBeDisabled();
    await userEvent.click(screen.getByRole("radio", { name: "Одна дата" }));
    expect(screen.getByRole("button", { name: "Найти поля" })).toBeEnabled();
  });

  it("no clear scene: the job ends with that status", async () => {
    renderOn("no-scene");
    await ask("42.03, -93.58");
    await later(10_000);
    expect(await screen.findAllByText("Нет чистого снимка")).not.toHaveLength(0);
  });

  it("a job without a result is hidden from «Мои расчёты» (its screen closes) and comes back with «Вернуть»", async () => {
    renderOn("no-scene");
    await ask("42.03, -93.58");
    await later(10_000);
    await waitFor(() => expect(firstEntry()).toHaveAttribute("data-status", "no_scene"));
    await userEvent.click(within(screen.getByTestId("detail-view")).getByTestId("hide-job"));
    await waitFor(() => expect(screen.queryByTestId("detail-view")).not.toBeInTheDocument());
    await waitFor(() => expect(screen.queryAllByTestId("history-item")).toHaveLength(0));
    fireEvent.click(await screen.findByRole("button", { name: "Вернуть" })); // sonner captures the pointer: no jsdom API
    await waitFor(() => expect(firstEntry()).toHaveAttribute("data-status", "no_scene"));
    await userEvent.click(screen.getByRole("tab", { name: /Мои расчёты/ }));
    await userEvent.click(screen.getByRole("button", { name: "Убрать из списка" })); // from the history row too
    await waitFor(() => expect(screen.queryAllByTestId("history-item")).toHaveLength(0));
  });

  it("too many jobs: the limit is said in Russian", async () => {
    renderOn("rate-limited");
    await ask("42.03, -93.58");
    expect(await screen.findByText("Не больше 3 задач в работе одновременно: дождитесь окончания текущей")).toBeInTheDocument();
  });

  /** The line under the email in the account menu on the avatar (opens the menu). */
  async function accountRole() {
    await userEvent.click(await screen.findByTestId("account-menu"));
    return screen.findByTestId("user-role");
  }

  it("a member sees their role and the jobs left today in the account menu, one fewer after a job", async () => {
    renderOn();
    expect(await accountRole()).toHaveTextContent("Участник · осталось задач на сутки: 20 из 20");
    expect(screen.getByRole("link", { name: "Выйти" })).toHaveAttribute("href", "/logout");
    await userEvent.keyboard("{Escape}");
    await ask("42.03, -93.58");
    expect(await accountRole()).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("user-role")).toHaveTextContent("19 из 20"));
  });

  it("a tester sees until when, and their daily limit", async () => {
    renderOn("tester");
    const until = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" }).format(new Date(t + 14 * 86_400_000));
    expect(await accountRole()).toHaveTextContent(`Тестовый доступ до ${until} · осталось задач на сутки: 5 из 5`);
  });

  it("prices: a member sees the cell's and the region's AWS prices, a tester none of them", async () => {
    const shows = async (scenario: Scenario) => {
      renderOn(scenario);
      await accountRole(); // GET /api/me has answered
      await userEvent.keyboard("{Escape}");
      fireEvent.paste(screen.getByPlaceholderText(/кликните по карте/), { clipboardData: { getData: () => "42.03, -93.58" } });
      await waitFor(() => expect(screen.getAllByTestId("variant-card").length).toBeGreaterThan(0));
      await userEvent.click(screen.getByRole("tab", { name: "Посчитано" }));
      await waitFor(() => expect(screen.getByTestId("estimate-cells")).toBeInTheDocument());
      const html = document.body.innerHTML;
      cleanup();
      return { cell: html.includes('data-testid="cell-price"'), gpu: html.includes('data-testid="estimate-gpu"'), aws: html.includes("AWS ≈") || html.includes("≈ $") || html.includes("RunPod") };
    };
    expect(await shows("default")).toEqual({ cell: true, gpu: true, aws: true });
    expect(await shows("tester")).toEqual({ cell: false, gpu: false, aws: false });
  });

  it("no access: says so", async () => {
    renderOn("auth");
    expect(await screen.findByText(/Нет доступа/)).toBeInTheDocument();
  });

  it("an expired tester key: says the access has ended, no login link", async () => {
    renderOn("expired");
    expect(await screen.findByText("Срок тестового доступа истёк")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Войти/ })).toBeNull();
  });
});
