import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProvider } from "./services/api";
import { MockFieldsApi } from "./services/api/mock/MockFieldsApi";
import { lastSeason } from "./lib/dates";
import { maps } from "./test/fake-maplibre";

vi.mock("maplibre-gl", () => import("./test/fake-maplibre"));
vi.mock("maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url", () => ({ default: "worker.js" }));
vi.mock("./lib/webgl", () => ({ hasWebGL: () => true }));
vi.mock("./config", () => ({ INTERVALS_ENABLED: true }));
const { App } = await import("./App");

beforeEach(() => {
  maps.length = 0;
  localStorage.clear();
  location.hash = "";
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => vi.useRealTimers());

function renderGuest() {
  const api = new MockFieldsApi({ scenario: "guest" });
  render(
    <ApiProvider api={api}>
      <App />
    </ApiProvider>,
  );
  act(() => maps[0].handlers.load[0]());
  return api;
}

async function home() {
  const banner = await screen.findByTestId("guest-banner");
  await waitFor(() => expect(screen.getByRole("tab", { name: "Посчитано" })).toHaveAttribute("aria-selected", "true"));
  return banner;
}

describe("Guest demo", () => {
  it("opens About from the banner, account and palette, and preserves lead prefill", async () => {
    renderGuest();
    await home();
    await userEvent.click(screen.getByTestId("banner-about"));
    expect(screen.getByTestId("about-view")).toBeVisible();
    expect(location.hash).toBe("#about");
    await userEvent.click(screen.getByTestId("about-back"));
    await userEvent.click(screen.getByTestId("account-menu"));
    await userEvent.click(screen.getByTestId("account-about"));
    expect(screen.getByTestId("about-view")).toBeVisible();
    await userEvent.click(screen.getByTestId("about-back"));
    await userEvent.keyboard("{Control>}k{/Control}");
    await userEvent.click(screen.getByTestId("palette-about"));
    expect(screen.getByTestId("about-view")).toBeVisible();
    await userEvent.click(screen.getByTestId("about-lead"));
    expect(screen.getByTestId("lead-dialog")).toBeVisible();
    expect(screen.getByTestId("lead-context")).toHaveTextContent(String(lastSeason("north")));
  });

  it("opens a direct About link and the entry page lead link", async () => {
    location.hash = "#about";
    renderGuest();
    await home();
    expect(screen.getByTestId("about-view")).toBeVisible();
    await userEvent.click(screen.getByTestId("about-back"));
    await act(async () => { location.hash = "#lead"; window.dispatchEvent(new PopStateEvent("popstate")); });
    expect(await screen.findByTestId("lead-dialog")).toBeVisible();
  });
  it("opens the six-cell, three-method showcase on the home tab and fits it on the map", async () => {
    const api = renderGuest();
    await home();
    expect(screen.getByTestId("guest-intro")).toHaveTextContent("Примеры: поля, найденные по снимкам Sentinel-2");
    expect(screen.queryByRole("tab", { name: /Мои расчёты/ })).toBeNull();
    expect(screen.queryByTestId("active-jobs")).toBeNull();
    const cells = await api.catalog();
    expect(cells).toHaveLength(6);
    expect(cells.every((c) => c.results === 3)).toBe(true);
    await waitFor(() => expect(maps[0].fitBounds).toHaveBeenCalled());
    const [[west, south], [east, north]] = maps[0].fitBounds.mock.calls.at(-1)![0];
    expect(west).toBeLessThan(-98);
    expect(east).toBeGreaterThan(43);
    expect(south).toBeLessThan(-24);
    expect(north).toBeGreaterThan(45);

    await userEvent.click(screen.getByTestId("guest-banner-collapse"));
    expect(localStorage.getItem("fieldsr.guest-banner-collapsed")).toBe("1");
    await userEvent.click(screen.getByTestId("guest-banner-collapsed"));
    expect(screen.getByTestId("guest-banner")).toBeInTheDocument();
    expect(localStorage.getItem("fieldsr.guest-banner-collapsed")).toBeNull();

    await userEvent.click(screen.getByTestId("account-menu"));
    expect(screen.getByTestId("guest-account")).toHaveTextContent("Гостевой просмотр");
    expect(screen.getByTestId("guest-login")).toHaveAttribute("href", "/login");
    expect(screen.queryByRole("link", { name: "Выйти" })).toBeNull();
  });

  it("a shared result over a previously stored jobs tab goes back to the guest home, never a blank jobs panel", async () => {
    localStorage.setItem("fieldsr.panel-tab", "jobs");
    location.hash = "#result=1";
    renderGuest();
    expect(await screen.findByTestId("result-panel")).toBeInTheDocument();
    await userEvent.click(screen.getByTestId("detail-back"));
    await waitFor(() => expect(screen.getByRole("tab", { name: "Посчитано" })).toHaveAttribute("aria-selected", "true"));
    expect(screen.queryByRole("tab", { name: /Мои расчёты/ })).toBeNull();
    expect(screen.getByTestId("guest-intro")).toBeVisible();
  });

  it("shows fields, figures, histogram and neutral method comparison; logs, versions, deletion and files stay locked", async () => {
    renderGuest();
    await home();
    await userEvent.click(await screen.findByRole("button", { name: /Айова/ }));
    await userEvent.click((await screen.findAllByTestId("catalog-cell"))[0]);
    expect(await screen.findByTestId("result-panel")).toBeInTheDocument();
    expect(await screen.findByTestId("result-stats")).toBeInTheDocument();
    expect(screen.getByTestId("size-histogram")).toBeInTheDocument();
    expect(screen.getByTestId("result-method")).toHaveTextContent("Способ расчёта Быстрый");
    expect(screen.getByTestId("result-method")).not.toHaveTextContent("tci-da");
    expect(screen.getByTestId("result-method")).not.toHaveTextContent("версия");
    expect(screen.queryByTestId("run-log-toggle")).toBeNull();
    expect(screen.queryByTestId("copy-version")).toBeNull();
    expect(screen.queryByTestId("delete-result")).toBeNull();
    expect(screen.queryByRole("link", { name: "GeoJSON" })).toBeNull();
    expect(screen.getByTestId("downloads")).toHaveTextContent("Скачать GeoJSON, GeoPackage, Parquet — после заявки");

    await userEvent.click(screen.getByTestId("compare-toggle"));
    const choices = await screen.findAllByTestId("compare-choice");
    expect(choices).toHaveLength(2);
    expect(choices.map((c) => c.textContent)).not.toContain(expect.stringContaining("sen2sr-da"));
    await userEvent.click(choices[0]);
    const table = await screen.findByTestId("compare-table");
    expect(table).toHaveTextContent("Быстрый");
    expect(table).toHaveTextContent("Точный");
    expect(table).not.toHaveTextContent("sen2sr-da");

    await userEvent.click(screen.getByTestId("lead-cta"));
    expect(await screen.findByTestId("lead-dialog")).toBeInTheDocument();
  });

  it("a point shows its value estimate and opens a prefilled lead; no job is created", async () => {
    const api = renderGuest();
    await home();
    const createJob = vi.spyOn(api, "createJob");
    const createLead = vi.spyOn(api, "createLead");
    await userEvent.click(screen.getByRole("tab", { name: "Расчёт" }));
    expect(screen.getAllByTestId("onboarding-step")).toHaveLength(3);
    expect(screen.getByTestId("onboarding")).toHaveTextContent("Откройте пример");
    const { fireEvent } = await import("@testing-library/react");
    fireEvent.paste(screen.getByTestId("point-input"), { clipboardData: { getData: () => "42.03, -93.58" } });
    expect(await screen.findByTestId("guest-point-estimate")).toHaveTextContent("Айова");
    expect(screen.getByTestId("guest-point-estimate")).toHaveTextContent("1 471");
    expect(screen.getByTestId("guest-point-estimate")).toHaveTextContent("на ячейку");
    expect(screen.getByTestId("model-name")).toHaveTextContent("Сезонный");
    expect(screen.getByTestId("panel-calc")).not.toHaveTextContent("mock-fieldsr-v1");

    await userEvent.click(screen.getByRole("button", { name: "Посчитать эту точку" }));
    expect(await screen.findByTestId("lead-dialog")).toBeInTheDocument();
    expect(createJob).not.toHaveBeenCalled();
    expect(screen.getByTestId("lead-context")).toHaveTextContent("42.03000, -93.58000");
    expect(screen.getByTestId("lead-context")).toHaveTextContent(String(lastSeason("north")));
    expect(within(screen.getByTestId("lead-dialog")).getByLabelText("Регион или точка")).toHaveValue("42.03000, -93.58000 — Айова");
    await userEvent.type(screen.getByLabelText("Имя"), "Анна");
    await userEvent.type(screen.getByLabelText("Email"), "anna@example.com");
    await userEvent.selectOptions(screen.getByLabelText("Задача"), "research");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByTestId("lead-submit"));
    await waitFor(() => expect(screen.queryByTestId("lead-dialog")).toBeNull());
    expect(screen.getByTestId("guest-banner")).toHaveTextContent("Заявка отправлена");
    expect(createLead).toHaveBeenCalledWith(expect.objectContaining({
      name: "Анна",
      email: "anna@example.com",
      lon: -93.58,
      lat: 42.03,
      season: String(lastSeason("north")),
      purpose: "research",
      region: "42.03000, -93.58000 — Айова",
    }));
    expect(createJob).not.toHaveBeenCalled();
    expect(screen.queryAllByTestId("history-item")).toHaveLength(0);
  });

  it("opens the form from the banner, account menu and keyboard palette", async () => {
    renderGuest();
    await home();
    await userEvent.click(within(screen.getByTestId("guest-banner")).getByRole("button", { name: "Оставить заявку" }));
    expect(screen.getByTestId("lead-form")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByTestId("account-menu"));
    await userEvent.click(screen.getByTestId("account-lead"));
    expect(screen.getByTestId("lead-form")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard("{Control>}k{/Control}");
    await userEvent.click(screen.getByTestId("palette-lead"));
    expect(screen.getByTestId("lead-form")).toBeInTheDocument();
  });
});
