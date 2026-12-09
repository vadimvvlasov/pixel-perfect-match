import { ArrowUpRight, CalendarDays, Clock3, Cpu, Crosshair, Grid2X2, Loader2, MapPin, Sparkles } from "lucide-react";
import { type Ref, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatCellPrice, formatCells, formatDuration, ru } from "@/i18n/ru";
import { type Dates, type Hemisphere, datesError } from "@/lib/dates";
import { priceOf, runpodPriceOf } from "@/lib/estimate";
import { formatLatLon as fmt, type LonLat, parseCoords } from "@/lib/geo";
import type { VariantCatalog, VariantId } from "@/services/api";
import { BinWeeksInput } from "./BinWeeksInput";
import { DatesInput } from "./DatesInput";
import { ModelLine } from "./ModelLine";
import { MoreOptions } from "./MoreOptions";
import { SeasonInput } from "./SeasonInput";
import { Term } from "./Term";
import { VariantPicker, variantError } from "./VariantPicker";

export interface PointFormProps {
  /** False: no price of a cell (a tester's key); the catalog has no AWS cost then, but the RunPod one is from the time. */
  prices?: boolean;
  point: LonLat | null;
  /** A point typed or pasted (`fly`: move the map there). */
  onPoint(p: LonLat, fly: boolean): void;
  /** The dates that will be sent: the season's or the custom ones. */
  dates: Dates;
  /** Custom dates (one date or an interval), set in «Подробнее». */
  onDates(d: Dates): void;
  /** The chosen season's year; null: custom dates. Only with intervals enabled (else one date, as before). */
  season: number | null;
  hemisphere: Hemisphere;
  onSeason(year: number): void;
  intervalsEnabled: boolean;
  /** Weeks per bin of an interval request (shown only for an interval, when intervals are enabled). */
  binWeeks: number;
  /** `binWeeks` is the interval's default, not chosen by the person. */
  binAuto: boolean;
  onBinWeeks(weeks: number): void;
  /** `GET /api/variants` (undefined while loading) and whether it failed. */
  catalog: VariantCatalog | undefined;
  catalogFailed: boolean;
  variantId: VariantId | null;
  onVariant(id: VariantId): void;
  /** A job is being created (a job in progress does not block the next one). */
  busy: boolean;
  onSubmit(): void;
  /** Why the last submit failed ("" when it did not). */
  error: string;
  /** The public demo: the submit opens a lead request, never creates a job. */
  guest?: boolean;
  /** The point's region, for the value estimate shown before the request. */
  regionName?: string | null;
  regionCells?: number | null;
  inputRef?: Ref<HTMLInputElement>;
}

/**
 * Where, when and with what: the point (map click, typed or pasted), the season, the model line, "Найти поля". Folded
 * behind «Подробнее»: custom dates (one date or an interval), the weeks per bin and the variant cards («Способ
 * расчёта»). With intervals off (a rollback) "Когда" is one date, as before the season.
 */
