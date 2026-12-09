import { ChevronRight, X } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import type { CompareMode } from "@/components/MapView";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useCellResults, useFields } from "@/hooks/queries";
import { formatArea, formatCompactDates, formatPercent, formatResultDates, ru } from "@/i18n/ru";
import { foundIn } from "@/lib/compare";
import { fieldStats } from "@/lib/field-stats";
import { guestVariantName } from "@/lib/variants";
import type { ResultMeta } from "@/services/api";

export interface ComparePanelProps {
  /** The result on the map. */
  result: ResultMeta;
  /** The result of the same cell drawn over it; null: no comparison. */
  compared: ResultMeta | null;
  mode: CompareMode;
  onCompare(other: ResultMeta | null): void;
  onMode(mode: CompareMode): void;
  guest?: boolean;
}

/** «Сравнить с другим результатом» under a result: another variant or interval of the cell, on the map and in a table. */
export function ComparePanel({ result, compared, mode, onCompare, onMode, guest = false }: ComparePanelProps) {
  const [open, setOpen] = useState(false);
  const others = useCellResults(result.cell, open && !compared);
  if (compared) return <Comparison a={result} b={compared} mode={mode} onMode={onMode} onStop={() => onCompare(null)} guest={guest} />;
  const choices = others.data?.filter((r) => r.id !== result.id) ?? [];
  return (
    <div className="compare">
      <Button variant="ghost" size="sm" className="run-log-toggle" aria-expanded={open} data-testid="compare-toggle" onClick={() => setOpen(!open)}>
        <ChevronRight className={open ? "rotate-90" : ""} />
        {ru.compareWith}
      </Button>
      {open && (
        <div className="compare-body">
          {others.isPending ? (
            <Skeleton className="h-10 w-full" />
          ) : others.isError ? (
            <p className="job-meta">{ru.networkError}</p>
          ) : choices.length === 0 ? (
            <p className="job-meta" data-testid="compare-none">
              {ru.compareNone}
            </p>
          ) : (
            <div className="compare-choices">
              {choices.map((r) => (
                <Button key={r.id} variant="ghost" className="compare-choice" data-testid="compare-choice" onClick={() => onCompare(r)}>
                  <span className={guest ? undefined : "font-mono"}>{guest ? guestVariantName(r.variant) : r.variant}</span>
                  <span>
                    {formatResultDates(r)} · {r.n_fields ?? 0} {ru.fields}
                  </span>
                </Button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Comparison({ a, b, mode, onMode, onStop, guest = false }: { a: ResultMeta; b: ResultMeta; mode: CompareMode; onMode(m: CompareMode): void; onStop(): void; guest?: boolean }) {
  const fa = useFields(a.id);
  const fb = useFields(b.id);
  const table = useMemo(() => {
    if (!fa.data || !fb.data) return null;
    return { sa: fieldStats(fa.data), sb: fieldStats(fb.data), inB: foundIn(fa.data, fb.data), inA: foundIn(fb.data, fa.data) };
  }, [fa.data, fb.data]);
  const pct = (f: number | null) => (f === null ? "—" : formatPercent(f));
  const median = (m: number | null) => (m === null ? "—" : formatArea(m));
  return (
    <div className="compare" data-testid="comparison">
      <div className="compare-heading">
        <span className="run-log-heading">{ru.compare}</span>
        <ToggleGroup className="segment" type="single" aria-label={ru.compare} value={mode} onValueChange={(m) => m && onMode(m as CompareMode)}>
          <ToggleGroupItem value="overlay" className={mode === "overlay" ? "is-active" : "is-inactive"}>
            {ru.overlay}
          </ToggleGroupItem>
          <ToggleGroupItem value="swipe" className={mode === "swipe" ? "is-active" : "is-inactive"}>
            {ru.swipe}
          </ToggleGroupItem>
        </ToggleGroup>
        <Button variant="ghost" size="icon" className="copy-version" aria-label={ru.compareStop} title={ru.compareStop} data-testid="compare-stop" onClick={onStop}>
          <X />
        </Button>
      </div>
      <div className="compare-body">
        {mode === "swipe" && <p className="job-meta">{ru.swipeHint}</p>}
        {!table ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <table className="compare-table" data-testid="compare-table">
            <thead>
              <tr>
                <th />
                <th>
                  <span className="compare-dot compare-dot-a" />
                  {ru.shownResult}
                </th>
                <th>
                  <span className="compare-dot compare-dot-b" />
                  {ru.comparedResult}
                </th>
              </tr>
            </thead>
            <tbody>
              <Row
                label={ru.method}
                a={<span className={guest ? undefined : "font-mono"}>{guest ? guestVariantName(a.variant) : a.variant}</span>}
                b={<span className={guest ? undefined : "font-mono"}>{guest ? guestVariantName(b.variant) : b.variant}</span>}
              />
              <Row label={ru.datesRow} a={formatCompactDates(a)} b={formatCompactDates(b)} />
              <Row label={ru.imagesRow} a={a.n_images ?? "—"} b={b.n_images ?? "—"} />
              <Row label={ru.fieldsRow} a={table.sa.count} b={table.sb.count} testid="compare-count" />
              <Row label={ru.totalArea} a={formatArea(table.sa.totalHa)} b={formatArea(table.sb.totalHa)} />
              <Row label={ru.medianArea} a={median(table.sa.medianHa)} b={median(table.sb.medianHa)} />
              <Row label={ru.cutFields} a={table.sa.cut} b={table.sb.cut} />
              <Row label={ru.foundInOther} hint={ru.foundInOtherHint} a={pct(table.inB)} b={pct(table.inA)} testid="compare-found" />
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function Row({ label, hint, a, b, testid }: { label: string; hint?: string; a: ReactNode; b: ReactNode; testid?: string }) {
  return (
    <tr data-testid={testid}>
      <td title={hint}>{label}</td>
      <td>{a}</td>
      <td>{b}</td>
    </tr>
  );
}
