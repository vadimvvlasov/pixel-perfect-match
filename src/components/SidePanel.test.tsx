import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { type PanelTab, PanelTabPanel, storedTab, storeTab } from "./PanelTabs";
import { SidePanel, type Snap } from "./SidePanel";

function Panel({ active = 0, snap = "half", onSnap = () => {} }: { active?: number; snap?: Snap; onSnap?(s: Snap): void }) {
  const [tab, setTab] = useState<PanelTab>("calc");
  return (
    <SidePanel collapsed={false} onCollapsed={() => {}} snap={snap} onSnap={onSnap} onNewRequest={() => {}} email="a@b.c" account={null} active={active} tabs={{ value: tab, onValue: setTab }}>
      <PanelTabPanel value="calc" tab={tab}>
        the form
      </PanelTabPanel>
      <PanelTabPanel value="catalog" tab={tab}>
        the catalogue
      </PanelTabPanel>
      <PanelTabPanel value="jobs" tab={tab}>
        the jobs
      </PanelTabPanel>
    </SidePanel>
  );
}

describe("SidePanel tabs", () => {
  it("one tab per task; a click shows its screen, the others stay mounted but hidden", async () => {
    render(<Panel />);
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["Расчёт", "Посчитано", "Мои расчёты"]);
    expect(screen.getByRole("tab", { name: "Расчёт" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByTestId("panel-calc")).toBeVisible();
    expect(screen.getByTestId("panel-catalog")).not.toBeVisible();
    await userEvent.click(screen.getByRole("tab", { name: "Посчитано" }));
    expect(screen.getByTestId("panel-catalog")).toBeVisible();
    expect(screen.getByTestId("panel-calc")).not.toBeVisible();
    expect(screen.getByTestId("panel-calc")).toHaveTextContent("the form");
  });

  it("«Мои расчёты» counts the jobs in progress", () => {
    const { rerender } = render(<Panel />);
    expect(screen.queryByTestId("tab-jobs-active")).toBeNull();
    rerender(<Panel active={2} />);
    expect(screen.getByTestId("tab-jobs-active")).toHaveTextContent("2");
    expect(screen.getByTestId("tab-jobs-active")).toHaveAccessibleName("2 в работе");
  });

  it("a tab chosen on the phone's pulled-down sheet pulls it up", async () => {
    const onSnap = vi.fn();
    render(<Panel snap="peek" onSnap={onSnap} />);
    await userEvent.click(screen.getByRole("tab", { name: /Мои расчёты/ }));
    expect(onSnap).toHaveBeenCalledWith("half");
  });

  it("no tabs while signed out", () => {
    render(
      <SidePanel collapsed={false} onCollapsed={() => {}} snap="half" onSnap={() => {}} onNewRequest={() => {}} email={null} account={null}>
        sign in
      </SidePanel>,
    );
    expect(screen.queryAllByRole("tab")).toHaveLength(0);
  });

  it("the last tab is remembered in this browser; «Расчёт» on a first visit or with storage blocked", () => {
    expect(storedTab()).toBe("calc");
    storeTab("jobs");
    expect(storedTab()).toBe("jobs");
    localStorage.setItem("fieldsr.panel-tab", "nonsense");
    expect(storedTab()).toBe("calc");
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(storedTab()).toBe("calc");
    vi.restoreAllMocks();
  });
});
