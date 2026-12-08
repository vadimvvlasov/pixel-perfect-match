import { ChevronRight, Library, Square, SquareCheck, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatCatalogCell, formatCells, ru } from "@/i18n/ru";
import type { Catalogue } from "@/lib/catalog";
import type { Region } from "@/lib/regions";
import type { CatalogCell } from "@/services/api";
import { Term } from "./Term";

export interface CatalogListProps {
  /** Undefined while the catalogue or the regions load. */
  catalogue: Catalogue | undefined;
  loading: boolean;
  failed: boolean;
  onRetry(): void;
  /** A click on a region: the map shows it (the list of its cells opens or closes). */
  onRegion(region: Region): void;
  /** A click on a cell: its newest result is shown. */
  onCell(cell: CatalogCell): void;
  /**
   * The owner's delete of every result of the selected cells (none: not offered). «Выбрать» turns the cells into
   * checkboxes; the selection is cleared when the delete is sent.
   */
  onDelete?(cells: string[]): void;
}

/** The fold key of the cells in no country of regions.json (not a country code: those are two letters). */
const ELSEWHERE = "elsewhere";

/** A country's heading (or «elsewhere»): a click folds or unfolds its list. */
function CountryName({ name, count, open, onToggle }: { name: string; count: number; open: boolean; onToggle(): void }) {
  return (
    <Button variant="ghost" className="catalog-country-name" data-testid="catalog-country" aria-expanded={open} onClick={onToggle}>
      <ChevronRight className="catalog-chevron" />
      <span className="catalog-country-title">{name}</span>
      <span className="catalog-country-count">{formatCells(count)}</span>
    </Button>
  );
}

/** A set with `key` added, or removed if it was there. */
const toggled = (s: ReadonlySet<string>, key: string) => (s.has(key) ? new Set([...s].filter((k) => k !== key)) : new Set([...s, key]));

/** «Посчитано»: every computed cell, country → region → cells. */
export function CatalogList({ catalogue, loading, failed, onRetry, onRegion, onCell, onDelete }: CatalogListProps) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  // countries are open until folded (their regions are the list); «elsewhere» is folded as ELSEWHERE
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const total = catalogue ? catalogue.countries.reduce((n, c) => n + c.computed, 0) + catalogue.elsewhere.length : 0;
  const toggle = (code: string) => setOpen((s) => toggled(s, code));
  const select = (on: boolean) => {
    setSelecting(on);
    setSelected(new Set());
  };
  const cells = (list: CatalogCell[]) =>
    list.map((c) =>
      selecting ? (
        <Button
          key={c.cell}
          variant="ghost"
          className="catalog-cell"
          data-testid="catalog-cell"
          role="checkbox"
          aria-checked={selected.has(c.cell)}
          onClick={() => setSelected((s) => toggled(s, c.cell))}
        >
          <span className="catalog-cell-check">
            {selected.has(c.cell) ? <SquareCheck /> : <Square />}
            {c.cell}
          </span>
          <span className="catalog-cell-dates">{formatCatalogCell(c)}</span>
        </Button>
      ) : (
        <Button key={c.cell} variant="ghost" className="catalog-cell" data-testid="catalog-cell" onClick={() => onCell(c)}>
          <span>{c.cell}</span>
          <span className="catalog-cell-dates">{formatCatalogCell(c)}</span>
        </Button>
      ),
    );
  return (
    <section className="history-section" data-testid="catalog">
      <div className="history-heading">
        <h2 className="section-title">
          <Library className="!text-muted-foreground" />
          <Term id="catalog">{ru.catalog}</Term>
        </h2>
        <span className="catalog-heading-end">
          {onDelete && total > 0 && (
            <Button variant="ghost" size="sm" className="catalog-select" data-testid="catalog-select" aria-pressed={selecting} title={selecting ? undefined : ru.catalogSelectHint} onClick={() => select(!selecting)}>
              {selecting ? ru.catalogSelectDone : ru.catalogSelect}
            </Button>
          )}
          <span className="history-counter" title={ru.catalogCounter}>
            {total}
          </span>
        </span>
      </div>
      {selecting && selected.size > 0 && (
        <Button
          variant="destructive"
          size="sm"
          className="catalog-delete"
          data-testid="catalog-delete"
          title={ru.deleteHint}
          onClick={() => {
            onDelete?.([...selected]);
            select(false);
          }}
        >
          <Trash2 />
          {ru.catalogDelete(selected.size)}
        </Button>
      )}
      {loading ? (
        <div className="skeleton-line" />
      ) : failed || !catalogue ? (
        <>
          <p className="error-text">{ru.networkError}</p>
          <Button variant="outline" onClick={onRetry}>
            {ru.retry}
          </Button>
        </>
      ) : total === 0 ? (
        <p className="catalog-empty">{ru.catalogEmpty}</p>
      ) : (
        <>
          {catalogue.countries.map(({ country, computed, regions }) => (
            <div key={country.code} className="catalog-country">
              <CountryName name={country.name_ru} count={computed} open={!folded.has(country.code)} onToggle={() => setFolded((s) => toggled(s, country.code))} />
              {!folded.has(country.code) && regions.map(({ region, cells: list }) => (
                <div key={region.code}>
                  <Button
                    variant="ghost"
                    className="catalog-region"
                    data-testid="catalog-region"
                    aria-expanded={open.has(region.code)}
                    onClick={() => {
                      toggle(region.code);
                      onRegion(region);
                    }}
                  >
                    <ChevronRight className="catalog-chevron" />
                    <span className="catalog-region-name">{region.name_ru}</span>
                    <span className="catalog-region-count" title={ru.catalogOfRegion}>
                      {list.length} {ru.of} {region.cells.toLocaleString("ru-RU")}
                    </span>
                  </Button>
                  {open.has(region.code) && <div className="catalog-cells">{cells(list)}</div>}
                </div>
              ))}
            </div>
          ))}
          {catalogue.elsewhere.length > 0 && (
            <div className="catalog-country">
              <CountryName name={ru.catalogElsewhere} count={catalogue.elsewhere.length} open={!folded.has(ELSEWHERE)} onToggle={() => setFolded((s) => toggled(s, ELSEWHERE))} />
              {!folded.has(ELSEWHERE) && <div className="catalog-cells">{cells(catalogue.elsewhere)}</div>}
            </div>
          )}
        </>
      )}
    </section>
  );
}
