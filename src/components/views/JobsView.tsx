import { HistoryList, type HistoryListProps } from "@/components/HistoryList";

/** The «Мои расчёты» screen: the person's jobs, the running ones on top. */
export function JobsView(props: HistoryListProps) {
  return <HistoryList {...props} />;
}
