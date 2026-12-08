import { ChevronDown, ChevronRight, Loader2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatJobDates, formatQueueAhead, ru } from "@/i18n/ru";
import { orderJobs } from "@/lib/job-order";
import { FINISHED, type Job } from "@/services/api";
import { StatusBadge } from "./StatusBadge";

export interface ActiveJobsProps {
  jobs: Job[] | undefined;
  /** The job whose card is open below the form. */
  followedId: number | null;
  /** A click on a row: follow that job (its card with the stages). */
  onSelect(job: Job): void;
}

/**
 * The jobs in progress, under the panel's tabs: one line with how many and how many still wait in the queue; a click
 * unfolds one row each. Shown only while there are any, so it is seen on every tab.
 */
export function ActiveJobs({ jobs, followedId, onSelect }: ActiveJobsProps) {
  const [open, setOpen] = useState(false);
  const active = orderJobs((jobs ?? []).filter((j) => !FINISHED.includes(j.status)));
  if (!active.length) return null;
  const queued = active.filter((j) => j.status === "queued").length;
  return (
    <section className="active-jobs" data-testid="active-jobs-bar" data-open={open}>
      <button type="button" className="active-jobs-heading" aria-expanded={open} title={ru.activeShow} data-testid="active-jobs-toggle" onClick={() => setOpen(!open)}>
        <Loader2 className="animate-spin" />
        <span data-testid="active-jobs-total">{ru.activeTitle(active.length)}</span>
        <span className="active-jobs-split" data-testid="active-jobs-split">
          {ru.activeSplit(active.length - queued, queued)}
        </span>
        <ChevronDown className="active-jobs-chevron" />
      </button>
      {open && active.map((j) => (
        <Button key={j.id} variant="ghost" className="active-job-row" data-testid="active-job" data-open={j.id === followedId} onClick={() => onSelect(j)}>
          <div className="history-text">
            {j.cell ?? `${j.lat.toFixed(4)}, ${j.lon.toFixed(4)}`}
            <span>
              {formatJobDates(j)}
              {j.queue_ahead != null && <b data-testid="queue-ahead"> · {formatQueueAhead(j.queue_ahead)}</b>}
            </span>
          </div>
          <StatusBadge status={j.status} />
          <ChevronRight size={12} />
        </Button>
      ))}
      {open && <p className="active-jobs-hint">{ru.activeHint}</p>}
    </section>
  );
}