export function PointForm(props: PointFormProps) {
  const { point, onPoint, dates, onDates, intervalsEnabled, binWeeks, binAuto, onBinWeeks, busy, onSubmit, error, inputRef, guest = false } = props;
  const { catalog, catalogFailed, variantId, onVariant, season, hemisphere, onSeason, prices = true } = props;
  const [text, setText] = useState("");
  const [unreadable, setUnreadable] = useState(false);
  useEffect(() => {
    if (point) setText(fmt(point)); // a click on the map or a pasted point shows in the field
    else setText("");
  }, [point]);

  function apply(value = text) {
    if (!value.trim()) return;
    const p = parseCoords(value);
    setUnreadable(!p);
    if (p) onPoint(p, true);
  }

  // fieldsr's cost is of one season cell: with custom dates it is not shown
  const figures = prices && intervalsEnabled && season !== null ? catalog?.variants.find((v) => v.id === variantId)?.figures : null;
  const aws = priceOf(1, figures);
  const runpod = runpodPriceOf(1, figures);
  const dateError = datesError(dates);
  const reason = busy ? ru.calculating : !point ? ru.choosePoint : (dateError ?? (guest ? null : variantError(catalog, variantId)) ?? "");
  return (
    <>
      <section>
        <h2 className="section-title">
          <MapPin />
          {ru.where}
          <span className="section-number">01</span>
        </h2>
        <label htmlFor="point" className="point-label">
          {ru.point}
        </label>
        <div className="point-entry">
          <input
            id="point"
            ref={inputRef}
            className="field-input font-mono"
            data-testid="point-input"
            inputMode="decimal"
            placeholder={ru.placeholder}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onPaste={(e) => {
              const p = parseCoords(e.clipboardData.getData("text"));
              if (p) {
                e.preventDefault(); // pasted coordinates apply at once
                setUnreadable(false);
                setText(fmt(p));
                onPoint(p, true);
              }
            }}
            onKeyDown={(e) => e.key === "Enter" && apply()}
            onBlur={() => apply()}
          />
          <Crosshair className="input-cross" />
        </div>
        {unreadable && <p className="error-text">{ru.coordinateError}</p>}
      </section>

      <section className="date-section">
        <h2 className="section-title">
          <CalendarDays />
          {ru.when}
          <span className="section-number">02</span>
        </h2>
        {intervalsEnabled ? (
          <SeasonInput dates={dates} season={season} hemisphere={hemisphere} onSeason={onSeason} />
        ) : (
          <DatesInput value={dates} onChange={onDates} intervalsEnabled={false} />
        )}
      </section>

      <ModelLine catalog={catalog} failed={catalogFailed} variantId={variantId} guest={guest} />

      <MoreOptions>
        {intervalsEnabled && (
          <section className="custom-dates-section">
            <h2 className="section-title">
              <CalendarDays />
              {ru.customDates}
            </h2>
            <p className="season-hint">{ru.customDatesHint}</p>
            <DatesInput value={dates} onChange={onDates} intervalsEnabled />
          </section>
        )}
        {intervalsEnabled && dates.mode === "interval" && <BinWeeksInput value={binWeeks} auto={binAuto} onChange={onBinWeeks} />}
        <section className="method-section">
          <h2 className="section-title">
            <Cpu />
            <Term id="method">{ru.method}</Term>
          </h2>
          <VariantPicker catalog={catalog} failed={catalogFailed} value={variantId} onChange={onVariant} guest={guest} />
        </section>
      </MoreOptions>

      {guest && point && (
        <div className="guest-point-estimate" data-testid="guest-point-estimate">
          <span><Grid2X2 />{ru.guestCell}</span>
          {props.regionName && <span>{props.regionName}: {formatCells(props.regionCells ?? 0)}</span>}
          {figures?.time_x99 && <span>{ru.guestCellTime(formatDuration(figures.time_x99.cold_s))}</span>}
        </div>
      )}

      <div className="submit-area">
        <Tooltip>
          <TooltipTrigger asChild>
            <div tabIndex={reason ? 0 : -1}>
              <Button className="submit-button" data-testid="submit" disabled={!!reason} onClick={onSubmit}>
                {busy ? <Loader2 className="animate-spin" /> : <Sparkles />}
                {guest ? ru.guestSubmit : ru.submit}
                {!busy && <ArrowUpRight className="ml-auto" />}
              </Button>
            </div>
          </TooltipTrigger>
          {reason && <TooltipContent>{reason}</TooltipContent>}
        </Tooltip>
        {(aws || runpod) && (
          <div className="cell-price" data-testid="cell-price">
            {formatCellPrice(aws, runpod)}
          </div>
        )}
        <div className="submit-hint">
          <Clock3 />
          {guest ? ru.guestSubmitHint : ru.progress}
        </div>
        {error && <div className="error-text">{error}</div>}
      </div>
    </>
  );
}
