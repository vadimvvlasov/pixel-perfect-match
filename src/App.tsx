import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, ShieldAlert } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { CursorPill } from "@/components/CursorPill";
import { ActiveJobs } from "@/components/ActiveJobs";
import { MapChrome, scaleKm } from "@/components/MapChrome";
import { MapPalette } from "@/components/MapPalette";
import { GuestBanner } from "@/components/GuestBanner";
import { LeadDialog } from "@/components/LeadDialog";
import { type CompareMode, type MapHandle, MapView } from "@/components/MapView";
import { NoWebGLNotice } from "@/components/NoWebGLNotice";
import { type PanelTab, PanelTabPanel, storedTab, storeTab } from "@/components/PanelTabs";
import { ShortcutsDialog } from "@/components/ShortcutsDialog";
import { SidePanel, type Snap } from "@/components/SidePanel";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CalcView } from "@/components/views/CalcView";
import { CatalogView } from "@/components/views/CatalogView";
import { DetailView } from "@/components/views/DetailView";
import { AboutView } from "@/components/views/AboutView";
import { JobsView } from "@/components/views/JobsView";
import { INTERVALS_ENABLED } from "@/config";
import { defaultVariant } from "@/components/VariantPicker";
import { fetchResult, useCancelJob, useCatalog, useCreateJob, useJob, useJobs, useMe, useRegions, useVariants } from "@/hooks/queries";
import { accountLine, errorText, ru } from "@/i18n/ru";
import { isGuest } from "@/lib/access";
import { storedLeadSent } from "@/lib/leads";
import { defaultBinWeeks } from "@/lib/bins";
import { groupCatalog } from "@/lib/catalog";
import { areaBox, areaOf, regionAt, withoutPrices } from "@/lib/estimate";
import { type Dates, hemisphere, lastSeason, season as seasonDates, seasonOf, today, toRequest } from "@/lib/dates";
import { isCut } from "@/lib/field-stats";
import { activeCount, finishedSince, type Seen, seenOf } from "@/lib/job-watch";
import { askNotifications, notify } from "@/lib/notify";
import { detailOf, formatRoute, parseRoute, type Route } from "@/lib/route";
import { formatLatLon, type LonLat, viewBoxes } from "@/lib/geo";
import { type LayerGroup, RESULTS_MIN_ZOOM } from "@/map/style";
import { AuthRequiredError, type Bbox, ConflictError, FINISHED, type Job, RateLimitError, type ResultMeta, useApi, type VariantId } from "@/services/api";

const newQueryClient = () => new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } });

/** The app with its own query cache (each render of <App /> in tests starts clean). */
export function App() {
  const [client] = useState(newQueryClient);
  return (
    <QueryClientProvider client={client}>
      <TooltipProvider delayDuration={200}>
        <FieldsApp />
      </TooltipProvider>
      <Toaster theme="dark" position="top-center" />
    </QueryClientProvider>
  );
}

/** The mock backend's scenario, for the "MOCK · <scenario>" pill; null with the real backend. */
const mockScenario = () => (import.meta.env.VITE_API_MODE === "mock" ? (new URLSearchParams(location.search).get("scenario") ?? (location.pathname === "/demo" ? "guest" : "default")) : null);

