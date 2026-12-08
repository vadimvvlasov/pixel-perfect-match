import { toast } from "sonner";
import { PanelTabList } from "@/components/PanelTabs";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs } from "@/components/ui/tabs";
import { Toaster } from "@/components/ui/sonner";
import { ru } from "@/i18n/ru";
import type { JobStatus } from "@/services/api";

const TOKENS = [
  ["bg-primary", ru.selected],
  ["bg-fields", ru.fieldLayer],
  ["bg-cells", ru.cellLayer],
  ["bg-success", ru.status.done],
  ["bg-fieldsr", ru.fieldsr],
  ["bg-sen2sr", ru.sen2sr],
  ["bg-tci", ru.tci],
] as const;
const STATUSES: JobStatus[] = ["queued", "locating", "waiting_gpu", "running", "done", "no_scene", "failed", "cancelled"];

/** `/_design` in `npm run dev` only (main.tsx): the design system's colours, type, controls, panel tabs, statuses, cards. */
export function DesignPage() {
  return (
    <main className="design-page">
      <h1>{ru.design}</h1>
      <h2>{ru.tokens}</h2>
      <div className="token-grid">
        {TOKENS.map(([cls, label]) => (
          <div key={cls}>
            <div className={`token-sample ${cls}`} />
            {label}
          </div>
        ))}
      </div>
      <h2>{ru.typography}</h2>
      <div className="space-y-3">
        <p className="text-xl font-semibold">{ru.title}</p>
        <p className="text-sm">{ru.qualityNote.fieldsr}</p>
        <p className="font-mono text-xs text-muted-foreground">15TXK_7_2 · 44.91280, -90.77650</p>
      </div>
      <h2>{ru.point}</h2>
      <Input aria-label={ru.point} placeholder={ru.placeholder} className="max-w-sm" />
      <h2>{ru.tabs}</h2>
      <Tabs defaultValue="jobs" className="max-w-sm">
        <PanelTabList active={2} />
      </Tabs>
      <h2>{ru.badges}</h2>
      <div className="flex flex-wrap gap-4">
        {STATUSES.map((s) => (
          <StatusBadge key={s} status={s} />
        ))}
      </div>
      <h2>{ru.cards}</h2>
      <Card className="max-w-sm">
        <CardHeader>
          <CardTitle>{ru.resultsReady}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="font-mono text-xs">15TXK_7_2</p>
          <p className="text-3xl">
            56 <span className="text-sm text-muted-foreground">{ru.fields}</span>
          </p>
          <Button variant="outline">{ru.download}</Button>
        </CardContent>
      </Card>
      <h2>{ru.notifications}</h2>
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={() => toast.success(ru.resultsReady)}>
          {ru.resultsReady}
        </Button>
        <Button variant="outline" onClick={() => toast.error(ru.failedToast)}>
          {ru.failedToast}
        </Button>
      </div>
      <h2>{ru.skeletons}</h2>
      <div className="max-w-sm space-y-3">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-5 w-1/3" />
      </div>
      <h2>{ru.controls}</h2>
      <div className="flex flex-wrap gap-4">
        <Button>{ru.submit}</Button>
        <Button variant="outline">{ru.download}</Button>
      </div>
      <Toaster theme="dark" position="top-center" />
    </main>
  );
}
