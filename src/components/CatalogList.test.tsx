import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Catalogue } from "@/lib/catalog";
import type { CatalogCell } from "@/services/api";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CatalogList } from "./CatalogList";

const cell = (id: string, result_id: number): CatalogCell => ({ cell: id, result_id, results: 1, end_date: "2025-09-30", bbox: [0, 0, 0.1, 0.1] });
const CATALOGUE: Catalogue = { countries: [], elsewhere: [cell("A_1", 1), cell("B_1", 2), cell("C_1", 3)] };

function renderList(onDelete?: (cells: string[]) => void) {
  const onCell = vi.fn();
  render(
    <TooltipProvider>
      <CatalogList catalogue={CATALOGUE} loading={false} failed={false} onRetry={() => {}} onRegion={() => {}} onCell={onCell} onDelete={onDelete} />
    </TooltipProvider>,
  );
  return { onCell };
}

describe("CatalogList", () => {
  it("a cell click shows it; without the owner's delete there is nothing to select", async () => {
    const { onCell } = renderList();
    expect(screen.queryByTestId("catalog-select")).toBeNull();
    await userEvent.click(screen.getByText("B_1"));
    expect(onCell).toHaveBeenCalledWith(CATALOGUE.elsewhere[1]);
  });

  it("a country (here «elsewhere») folds its list and unfolds it again; open at first", async () => {
    renderList();
    const heading = screen.getByTestId("catalog-country");
    expect(heading).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(heading);
    expect(heading).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("B_1")).toBeNull();
    await userEvent.click(heading);
    expect(screen.getByText("B_1")).toBeInTheDocument();
  });

  it("the owner selects cells and deletes them at once; «Готово» leaves the selection", async () => {
    const onDelete = vi.fn();
    const { onCell } = renderList(onDelete);
    await userEvent.click(screen.getByTestId("catalog-select"));
    expect(screen.queryByTestId("catalog-delete")).toBeNull(); // nothing selected yet
    await userEvent.click(screen.getByRole("checkbox", { name: /A_1/ }));
    await userEvent.click(screen.getByRole("checkbox", { name: /C_1/ }));
    await userEvent.click(screen.getByRole("checkbox", { name: /A_1/ })); // and back
    expect(screen.getByRole("checkbox", { name: /C_1/ })).toHaveAttribute("aria-checked", "true");
    expect(onCell).not.toHaveBeenCalled(); // selecting does not show
    await userEvent.click(screen.getByTestId("catalog-delete"));
    expect(onDelete).toHaveBeenCalledWith(["C_1"]);
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0); // back to the list

    await userEvent.click(screen.getByTestId("catalog-select"));
    await userEvent.click(screen.getByRole("checkbox", { name: /B_1/ }));
    expect(screen.getByTestId("catalog-delete")).toHaveTextContent("Удалить: 1 ячейка");
    await userEvent.click(screen.getByTestId("catalog-select")); // «Готово»
    expect(screen.queryByTestId("catalog-delete")).toBeNull();
    expect(onDelete).toHaveBeenCalledOnce();
  });
});
