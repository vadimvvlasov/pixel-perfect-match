import { Badge } from "@/components/ui/badge";
import { ru } from "@/i18n/ru";
import type { JobStatus } from "@/services/api";

/** A job status: a coloured dot (pulsing while it runs) and the Russian label. */
export function StatusBadge({ status }: { status: JobStatus }) {
  return (
    <Badge variant="outline" className={`status status-${status}`}>
      <span className="status-dot" />
      <span>{ru.status[status]}</span>
    </Badge>
  );
}
