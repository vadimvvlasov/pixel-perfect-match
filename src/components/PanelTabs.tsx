import type { ReactNode } from "react";
import { TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ru } from "@/i18n/ru";

/** The side panel's screens, one per task: a new request, what is computed already, the person's jobs. */
export type PanelTab = "calc" | "catalog" | "jobs";

const TABS: PanelTab[] = ["calc", "catalog", "jobs"];
const LABEL: Record<PanelTab, string> = { calc: ru.tabCalc, catalog: ru.tabCatalog, jobs: ru.tabJobs };
const KEY = "fieldsr.panel-tab";

export const isPanelTab = (v: unknown): v is PanelTab => TABS.includes(v as PanelTab);

/** The tab open last in this browser; «Расчёт» on a first visit. */
export function storedTab(): PanelTab {
  try {
    const v = localStorage.getItem(KEY);
    return isPanelTab(v) ? v : "calc";
  } catch {
    return "calc"; // storage blocked
  }
}

export function storeTab(tab: PanelTab) {
  try {
    localStorage.setItem(KEY, tab);
  } catch {
    // a convenience only
  }
}

/**
 * The segmented control on top of the panel; «Мои расчёты» counts the jobs in progress. `onPick`: every click on a tab,
 * the open one too (it closes a detail view over it; Radix reports changes only).
 */
export function PanelTabList({ active, onPick, guest = false }: { active: number; onPick?(tab: PanelTab): void; guest?: boolean }) {
  return (
    <TabsList className="panel-tabs" aria-label={ru.tabsLabel}>
      {TABS.filter((t) => !guest || t !== "jobs").map((t) => (
        <TabsTrigger key={t} value={t} data-testid={`tab-${t}`} onClick={() => onPick?.(t)}>
          {LABEL[t]}
          {t === "jobs" && active > 0 && (
            <span className="tab-badge" data-testid="tab-jobs-active" aria-label={ru.activeJobs(active)}>
              {active}
            </span>
          )}
        </TabsTrigger>
      ))}
    </TabsList>
  );
}

/**
 * One tab's screen. All stay mounted (a half-filled form, an opened region keep their state), the inactive ones
 * `hidden`; `tab` null: a detail view covers them all.
 */
export function PanelTabPanel({ value, tab, children }: { value: PanelTab; tab: PanelTab | null; children: ReactNode }) {
  return (
    <TabsContent value={value} forceMount hidden={value !== tab} data-testid={`panel-${value}`}>
      {children}
    </TabsContent>
  );
}