function FieldsApp() {
  const api = useApi();
  const qc = useQueryClient();
  const map = useRef<MapHandle>(null);
  const pointInput = useRef<HTMLInputElement>(null);
  const [point, setPoint] = useState<LonLat | null>(null);
  // the season chosen by the person; null: the last ended one of the point's hemisphere (the north without a point)
  const [seasonYear, setSeasonYear] = useState<number | null>(null);
  // custom dates from «Подробнее»; null: the season. With intervals off there is no season: one date, as before.
  const [custom, setCustom] = useState<Dates | null>(() => (INTERVALS_ENABLED ? null : { mode: "one", start: today(), end: today() }));
  const half = hemisphere(point?.lat ?? 0);
  const season = custom ? null : Math.min(seasonYear ?? Infinity, lastSeason(half)); // a southern season ends later
  const dates: Dates = custom ?? { mode: "interval", ...seasonDates(season!, half) };
  const chooseSeason = useCallback((year: number) => {
    setCustom(null);
    setSeasonYear(year);
  }, []);
  // weeks per bin chosen by the person; null: the interval's default, which follows the interval
  const [chosenBin, setChosenBin] = useState<number | null>(null);
  const binWeeks = chosenBin ?? defaultBinWeeks(dates.start, dates.end);
  const withBin = INTERVALS_ENABLED && dates.mode === "interval"; // one date: no bin sent (fieldsr's default)
  // the variant chosen by the person (or of a job from the history); null: the catalog's default
  const [chosenVariant, setChosenVariant] = useState<VariantId | null>(null);
  const [cursor, setCursor] = useState<(LonLat & { zoom: number }) | null>(null);
  const [camera, setCamera] = useState({ lon: -93.6, lat: 42, zoom: 6 });
  const [followed, setFollowed] = useState<Job | null>(null);
  const [shown, setShown] = useState<ResultMeta | null>(null);
  const [shownCut, setShownCut] = useState(false); // the shown result has fields cut by the cell's border
  // another result of the shown cell drawn over it (5.3), and how
  const [compared, setCompared] = useState<ResultMeta | null>(null);
  const [compareMode, setCompareMode] = useState<CompareMode>("overlay");
  const [cells, setCells] = useState<ResultMeta[]>([]);
  const [submitError, setSubmitError] = useState("");
  const [noWebGL, setNoWebGL] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [snap, setSnap] = useState<Snap>("half");
  // the address at the start: a link or a reload opens its tab, job or result (lib/route.ts)
  const [linked] = useState<Route>(() => parseRoute(location.hash));
  const [tab, setTab] = useState<PanelTab>(() => linked.tab ?? storedTab());
  // the followed job or the shown result as a screen over the tabs; a tab chosen puts it away (the result stays drawn)
  const [detail, setDetail] = useState(false);
  const [about, setAbout] = useState(linked.about === true);
  const openAbout = useCallback(() => { setAbout(true); setModal(null); setCollapsed(false); setSnap("full"); }, []);
  const openTab = useCallback((t: PanelTab) => {
    setAbout(false);
    setTab(t);
    storeTab(t);
    setDetail(false);
  }, []);
  const [modal, setModal] = useState<"search" | "help" | "lead" | null>(null);
  const openLead = useCallback(() => setModal("lead"), []);
  const [leadSent, setLeadSent] = useState(storedLeadSent);
  // the country or region of «Оценка» chosen by the person; null: the point's region
  const [estimateCode, setEstimateCode] = useState<string | null>(null);
  const [layers, setLayers] = useState<Record<LayerGroup, boolean>>({ fields: true, cells: true, labels: true });

  const me = useMe();
  const guest = isGuest(me.data);
  // A guest has no private job list; do not even ask for it (the mock and Worker answer 403).
  const jobs = useJobs(me.data !== undefined && !guest);
  const job = useJob(followed);
  const createJob = useCreateJob();
  const cancelJob = useCancelJob();
  const variants = useVariants();
  const catalog = useCatalog();
  const regions = useRegions();
  const catalogue = useMemo(() => (catalog.data && regions.data ? groupCatalog(catalog.data, regions.data) : undefined), [catalog.data, regions.data]);
  const variantId = chosenVariant ?? defaultVariant(variants.data); // null: catalog not loaded, the backend's default
  const pointRegion = useMemo(() => (point ? regionAt([point.lon, point.lat], regions.data) : null), [point, regions.data]);
  const area = useMemo(() => areaOf(estimateCode ?? pointRegion?.code ?? null, regions.data), [estimateCode, pointRegion, regions.data]);
  const areaGeometry = area?.region?.geometry ?? null;
  useEffect(() => map.current?.showRegion(areaGeometry), [areaGeometry]);
  const current = job.data ?? null;
  const detailOpen = !about && detail && (current !== null || shown !== null);
  const detailShown = useRef(false);
  detailShown.current = detailOpen;
  useEffect(() => {
    if (detailOpen) setSnap((s) => (s === "peek" ? "half" : s)); // the phone's sheet shows the opened job or result
  }, [detailOpen]);
  const owner = me.data?.role === "owner"; // deletes and restores results
  const prices = me.data !== undefined && me.data.role !== "tester"; // a tester sees no AWS prices (none until known)
  const catalogShown = useMemo(() => (prices ? variants.data : withoutPrices(variants.data)), [prices, variants.data]);
  // «Посчитано» is the public demo's home, whatever tab a member used here before.
  const guestHome = useRef(false);
  useEffect(() => {
    if (!guest || guestHome.current) return;
    guestHome.current = true;
    if (linked.result || linked.about) {
      if (linked.about || tab === "jobs") {
        setTab("catalog"); // the route effect keeps the shared result; only the hidden tab under it changes
        storeTab("catalog");
      }
    } else openTab("catalog");
  }, [guest, linked, tab, openTab]);

  // Fit every public example once the catalogue is known (MapView keeps a fit requested before its load).
  const showcaseFitted = useRef(false);
  useEffect(() => {
    if (!guest || showcaseFitted.current || linked.result || tab !== "catalog" || detailOpen || !catalog.data?.length) return;
    const boxes = catalog.data.map((c) => c.bbox);
    map.current?.fitBox([
      Math.min(...boxes.map((b) => b[0])),
      Math.min(...boxes.map((b) => b[1])),
      Math.max(...boxes.map((b) => b[2])),
      Math.max(...boxes.map((b) => b[3])),
    ]);
    showcaseFitted.current = true;
  }, [guest, linked, tab, detailOpen, catalog.data]);

  const authErrors = [me.error, jobs.error, job.error, createJob.error].filter((e) => e instanceof AuthRequiredError);
  const auth = !guest && authErrors.length > 0;
  const lockedError = [me.error, jobs.error, job.error, createJob.error].some((e) => e instanceof AuthRequiredError || e instanceof RateLimitError);
  useEffect(() => {
    if (guest && lockedError) openLead(); // a locked call slipped through: the same invitation, never an error wall
  }, [guest, lockedError, openLead]);
  const expired = authErrors.some((e) => e.message === "access expired"); // a tester's key has ended

  const place = useCallback((p: LonLat, fly: boolean) => {
    setPoint(p);
    setEstimateCode(null); // «Оценка» follows the point again
    map.current?.placeMarker(p, fly);
  }, []);

  /** A result's fields on the map; `open`: its card too, as the detail view. */
  const show = useCallback(
    async (resultId: number, open = true) => {
      try {
        const [meta, fc] = await fetchResult(qc, api, resultId);
        setCompared(null); // a comparison belongs to the result it was opened for
        map.current?.showCompare(null, "overlay");
        setShown(meta);
        setShownCut(fc.features.some(isCut));
        map.current?.showResult(meta, fc);
        if (open) setDetail(true);
      } catch (e) {
        if (guest && (e instanceof AuthRequiredError || e instanceof RateLimitError)) openLead();
        else toast.error(ru.networkError);
      }
    },
    [api, qc, guest, openLead],
  );

  const view = useRef<Bbox | null>(null);
  const refreshCells = useCallback(async () => {
    let rows: ResultMeta[] | null = null;
    try {
      const v = view.current;
      if (v) {
        const byId = new Map((await Promise.all(viewBoxes(v).map((b) => api.listResults(b)))).flat().map((r) => [r.id, r]));
        rows = [...byId.values()];
      }
    } catch {
      return; // the overview layer is optional
    }
    setCells(rows ?? []);
    map.current?.showCells(rows);
  }, [api]);

  // a job still in progress when the page was reloaded or reopened: keep following it. Once: a job put away with
  // «Назад» stays in the background. Not when the address opens a job or result of its own.
  const resumed = useRef(Boolean(linked.job || linked.result));
  useEffect(() => {
    if (!jobs.data || resumed.current) return;
    resumed.current = true;
    const open = jobs.data.find((j) => !FINISHED.includes(j.status));
    if (!open) return;
    setFollowed((f) => f ?? open);
    setDetail(true);
  }, [jobs.data]);

  // a job of «Мои расчёты» finished (the followed one or one in the background): a toast, and a browser notification
  // when the tab is hidden; the followed one also shows its fields
  const followedId = useRef<number | null>(null);
  followedId.current = followed?.id ?? null;
  const seen = useRef<Seen | null>(null);
  const announce = useRef<(j: Job) => void>(() => {});
  announce.current = (j: Job) => {
    const where = j.cell ?? `${j.lat.toFixed(4)}, ${j.lon.toFixed(4)}`;
    // the followed job on its screen: the screen shows the news; put away, it gets a toast with «Показать» like the others
    const mine = j.id === followedId.current && detailShown.current;
    // a job not followed: the toast stays until closed or used (4 s are easily missed while looking at another result)
    const action = (onClick: () => void) => (mine ? undefined : { action: { label: ru.showJob, onClick }, duration: Infinity, closeButton: true });
    if (j.status === "done" && j.result_id) {
      const open = () => select(j);
      if (j.id === followedId.current) show(j.result_id, mine).then(refreshCells);
      else refreshCells();
      toast.success(ru.jobReady(where), action(open));
      notify(ru.jobReady(where), ru.resultsReady, open);
      qc.invalidateQueries({ queryKey: ["catalog"] });
    } else if (j.status === "failed" || j.status === "no_scene") {
      toast.error(ru.jobFailed(where), action(() => select(j)));
      notify(ru.jobFailed(where), j.status === "no_scene" ? ru.status.no_scene : ru.failedToast, () => select(j));
    }
  };
  useEffect(() => {
    if (!jobs.data) return;
    const before = seen.current;
    seen.current = seenOf(jobs.data);
    if (!before) return; // the first look: what finished before the page opened is not news
    const news = finishedSince(before, jobs.data);
    news.forEach((j) => announce.current(j));
    if (news.length) qc.invalidateQueries({ queryKey: ["jobs"] }); // result ids, the scene
  }, [jobs.data, qc]);

  async function compare(other: ResultMeta | null, mode = compareMode) {
    if (!other) {
      setCompared(null);
      map.current?.showCompare(null, mode);
      return;
    }
    try {
      const [, fc] = await fetchResult(qc, api, other.id);
      setCompared(other);
      setCompareMode(mode);
      map.current?.showCompare(fc, mode);
    } catch (e) {
      if (guest && (e instanceof AuthRequiredError || e instanceof RateLimitError)) openLead();
      else toast.error(ru.networkError);
    }
  }

  /** Results deleted or restored: every list that may hold them is read again, the overview too. */
  function resultsChanged(ids: number[]) {
    for (const id of ids) qc.removeQueries({ queryKey: ["result", id] });
    for (const key of ["catalog", "jobs", "cell-results"]) qc.invalidateQueries({ queryKey: [key] });
    refreshCells();
  }

  /** «← Назад» or Esc: the detail view closes, its job is no longer followed and its fields leave the map. */
  function back() {
    if (about) { setAbout(false); return; }
    setDetail(false);
    setFollowed(null);
    if (shown) {
      setShown(null);
      setShownCut(false);
      map.current?.clearResult();
    }
    if (compared) compare(null);
  }

  /** The owner deletes results (the shown one, or the cells selected in «Посчитано»); a toast offers «Вернуть». */
  async function deleteResults(selection: { ids?: number[]; cells?: string[] }) {
    let ids: number[];
    try {
      ids = await api.deleteResults(selection);
    } catch {
      toast.error(ru.deleteFailed);
      return;
    }
    const wasShown = shown && ids.includes(shown.id) ? shown.id : null;
    if (wasShown !== null) {
      setShown(null);
      setShownCut(false);
      map.current?.clearResult();
    }
    if (wasShown !== null || (compared && ids.includes(compared.id))) compare(null);
    resultsChanged(ids);
    if (ids.length) toast.success(ru.deleted(ids.length), { action: { label: ru.restore, onClick: () => restoreResults(ids, wasShown) }, duration: 10_000 });
  }

  async function restoreResults(ids: number[], wasShown: number | null) {
    let restored: number[];
    try {
      restored = await api.restoreResults(ids);
    } catch {
      restored = [];
    }
    if (!restored.length) return void toast.error(ru.restoreFailed);
    resultsChanged(restored);
    toast.success(ru.restored(restored.length));
    if (wasShown !== null && restored.includes(wasShown)) show(wasShown);
  }

  /** A person's own job that ended without a result leaves «Мои расчёты» (and its screen); a toast offers «Вернуть». */
  async function hideJob(j: Job) {
    let ids: number[];
    try {
      ids = await api.hideJobs([j.id]);
    } catch {
      return void toast.error(ru.hideFailed);
    }
    if (followed?.id === j.id) back();
    qc.invalidateQueries({ queryKey: ["jobs"] });
    if (ids.length) toast.success(ru.hidden(ids.length), { action: { label: ru.restore, onClick: () => unhideJobs(ids) }, duration: 10_000 });
  }

  async function unhideJobs(ids: number[]) {
    let restored: number[];
    try {
      restored = await api.restoreJobs(ids);
    } catch {
      restored = [];
    }
    if (!restored.length) return void toast.error(ru.unhideFailed);
    qc.invalidateQueries({ queryKey: ["jobs"] });
    toast.success(ru.unhidden(restored.length));
  }

  async function submit() {
    if (!point) return;
    setSubmitError("");
    if (guest) {
      openLead(); // the demo estimates a point but never creates a job
      return;
    }
    askNotifications(); // the first submit: the person may get a notification when the job is done
    try {
      const bin = withBin ? { bin_weeks: binWeeks } : {};
      const variant = variantId ? { variant: variantId } : {};
      setFollowed(await createJob.mutateAsync({ lon: point.lon, lat: point.lat, ...toRequest(dates), ...bin, ...variant }));
      setDetail(true);
    } catch (e) {
      if (guest && (e instanceof AuthRequiredError || e instanceof RateLimitError)) openLead();
      else if (!(e instanceof AuthRequiredError)) setSubmitError(e instanceof Error ? errorText(e.message) : String(e));
    }
  }

  /** A history entry or a recent request from the palette: its point, dates, status and result again (or `resultId`). */
  function select(j: Job, resultId = j.result_id) {
    place({ lon: j.lon, lat: j.lat }, !j.result_id); // with a result the map zooms to its cell instead
    const start = j.start_date ?? j.date; // jobs from before the interval have only `date`
    const end = j.end_date ?? j.date;
    const year = INTERVALS_ENABLED ? seasonOf(start, end, hemisphere(j.lat)) : null;
    if (year === null) setCustom({ mode: start === end ? "one" : "interval", start, end });
    else chooseSeason(year);
    setChosenBin(j.bin_weeks ?? null); // a job without one: the default of its interval
    setChosenVariant(j.variant);
    setFollowed(j);
    setDetail(true);
    if (resultId) show(resultId);
  }

  const resetCreate = createJob.reset;
  const newRequest = useCallback(() => {
    setFollowed(null);
    setPoint(null);
    setSubmitError("");
    resetCreate();
    setCollapsed(false);
    openTab("calc");
    setTimeout(() => pointInput.current?.focus(), 50);
  }, [resetCreate, openTab]);

  /** A state chosen in «Посчитано» or ⌘K: its estimate, on its tab, and the map fits it. */
  const chooseRegion = (r: { code: string; bbox: Bbox }) => {
    setEstimateCode(r.code);
    openTab("catalog");
    map.current?.fitBox(r.bbox);
  };

  /** A country or region picked in «Оценка»: its estimate, and the map fits it. */
  const pickArea = (code: string) => {
    setEstimateCode(code);
    const a = areaOf(code, regions.data);
    const box = a && areaBox(a);
    if (box) map.current?.fitBox(box);
  };

  // The address follows the tab and the job or result shown over it; opening one is a step of the browser's history, so
  // its «Назад» closes it. `address`: what the address shows; `arriving`: a route of the address is being opened, its
  // state is not written back until it is there (a result is fetched first).
  const route = formatRoute({ about, tab: guest && tab === "jobs" ? "catalog" : tab, job: detailOpen ? followed?.id : undefined, result: detailOpen ? shown?.id : undefined });
  const address = useRef(location.hash);
  const arriving = useRef(false);
  const goTo = useRef<(r: Route) => Promise<void>>(async () => {});
  goTo.current = async (r) => {
    arriving.current = true;
    try {
      setAbout(r.about === true);
      if (r.about) { setSnap("full"); return; }
      if (r.lead) openLead();
      if (r.tab) setTab(guest && r.tab === "jobs" ? "catalog" : r.tab);
      if (r.job) {
        const j = await qc.fetchQuery({ queryKey: ["job", r.job], queryFn: () => api.getJob(r.job!) }).catch((e) => {
          if (guest && (e instanceof AuthRequiredError || e instanceof RateLimitError)) openLead();
          return null;
        });
        if (j) return select(j, r.result ?? j.result_id);
      }
      if (r.result) await show(r.result);
      else if (detailShown.current) back();
    } finally {
      arriving.current = false;
    }
  };
  useEffect(() => {
    if (linked.about || linked.lead || linked.job || linked.result) goTo.current(linked);
    const onPop = () => {
      address.current = location.hash;
      goTo.current(parseRoute(location.hash));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [linked]);
  useEffect(() => {
    if (arriving.current || route === address.current) return;
    const opens = detailOf(route) !== "" && detailOf(route) !== detailOf(address.current);
    if (opens) history.pushState(history.state, "", route);
    else history.replaceState(history.state, "", route);
    address.current = route;
  });

  const escape = useRef<(e: KeyboardEvent) => void>(() => {});
  escape.current = (e) => {
    if (modal) setModal(null);
    else if ((about || detailOpen) && !e.defaultPrevented) back(); // a popover or menu in the card closes itself first
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") || (!typing && e.key === "/")) {
        e.preventDefault();
        setModal("search");
      } else if (e.key === "Escape") escape.current(e);
      else if (!typing && e.key.toLowerCase() === "n" && !e.metaKey && !e.ctrlKey) newRequest();
      else if (!typing && e.key === "?") setModal("help");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [newRequest]);

  const busy = !guest && createJob.isPending; // a job in progress does not block the next one: the Worker limits how many
  const leadRegion = point ? `${formatLatLon(point)}${pointRegion ? ` — ${pointRegion.name_ru}` : ""}` : (pointRegion?.name_ru ?? null);
  const leadSeason = season !== null ? String(season) : custom ? `${dates.start} — ${dates.end}` : null;
  return (
    <main className={`app-shell snap-${snap} ${collapsed ? "panel-collapsed" : ""}`}>
      <MapView
        ref={map}
        onPick={(p) => {
          place(p, false);
          openTab("calc"); // a point is for a request
        }}
        onCellClick={show}
        onCursor={setCursor}
        onView={(bbox) => {
          view.current = bbox;
          refreshCells();
        }}
        onCamera={setCamera}
        onUnavailable={() => setNoWebGL(true)}
      />
      {noWebGL && <NoWebGLNotice />}

      <SidePanel collapsed={collapsed} onCollapsed={setCollapsed} snap={snap} onSnap={setSnap} onNewRequest={newRequest} email={me.data?.email ?? (me.isPending ? ru.loading : null)}
        account={me.data ? accountLine(me.data) : null}
        active={guest ? 0 : activeCount(jobs.data)}
        guest={guest}
        banner={guest ? <GuestBanner onLead={openLead} onAbout={openAbout} sent={leadSent} /> : null}
        onLead={openLead}
        onAbout={openAbout}
        tabs={auth ? null : { value: tab, onValue: openTab }}
        strip={!auth && !guest && <ActiveJobs jobs={jobs.data} followedId={followed?.id ?? null} onSelect={select} />}
      >
        {auth ? (
          <div className="auth-notice" data-testid="auth-notice">
            <ShieldAlert />
            {expired ? (
              <>
                <h2>{ru.expired}</h2>
                <p>{ru.expiredHint}</p>
              </>
            ) : (
              <>
                <h2>{ru.auth}</h2>
                <Button asChild variant="outline" className="mt-4">
                  <a href="/login">
                    {ru.login}
                    <ArrowUpRight />
                  </a>
                </Button>
              </>
            )}
          </div>
        ) : (
          <>
            {about && <AboutView onBack={back} onLead={openLead} />}
            {detailOpen && (
              <DetailView
                job={
                  current && {
                    job: current,
                    disconnected: job.failureCount > 0 && !FINISHED.includes(current.status),
                    onCancel: () =>
                      cancelJob.mutate(current.id, {
                        onError: (e) => {
                          if (!(e instanceof ConflictError)) toast.error(ru.cancelFailed); // a conflict: it finished meanwhile
                        },
                      }),
                    cancelling: cancelJob.isPending,
                  }
                }
                result={
                  shown && {
                    result: shown,
                    downloadUrl: (format) => api.downloadUrl(shown.id, format),
                    compare: { compared, mode: compareMode, onCompare: (r) => compare(r), onMode: (m) => compare(compared, m) },
                    guest,
                    onLead: openLead,
                  }
                }
                onBack={back}
                onDelete={owner && shown ? () => deleteResults({ ids: [shown.id] }) : undefined}
                onHide={current ? () => hideJob(current) : undefined}
              />
            )}
            <PanelTabPanel value="calc" tab={about || detailOpen ? null : tab}>
              <CalcView
                point={point}
                onPoint={place}
                dates={dates}
                onDates={setCustom}
                season={season}
                hemisphere={half}
                onSeason={chooseSeason}
                intervalsEnabled={INTERVALS_ENABLED}
                binWeeks={binWeeks}
                binAuto={chosenBin === null}
                onBinWeeks={setChosenBin}
                catalog={catalogShown}
                prices={prices}
                catalogFailed={variants.isError}
                variantId={variantId}
                onVariant={setChosenVariant}
                busy={busy}
                onSubmit={submit}
                error={submitError}
                guest={guest}
                regionName={pointRegion?.name_ru ?? null}
                regionCells={pointRegion?.cells ?? null}
                inputRef={pointInput}
              />
            </PanelTabPanel>
            <PanelTabPanel value="catalog" tab={about || detailOpen ? null : tab}>
              <CatalogView
                guest={guest}
                estimate={{ regions: regions.data, area, onArea: pickArea, variant: catalogShown?.variants.find((v) => v.id === variantId), prices }}
                catalog={{
                  catalogue,
                  loading: catalog.isPending || regions.isPending,
                  failed: catalog.isError || regions.isError,
                  onRetry: () => {
                    if (catalog.isError) catalog.refetch();
                    if (regions.isError) regions.refetch();
                  },
                  onRegion: chooseRegion,
                  onCell: (c) => show(c.result_id),
                  onDelete: owner ? (cells) => deleteResults({ cells }) : undefined,
                }}
              />
            </PanelTabPanel>
            {!guest && (
              <PanelTabPanel value="jobs" tab={about || detailOpen ? null : tab}>
                <JobsView jobs={jobs.data} loading={jobs.isPending} failed={jobs.isError} onRetry={() => jobs.refetch()} onSelect={select} onHide={hideJob} />
              </PanelTabPanel>
            )}
          </>
        )}
      </SidePanel>

      <MapChrome
        mockScenario={mockScenario()}
        onSearch={() => setModal("search")}
        onHelp={() => setModal("help")}
        onZoom={(d) => map.current?.zoomBy(d)}
        onLocate={() => point && map.current?.placeMarker(point, true)}
        layers={layers}
        onLayer={(g, visible) => {
          setLayers({ ...layers, [g]: visible });
          map.current?.setLayer(g, visible);
        }}
        legend={{ fields: layers.fields && shown !== null, cut: layers.fields && shown !== null && shownCut, compare: layers.fields && compared !== null, cells: layers.cells && camera.zoom >= RESULTS_MIN_ZOOM && cells.length > 0, selected: shown !== null }}
        scaleKm={scaleKm(camera.lat, camera.zoom)}
      />
      {!noWebGL && <CursorPill cursor={cursor} />}
      {!noWebGL && !auth && !point && !shown && (
        <div className="map-hint glass" data-testid="map-hint">
          {ru.mapHint}
        </div>
      )}

      <MapPalette
        open={modal === "search"}
        onClose={() => setModal(null)}
        jobs={guest ? [] : (jobs.data ?? [])}
        cells={cells}
        regions={regions.data}
        onPoint={(p) => place(p, true)}
        onCell={(c) => {
          map.current?.fitTo(c.cell_geom);
          show(c.id);
        }}
        onRegion={chooseRegion}
        onPlace={(p) => map.current?.fitBox(p.bbox)}
        onJob={select}
        onLead={openLead}
        onAbout={openAbout}
      />
      {modal === "help" && <ShortcutsDialog onClose={() => setModal(null)} />}
      {modal === "lead" && <LeadDialog point={point} season={leadSeason} region={leadRegion} onSent={() => setLeadSent(true)} onClose={() => setModal(null)} />}
    </main>
  );
}
