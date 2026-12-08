import { Calculator } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatPriceHint, formatSeasonCells, formatUsd, ru } from "@/i18n/ru";
import { type Area, areaCells, type Price, priceOf, runpodPriceOf } from "@/lib/estimate";
import type { RegionsFile } from "@/lib/regions";
import { cn } from "@/lib/utils";
import type { VariantInfo } from "@/services/api";
import { Term } from "./Term";

export interface EstimatePanelProps {
  /** Undefined while regions.json loads (or when it failed: then the panel is not shown). */
  regions: RegionsFile | undefined;
  /** The country or region estimated; null: none chosen and the point is in none. */
  area: Area | null;
  /** A code of regions.json: a country ("US") or a region ("US-IA"). */
  onArea(code: string): void;
  /** The chosen variant: its figures give the GPU price, its CPU config's the price without a GPU. */
  variant: VariantInfo | undefined;
  /** False: only the cells, no AWS prices (a tester's key). */
  prices?: boolean;
}

/** «Оценка»: how many grid cells a whole region has and what one season of them would cost on AWS. */
export function EstimatePanel({ regions, area, onArea, variant, prices = true }: EstimatePanelProps) {
  if (!regions) return null;
  const select = cn(buttonVariants({ variant: "secondary" }), "estimate-select");
  const cells = area ? areaCells(area) : 0;
  const gpu = priceOf(cells, variant?.figures);
  const cpu = priceOf(cells, variant?.cpu_figures);
  const runpod = runpodPriceOf(cells, variant?.figures);
  return (
    <section className="estimate-section" data-testid="estimate">
      <h2 className="section-title">
        <Calculator />
        <Term id="estimate">{ru.estimate}</Term>
      </h2>
      <div className="estimate-pickers">
        <label htmlFor="estimate-country">{ru.estimateCountry}</label>
        <select id="estimate-country" data-testid="estimate-country" className={select} value={area?.country.code ?? ""} onChange={(e) => onArea(e.target.value)}>
          {!area && <option value="">—</option>}
          {regions.countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name_ru}
            </option>
          ))}
        </select>
        {area && (
          <>
            <label htmlFor="estimate-region">{ru.estimateRegion}</label>
            <select id="estimate-region" data-testid="estimate-region" className={select} value={area.region?.code ?? area.country.code} onChange={(e) => onArea(e.target.value)}>
              <option value={area.country.code}>{ru.estimateWholeCountry}</option>
              {[...area.country.regions]
                .sort((a, b) => a.name_ru.localeCompare(b.name_ru, "ru"))
                .map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name_ru}
                  </option>
                ))}
            </select>
          </>
        )}
      </div>
      {!area ? (
        <p className="estimate-hint">{ru.estimateChoose}</p>
      ) : (
        <>
          <p className="estimate-cells" data-testid="estimate-cells">
            {formatSeasonCells(cells)}
          </p>
          {!prices ? null : gpu || cpu || runpod ? (
            <dl className="estimate-prices">
              <PriceRow label={ru.estimateGpu} price={gpu} testId="estimate-gpu" />
              <PriceRow label={ru.estimateCpu} price={cpu} testId="estimate-cpu" />
              <PriceRow label={ru.estimateRunpod} price={runpod} testId="estimate-runpod" />
            </dl>
          ) : (
            <p className="estimate-hint" data-testid="estimate-none">
              {ru.estimateNoFigures}
            </p>
          )}
          {prices && <p className="estimate-hint">{ru.estimateNote}</p>}
        </>
      )}
    </section>
  );
}

function PriceRow({ label, price, testId }: { label: string; price: Price | null; testId: string }) {
  return (
    <div className="estimate-price">
      <dt>{label}</dt>
      {price ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <dd tabIndex={0} data-testid={testId} aria-description={formatPriceHint(price)}>
              ≈ {formatUsd(price.onDemandUsd)}
            </dd>
          </TooltipTrigger>
          <TooltipContent data-testid={`${testId}-hint`}>{formatPriceHint(price)}</TooltipContent>
        </Tooltip>
      ) : (
        <dd className="estimate-unknown" data-testid={testId}>
          —
        </dd>
      )}
    </div>
  );
}
