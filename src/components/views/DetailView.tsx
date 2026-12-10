import { ArrowLeft, EyeOff, Trash2 } from "lucide-react";
import { type ComponentProps, useEffect, useRef } from "react";
import { JobStatusCard } from "@/components/JobStatusCard";
import { ResultCard } from "@/components/ResultCard";
import { Button } from "@/components/ui/button";
import { ru } from "@/i18n/ru";
import { HIDEABLE } from "@/services/api";

export interface DetailViewProps {
  /** The followed job's progress; null: no job followed. */
  job: ComponentProps<typeof JobStatusCard> | null;
  /** The result on the map; null: none shown. */
  result: ComponentProps<typeof ResultCard> | null;
  /** «← Назад» (or Esc): back to the tab under it. */
  onBack(): void;
  /** The owner's delete of the shown result (none: not offered). */
  onDelete?: () => void;
  /** «Убрать из списка» of a job that ended without a result (offered only for such a job). */
  onHide?: () => void;
}

/**
 * One job or result in detail, as a screen over the tabs: «← Назад», its progress, then the result drawn on the map.
 * The heading takes the focus when another job or result opens, so a screen reader says where the person is.
 */
export function DetailView({ job, result, onBack, onDelete, onHide }: DetailViewProps) {
  const hideable = !result && job !== null && HIDEABLE.includes(job.job.status);
  const heading = useRef<HTMLHeadingElement>(null);
  const opened = `${job?.job.id ?? ""}:${result?.result.id ?? ""}`;
  useEffect(() => {
    const content = heading.current?.closest(".panel-content");
    if (content) content.scrollTop = 0; // on the phone's sheet, do not inherit the catalogue's scrolled position
    heading.current?.focus({ preventScroll: true });
  }, [opened]);
  return (
    <div className="detail-view" data-testid="detail-view">
      <div className="detail-bar">
        <Button variant="ghost" size="sm" className="detail-back" title={ru.backHint} onClick={onBack} data-testid="detail-back">
          <ArrowLeft />
          {ru.back}
        </Button>
        <h2 ref={heading} tabIndex={-1} className="detail-title">
          {result ? ru.detailResult : ru.detailJob}
        </h2>
        {result && onDelete && (
          <Button variant="ghost" size="icon" className="delete-result" data-testid="delete-result" aria-label={ru.deleteResult} title={`${ru.deleteResult}. ${ru.deleteHint}`} onClick={onDelete}>
            <Trash2 />
          </Button>
        )}
        {hideable && onHide && (
          <Button variant="ghost" size="icon" className="hide-job" data-testid="hide-job" aria-label={ru.hideJob} title={`${ru.hideJob}. ${ru.hideJobHint}`} onClick={onHide}>
            <EyeOff />
          </Button>
        )}
      </div>
      {job && <JobStatusCard {...job} />}
      {result && <ResultCard {...result} />}
    </div>
  );
}
