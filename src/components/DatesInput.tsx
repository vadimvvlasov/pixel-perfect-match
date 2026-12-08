import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Button, buttonVariants } from "@/components/ui/button";
import { ru } from "@/i18n/ru";
import { type Dates, FIRST_SCENE, datesError, lastSeasonYear, today, usSeason, wholeYear } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { RequestDatePicker } from "./RequestDatePicker";

export interface DatesInputProps {
  value: Dates;
  onChange(d: Dates): void;
  /** The runner understands intervals; otherwise the mode is shown but disabled. */
  intervalsEnabled: boolean;
}

/**
 * "Когда": one date, or an interval with presets (US season, whole year) for a chosen year. The calendars are
 * popovers; the native date inputs stay (visually hidden) for tests and for typing.
 */
export function DatesInput({ value, onChange, intervalsEnabled }: DatesInputProps) {
  const now = today();
  const interval = value.mode === "interval";
  const year = Number((value.start || now).slice(0, 4));
  const error = datesError(value, now);
  const years = Array.from({ length: Number(now.slice(0, 4)) - Number(FIRST_SCENE.slice(0, 4)) + 1 }, (_, i) => Number(now.slice(0, 4)) - i);

  /** Another year for the presets: the whole year stays the whole year, anything else becomes that year's season. */
  function setYear(y: number) {
    const whole = wholeYear(year, now);
    const isWhole = value.start === whole.start && value.end === whole.end;
    onChange({ mode: "interval", ...(isWhole ? wholeYear(y, now) : usSeason(y, now)) });
  }

  function setMode(mode: Dates["mode"]) {
    if (mode === value.mode) return;
    // switching to an interval starts from the season of the chosen date's year (or the last complete one)
    const seasonYear = value.start && value.start.slice(0, 4) < now.slice(0, 4) ? Number(value.start.slice(0, 4)) : lastSeasonYear(now);
    onChange(mode === "interval" ? { mode, ...usSeason(seasonYear, now) } : { mode, start: value.start, end: value.start });
  }

  const native = (label: string, testid: string, v: string, set: (s: string) => void) => (
    <input className="sr-only" type="date" tabIndex={-1} aria-label={label} data-testid={testid} min="2017-01-01" max={now} value={v} onChange={(e) => set(e.target.value)} />
  );

  return (
    <>
      <ToggleGroup className="segment" type="single" aria-label={ru.when} value={value.mode} onValueChange={(m) => m && setMode(m as Dates["mode"])}>
        <ToggleGroupItem value="one" className={!interval ? "is-active" : "is-inactive"}>
          {ru.single}
        </ToggleGroupItem>
        <ToggleGroupItem value="interval" className={interval ? "is-active" : "is-inactive"} disabled={!intervalsEnabled}>
          {ru.interval}
        </ToggleGroupItem>
      </ToggleGroup>
      {!intervalsEnabled && <p className="submit-hint">{ru.intervalDisabled}</p>}

      {!interval ? (
        <div className="date-entry">
          <RequestDatePicker start={value.start} onStart={(d) => onChange({ ...value, start: d, end: d })} />
          {native(ru.date, "date-input", value.start, (d) => onChange({ ...value, start: d, end: d }))}
        </div>
      ) : (
        <>
          {native("Начало интервала", "interval-start", value.start, (d) => onChange({ ...value, start: d }))}
          {native("Конец интервала", "interval-end", value.end, (d) => onChange({ ...value, end: d }))}
          <div className="presets">
            <select className={cn(buttonVariants({ variant: "secondary" }), "preset-year")} aria-label={ru.presetYear} value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <Button variant="secondary" onClick={() => onChange({ mode: "interval", ...usSeason(year, now) })}>
              {ru.season}
            </Button>
            <Button variant="secondary" onClick={() => onChange({ mode: "interval", ...wholeYear(year, now) })}>
              {ru.year}
            </Button>
          </div>
          <RequestDatePicker range start={value.start} end={value.end} onStart={(d) => onChange({ ...value, start: d })} onEnd={(d) => onChange({ ...value, end: d })} />
        </>
      )}
      {error && value.start && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
