import { ChevronRight, History, ScanLine, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatJobDates, ru } from "@/i18n/ru";
import { activeCount } from "@/lib/job-watch";
import { orderJobs } from "@/lib/job-order";
import { HIDEABLE, type Job } from "@/services/api";
import { StatusBadge } from "./StatusBadge";

export interface HistoryListProps {
  jobs: Job[] | undefined;
  loading: boolean;
  failed: boolean;
  onRetry(): void;
  /** A click on an entry: show it again (its point, dates and result; a job in progress is followed). */
  onSelect(job: Job): void;
  /** «Убрать из списка» of an entry that ended without a result (failed, no scene, cancelled). */
  onHide(job: Job): void;
}

/** «Мои расчёты»: the running ones on top, then the newest. */
export function HistoryList({ jobs, loading, failed, onRetry, onSelect, onHide }: HistoryListProps) {
  const active = activeCount(jobs);
  return (
    <section className="history-section">
      <div className="history-heading">
        <h2 className="section-title">
          <History className="!text-muted-foreground" />
          {ru.history}
          {active > 0 && (
            <span className="active-badge" data-testid="active-jobs">
              {ru.activeJobs(active)}
            </span>
          )}
        </h2>
        <span className="history-counter">{jobs?.length ?? 0}</span>
      </div>
      {loading ? (
        <div className="skeleton-line" />
      ) : failed ? (
        <>
          <p className="error-text">{ru.networkError}</p>
          <Button variant="outline" onClick={onRetry}>
            {ru.retry}
          </Button>
        </>
      ) : !jobs?.length ? (
        <div className="history-empty">
          <ScanLine />
          <span>{ru.emptyHistory}</span>
        </div>
      ) : (
        orderJobs(jobs).map((j) => (
          <div key={j.id} className="history-entry">
            <Button variant="ghost" className="history-row" data-testid="history-item" data-status={j.status} onClick={() => onSelect(j)}>
              <div className="history-text">
                {formatJobDates(j)}
                <span>{j.cell ?? `${j.lat.toFixed(4)}, ${j.lon.toFixed(4)}`}</span>
              </div>
              <StatusBadge status={j.status} />
              <ChevronRight size={12} />
            </Button>
            {HIDEABLE.includes(j.status) && (
              <Button variant="ghost" size="icon" className="hide-job" data-testid="hide-job" aria-label={ru.hideJob} title={`${ru.hideJob}. ${ru.hideJobHint}`} onClick={() => onHide(j)}>
                <X />
              </Button>
            )}
          </div>
        ))
      )}
    </section>
  );
}
