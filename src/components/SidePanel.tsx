import { PanelLeftClose, PanelLeftOpen, Plus, ScanLine } from "lucide-react";
import type { ReactNode } from "react";
import { AccountMenu } from "@/components/AccountMenu";
import { type PanelTab, PanelTabList } from "@/components/PanelTabs";
import { Button } from "@/components/ui/button";
import { Tabs } from "@/components/ui/tabs";
import { ru } from "@/i18n/ru";

export type Snap = "peek" | "half" | "full";

export interface SidePanelProps {
  collapsed: boolean;
  onCollapsed(collapsed: boolean): void;
  /** The phone's bottom sheet: how far it is pulled up. */
  snap: Snap;
  onSnap(snap: Snap): void;
  onNewRequest(): void;
  email: string | null;
  /** The line under the email: role, access end, jobs left. */
  account: string | null;
  /** Jobs in progress: a counter on the rail while the panel is collapsed. */
  active?: number;
  /**
   * The tabs in the header (the children are their `PanelTabPanel`s); none while the person is not signed in.
   * `onValue` is called on every click on a tab, the open one too.
   */
  tabs?: { value: PanelTab; onValue(tab: PanelTab): void } | null;
  /** A line under the tabs that does not scroll away: the jobs in progress. */
  strip?: ReactNode;
  /** The public demo has no jobs tab and shows its invitation under the header. */
  guest?: boolean;
  banner?: ReactNode;
  onLead?(): void;
  onAbout?(): void;
  children: ReactNode;
}

const NEXT: Record<Snap, Snap> = { half: "full", full: "peek", peek: "half" };

/** The floating left panel (a bottom sheet on phones) or, collapsed, an icon rail. */
export function SidePanel({ collapsed, onCollapsed, snap, onSnap, onNewRequest, email, account, active = 0, tabs, strip, guest = false, banner, onLead, onAbout, children }: SidePanelProps) {
  if (collapsed)
    return (
      <nav className="rail glass">
        <div className="brand-symbol">
          <ScanLine />
        </div>
        <Button variant="ghost" size="icon" className="relative" aria-label={ru.expand} title={active ? ru.activeTitle(active) : ru.expand} onClick={() => onCollapsed(false)}>
          <PanelLeftOpen />
          {active > 0 && (
            <span className="rail-badge" data-testid="rail-active">
              {active}
            </span>
          )}
        </Button>
        <Button variant="ghost" size="icon" aria-label={ru.newRequest} title={ru.newRequest} onClick={onNewRequest}>
          <Plus />
        </Button>
      </nav>
    );
  const choose = (v: string) => {
    tabs?.onValue(v as PanelTab);
    if (snap === "peek") onSnap("half"); // the phone's sheet shows what was chosen
  };
  const panel = (
    <aside className={`side-panel glass snap-${snap}`}>
      <Button
        variant="ghost"
        className="mobile-handle"
        aria-label={ru.expand}
        onPointerDown={(e) => {
          e.currentTarget.dataset.startY = String(e.clientY);
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerUp={(e) => {
          const delta = e.clientY - Number(e.currentTarget.dataset.startY);
          if (Math.abs(delta) > 25) {
            onSnap(delta < 0 ? "full" : "peek"); // a swipe up or down
            e.preventDefault();
          }
        }}
        onClick={() => onSnap(NEXT[snap])}
      >
        <span />
      </Button>
      <header className="panel-header">
        <div className="brand">
          <div className="brand-symbol">
            <ScanLine strokeWidth={1.5} />
          </div>
          <div>
            <h1>{ru.title}</h1>
            <div className="brand-subtitle">{ru.subtitle}</div>
          </div>
          <AccountMenu email={email} account={account} guest={guest} onLead={onLead} onAbout={onAbout} />
          <Button variant="ghost" size="icon" className="panel-collapse" title={ru.collapse} aria-label={ru.collapse} onClick={() => onCollapsed(true)}>
            <PanelLeftClose />
          </Button>
        </div>
        {tabs && <PanelTabList active={active} onPick={(t) => choose(t)} guest={guest} />}
        {strip}
      </header>
      {banner}
      <div className="panel-content">{children}</div>
    </aside>
  );
  if (!tabs) return panel;
  return (
    <Tabs asChild value={tabs.value} onValueChange={choose}>
      {panel}
    </Tabs>
  );
}
