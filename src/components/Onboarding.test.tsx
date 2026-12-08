import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ru } from "@/i18n/ru";
import { Onboarding } from "./Onboarding";
import { withTerms } from "./Term";

const show = () =>
  render(
    <TooltipProvider>
      <Onboarding />
    </TooltipProvider>,
  );

describe("Onboarding", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it("shows the three steps on the first visit; «Понятно» leaves one line, remembered in this browser", async () => {
    const first = show();
    expect(screen.getAllByTestId("onboarding-step")).toHaveLength(3);
    await userEvent.click(screen.getByTestId("onboarding-done"));
    expect(screen.queryByTestId("onboarding")).toBeNull();
    expect(screen.getByTestId("explanation")).toHaveTextContent("Sentinel-2");
    first.unmount();

    show(); // the next visit
    expect(screen.queryByTestId("onboarding")).toBeNull();
    await userEvent.click(screen.getByTestId("onboarding-reopen"));
    expect(screen.getAllByTestId("onboarding-step")).toHaveLength(3);
  });

  it("the cross closes it too", async () => {
    show();
    await userEvent.click(screen.getByRole("button", { name: ru.close }));
    expect(screen.queryByTestId("onboarding")).toBeNull();
    expect(localStorage.getItem("fieldsr.onboarding-done")).toBe("1");
  });

  it("works with the storage blocked: shown, and closable", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    show();
    await userEvent.click(screen.getByTestId("onboarding-done"));
    expect(screen.getByTestId("explanation")).toBeInTheDocument();
  });

  it("a term explains itself on hover and on a tap", async () => {
    show();
    const term = screen.getAllByTestId("term-season")[0];
    await userEvent.hover(term);
    expect((await screen.findAllByText(ru.terms.season)).length).toBeGreaterThan(0);
    await userEvent.unhover(term);
    await userEvent.click(term);
    expect((await screen.findAllByText(ru.terms.season)).length).toBeGreaterThan(0);
  });
});

describe("withTerms", () => {
  it("turns the marks into terms and keeps the rest; an unknown term is plain text", () => {
    render(<TooltipProvider>{withTerms("a [[cell|ячейка]] b [[nope|слово]] c")}</TooltipProvider>);
    expect(screen.getByTestId("term-cell")).toHaveTextContent("ячейка");
    expect(screen.queryByTestId("term-nope")).toBeNull();
    expect(document.body).toHaveTextContent("a ячейка b слово c");
  });
});
