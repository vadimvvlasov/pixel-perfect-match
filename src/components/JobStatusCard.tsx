import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { formatBinWeeks, formatDate, formatQueueAhead, formatRange, jobMessage, ru } from "@/i18n/ru";
import { FINISHED, type Job } from "@/services/api";
import { JobStages } from "./JobStages";
import { StatusBadge } from "./StatusBadge";

/**
 * The job being followed: its status, its stages, cell, scene, interval, weeks per bin and the runner's message. While it is not
 * finished, «Отменить расчёт» asks once more, then calls `onCancel`.
 */
export function JobStatusCard({ job, disconnected, onCancel, cancelling = false }: { job: Job; disconnected: boolean; onCancel?: () => void; cancelling?: boolean }) {
  const running = !FINISHED.includes(job.status);
  const [confirming, setConfirming] = useState(false);
  useEffect(() => setConfirming(false), [job.id, running]);
  return (
    <section className="job-block">
      <div className="job-heading">
        <span data-testid="job-status">
          <StatusBadge status={job.status} />
        </span>
        <span className="font-mono text-[10px] text-muted-foreground">#{String(job.id).padStart(3, "0")}</span>
      </div>
      {running && (
        <div className="job-progress">
          <span />
        </div>
      )}
      <JobStages job={job} />
      <div className="job-meta">
        {job.queue_ahead != null && (
          <div className="text-foreground" data-testid="job-queue-ahead">
            {formatQueueAhead(job.queue_ahead)}
          </div>
        )}
        {job.cell && (
          <div className="font-mono">
            {ru.cell} {job.cell}
          </div>
        )}
        {job.scene_date && (
          <div>
            {ru.scene} {formatDate(job.scene_date)}
          </div>
        )}
        {job.start_date !== job.end_date && (
          <div>
            {ru.interval} {formatRange(job.start_date, job.end_date)}
          </div>
        )}
        {job.bin_weeks != null && <div data-testid="job-bin">{formatBinWeeks(job.bin_weeks)}</div>}
        {job.message && <div data-testid="job-message">{jobMessage(job.message)}</div>}
        {disconnected && <div className="text-warning">{ru.disconnected}</div>}
      </div>
      {running && onCancel && (
        <div className="job-cancel" data-testid="job-cancel">
          {confirming ? (
            <>
              <span>{ru.cancelConfirm}</span>
              <div className="flex gap-2">
                <Button size="sm" variant="destructive" disabled={cancelling} onClick={onCancel} data-testid="job-cancel-yes">
                  {ru.cancelYes}
                </Button>
                <Button size="sm" variant="ghost" disabled={cancelling} onClick={() => setConfirming(false)}>
                  {ru.cancelNo}
                </Button>
              </div>
            </>
          ) : (
            <Button size="sm" variant="ghost" className="-ml-2 text-muted-foreground" onClick={() => setConfirming(true)}>
              {ru.cancel}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
