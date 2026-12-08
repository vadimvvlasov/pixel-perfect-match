import { useEffect, useState } from "react";
import { formatDuration, ru } from "@/i18n/ru";
import { FINISHED, type Job, STAGES } from "@/services/api";

type State = "done" | "current" | "pending";

/**
 * The stages of a job (fieldsr's fetch, predict, finish, then the runner's upload): the finished ones with their
 * seconds, the current one with the time since it began (ticking), the rest to come. A stage the UI does not know is
 * shown under its own name after the known ones. Nothing for a job without stages: not started yet, answered from
 * a stored result, or a runner from before stages.
 */
export function JobStages({ job }: { job: Job }) {
  const finished = FINISHED.includes(job.status);
  const current = finished ? null : (job.stage ?? null);
  const times = job.stage_times ?? {};
  const now = useNow(current !== null);
  if (current === null && Object.keys(times).length === 0) return null;
  const names = [...STAGES, ...Object.keys(times), ...(current ? [current] : [])].filter((s, i, all) => all.indexOf(s) === i);
  const stateOf = (s: string): State => (s === current ? "current" : s in times ? "done" : "pending");
  const since = job.stage_started_at ? Math.max(0, (now - new Date(job.stage_started_at).getTime()) / 1000) : null;
  return (
    <ol className="job-stages" data-testid="job-stages" aria-label={ru.jobStages}>
      {names.map((s) => {
        const state = stateOf(s);
        const time = state === "done" ? times[s] : state === "current" ? since : null;
        return (
          <li key={s} className="job-stage" data-stage={s} data-state={state} title={ru.jobStageHint[s]} aria-current={state === "current" ? "step" : undefined}>
            <span className="job-stage-dot" aria-hidden />
            <span className="job-stage-name">{ru.jobStage[s] ?? s}</span>
            {time != null && <span className="job-stage-time">{formatDuration(time)}</span>}
          </li>
        );
      })}
    </ol>
  );
}

/** Date.now(), again every second while `ticking`. */
function useNow(ticking: boolean) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!ticking) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [ticking]);
  return now;
}
