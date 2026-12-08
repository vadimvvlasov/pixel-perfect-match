import { buttonVariants } from "@/components/ui/button";
import { ru } from "@/i18n/ru";
import { BIN_WEEKS_CHOICES } from "@/lib/bins";
import { cn } from "@/lib/utils";

export interface BinWeeksInputProps {
  value: number;
  /** The value is the interval's default (not chosen by the person): it follows the interval. */
  auto: boolean;
  onChange(weeks: number): void;
}

/** «Недель в бине» of an interval request: the clearest date per bin of that many weeks; 0 = every clear date. */
export function BinWeeksInput({ value, auto, onChange }: BinWeeksInputProps) {
  const choices = BIN_WEEKS_CHOICES.includes(value) ? BIN_WEEKS_CHOICES : [...BIN_WEEKS_CHOICES, value]; // e.g. a job sent by the API
  return (
    <div className="bin-weeks">
      <label htmlFor="bin-weeks">{ru.binWeeks}</label>
      <select
        id="bin-weeks"
        data-testid="bin-weeks"
        className={cn(buttonVariants({ variant: "secondary" }), "bin-weeks-select")}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        {choices.map((n) => (
          <option key={n} value={n}>
            {n === 0 ? `0 — ${ru.allDates}` : n}
          </option>
        ))}
      </select>
      <p className="bin-weeks-hint">
        {ru.binHint}
        {auto && ` ${ru.binAuto}`}
      </p>
    </div>
  );
}
