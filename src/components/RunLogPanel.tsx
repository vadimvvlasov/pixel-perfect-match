import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useRunLog } from "@/hooks/queries";
import { formatBinDays, formatDate, formatDecision, formatDuration, formatPercent, ru } from "@/i18n/ru";
import type { RunLog } from "@/services/api";

/** «Журнал запуска» under a result: folded; opened, it loads the run log once. */
export function RunLogPanel({ resultId }: { resultId: number }) {
  const [open, setOpen] = useState(false);
  const log = useRunLog(resultId, open);
  return (
    <div className="run-log">
      <Button variant="ghost" size="sm" className="run-log-toggle" aria-expanded={open} data-testid="run-log-toggle" onClick={() => setOpen(!open)}>
        <ChevronRight className={open ? "rotate-90" : ""} />
        {ru.runLog}
      </Button>
      {open && (
        <div className="run-log-body" data-testid="run-log">
          {log.isPending ? (
            <Skeleton className="h-16 w-full" />
          ) : log.isError ? (
            <p className="job-meta">{ru.networkError}</p>
          ) : log.data ? (
            <RunLogView log={log.data} />
          ) : (
            <p className="job-meta" data-testid="run-log-unavailable">
              {ru.runLogUnavailable}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function RunLogView({ log }: { log: RunLog }) {
  const dates = log.dates ?? [];
  const insteadOf = new Map((log.replaced ?? []).filter((r) => r.used).map((r) => [r.used!, r.chosen]));
  const replacedBy = new Map((log.replaced ?? []).map((r) => [r.chosen, r.used]));
  const dropped = Object.entries(log.selection ?? {}).filter(([, why]) => !why.startsWith("selected"));
  const times = Object.entries(log.times_s ?? {}).filter((e): e is [string, number] => typeof e[1] === "number");
  const total = times.reduce((s, [, t]) => s + t, 0);
  return (
    <>
      <dl className="run-log-summary">
        {log.candidates != null && (
          <>
            <dt>{ru.candidates}</dt>
            <dd data-testid="run-log-candidates">{log.candidates}</dd>
          </>
        )}
        <dt>{ru.chosenDates}</dt>
        <dd>{dates.length}</dd>
        {log.bin_days != null && (
          <>
            <dt>{ru.bin}</dt>
            <dd data-testid="run-log-bin">{formatBinDays(log.bin_days)}</dd>
          </>
        )}
        {total > 0 && (
          <>
            <dt>{ru.totalTime}</dt>
            <dd>{formatDuration(total)}</dd>
          </>
        )}
      </dl>
      {dates.length > 0 && (
        <table className="run-log-table" data-testid="run-log-dates">
          <thead>
            <tr>
              <th>{ru.dateColumn}</th>
              <th>{ru.cloudColumn}</th>
              <th>{ru.validColumn}</th>
            </tr>
          </thead>
          <tbody>
            {dates.map((d) => (
              <tr key={d.date}>
                <td>
                  {formatDate(d.date, true)}
                  {insteadOf.has(d.date) && (
                    <span className="run-log-note">
                      {" "}
                      {ru.instead} {formatDate(insteadOf.get(d.date)!, true)}
                    </span>
                  )}
                </td>
                <td>{d.cloud == null ? "—" : formatPercent(d.cloud)}</td>
                <td>{d.valid == null ? "—" : formatPercent(d.valid)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {(log.failed_reads?.length ?? 0) > 0 && (
        <section>
          <h4 className="run-log-heading">{ru.failedReads}</h4>
          <ul className="run-log-list" data-testid="run-log-failed">
            {log.failed_reads!.map((f) => {
              const used = replacedBy.get(f.date);
              const outcome = used ? `${ru.replacedBy} ${formatDate(used, true)}` : used === null ? ru.binDropped : ru.notConsidered;
              return (
                <li key={`${f.date}-${f.what}`} title={f.error}>
                  {formatDate(f.date, true)}
                  {f.what && <span className="font-mono"> {f.what}</span>} — {outcome}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {dropped.length > 0 && (
        <details className="run-log-details">
          <summary>
            {ru.dropped} ({dropped.length})
          </summary>
          <ul className="run-log-list" data-testid="run-log-dropped">
            {dropped.map(([date, why]) => (
              <li key={date} title={why}>
                {formatDate(date, true)} — {formatDecision(why)}
              </li>
            ))}
          </ul>
        </details>
      )}
      {times.length > 0 && (
        <details className="run-log-details">
          <summary>{ru.stageTimes}</summary>
          <ul className="run-log-list" data-testid="run-log-stages">
            {times.map(([stage, t]) => (
              <li key={stage}>
                {ru.stages[stage] ?? stage} — {formatDuration(t)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
