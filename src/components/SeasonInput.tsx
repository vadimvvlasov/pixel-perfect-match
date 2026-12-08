import { Button, buttonVariants } from "@/components/ui/button";
import { formatDate, formatRange, ru } from "@/i18n/ru";
import { type Dates, type Hemisphere, WINDOW_DAYS, lastSeason, seasonLabel, seasonYears } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Term } from "./Term";

export interface SeasonInputProps {
  /** The dates that will be sent (the season's, or the custom ones). */
  dates: Dates;
  /** The chosen season's year; null: custom dates (chosen in «Подробнее»). */
  season: number | null;
  /** Of the point (the north without one): it decides the season's months. */
  hemisphere: Hemisphere;
  onSeason(year: number): void;
}

/**
 * The simple "Когда": a whole growing season of the point's hemisphere, the last ended one by default. Custom dates
 * (one date or an interval) are set in «Подробнее»; then this says so and offers the season back.
 */
export function SeasonInput({ dates, season, hemisphere, onSeason }: SeasonInputProps) {
  if (season === null) {
    const range = dates.mode === "one" ? `${formatDate(dates.start, true)} ± ${WINDOW_DAYS} дней` : formatRange(dates.start, dates.end);
    return (
      <div className="season-entry">
        <p className="season-dates" data-testid="custom-dates">
          {ru.customDates}: {dates.start ? range : "—"}
        </p>
        <Button variant="secondary" className="season-back" onClick={() => onSeason(lastSeason(hemisphere))}>
          {ru.backToSeason}
        </Button>
      </div>
    );
  }
  return (
    <div className="season-entry">
      <label htmlFor="season">
        <Term id="season">{ru.seasonField}</Term>
      </label>
      <select
        id="season"
        data-testid="season"
        className={cn(buttonVariants({ variant: "secondary" }), "season-select")}
        value={season}
        onChange={(e) => onSeason(Number(e.target.value))}
      >
        {seasonYears(hemisphere).map((y) => (
          <option key={y} value={y}>
            {seasonLabel(y, hemisphere)}
          </option>
        ))}
      </select>
      <p className="season-dates" data-testid="season-dates">
        {formatRange(dates.start, dates.end)}
      </p>
      <p className="season-hint">{ru.seasonHint[hemisphere]}</p>
    </div>
  );
}
