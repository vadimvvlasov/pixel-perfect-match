import { isPanelTab, type PanelTab } from "@/components/PanelTabs";

/**
 * What the address keeps of the side panel: the open tab and the job or result shown over it, e.g.
 * `#tab=jobs&job=12&result=34`. The browser's «Назад» closes a job or result opened in the page, and a link (or a
 * reload) opens it again. A job is the signed-in person's own; its result goes along, so a link shows the fields to
 * anyone who signs in.
 */
export interface Route {
  about?: boolean;
  lead?: boolean;
  tab?: PanelTab;
  job?: number;
  result?: number;
}

const id = (v: string | null) => (v !== null && /^[1-9]\d{0,15}$/.test(v) ? Number(v) : undefined);

/** The route of `location.hash`; what is missing or unreadable is left out. */
export function parseRoute(hash: string): Route {
  if (hash === "#about") return { about: true };
  if (hash === "#lead") return { lead: true };
  const q = new URLSearchParams(hash.replace(/^#/, ""));
  const tab = q.get("tab");
  const route: Route = {};
  if (isPanelTab(tab)) route.tab = tab;
  const job = id(q.get("job"));
  if (job) route.job = job;
  const result = id(q.get("result"));
  if (result) route.result = result;
  return route;
}

export function formatRoute(r: Route): string {
  if (r.about) return "#about";
  if (r.lead) return "#lead";
  const parts = [r.tab && `tab=${r.tab}`, r.job && `job=${r.job}`, r.result && `result=${r.result}`].filter(Boolean);
  return parts.length ? `#${parts.join("&")}` : "";
}

/**
 * What is shown over the tabs: the job, or the result without a job; "" for a tab alone. Opening another one is a step
 * of the browser's history, a tab or a job's result arriving is not.
 */
export function detailOf(hash: string): string {
  const r = parseRoute(hash);
  return r.about ? "about" : r.job ? `job=${r.job}` : r.result ? `result=${r.result}` : "";
}
