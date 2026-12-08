import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { ApiProvider, type FieldsApi, type Job, type ResultMeta } from "@/services/api";
import { DetailView } from "./DetailView";

const JOB: Job = {
  id: 7,
  lon: -93.58,
  lat: 42.03,
  date: "2025-07-15",
  start_date: "2025-06-30",
  end_date: "2025-07-30",
  variant: "sen2sr-da",
  bin_weeks: null,
  status: "running",
  message: null,
  cell: "15TWJ_0_8",
  scene_date: null,
  result_id: null,
  created_at: "2025-07-15T10:00:00Z",
};

const RESULT: ResultMeta = {
  id: 9,
  cell: "15TWJ_0_8",
  variant: "sen2sr-da",
  scene_date: null,
  start_date: "2025-06-30",
  end_date: "2025-07-30",
  n_images: 2,
  model_version: "v1",
  cell_geom: { type: "Polygon", coordinates: [[[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1], [0, 0]]] },
  n_fields: 0,
};

function withApi(children: ReactNode) {
  const api = { getFields: vi.fn(async () => ({ type: "FeatureCollection", features: [] })), getRunLog: vi.fn(), listResults: vi.fn(async () => []) } as unknown as FieldsApi;
  return (
    <QueryClientProvider client={new QueryClient()}>
      <ApiProvider api={api}>{children}</ApiProvider>
    </QueryClientProvider>
  );
}

const result = { result: RESULT, downloadUrl: () => "/x" };

describe("DetailView", () => {
  it("a job opens as a screen with «Назад»; its heading takes the focus", async () => {
    const onBack = vi.fn();
    render(<DetailView job={{ job: JOB, disconnected: false }} result={null} onBack={onBack} />);
    expect(screen.getByRole("heading", { name: "Расчёт" })).toHaveFocus();
    expect(screen.getByTestId("job-status")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Назад" }));
    expect(onBack).toHaveBeenCalledOnce();
  });

  it("a result: the owner's delete in the bar, only when given one", async () => {
    const { rerender } = render(withApi(<DetailView job={null} result={result} onBack={() => {}} />));
    expect(screen.getByRole("heading", { name: "Результат" })).toHaveFocus();
    expect(screen.getByTestId("result-panel")).toBeInTheDocument();
    expect(screen.queryByTestId("delete-result")).toBeNull(); // a member
    const onDelete = vi.fn();
    rerender(withApi(<DetailView job={null} result={result} onBack={() => {}} onDelete={onDelete} />));
    await userEvent.click(screen.getByRole("button", { name: "Удалить результат" }));
    expect(onDelete).toHaveBeenCalledOnce();
  });
});
