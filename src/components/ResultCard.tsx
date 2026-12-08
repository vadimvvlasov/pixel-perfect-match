import { ArrowDownToLine, Check, Copy } from "lucide-react";
import { useState } from "react";
import { ComparePanel, type ComparePanelProps } from "@/components/ComparePanel";
import { RunLogPanel } from "@/components/RunLogPanel";
import { Button } from "@/components/ui/button";
import { useFields } from "@/hooks/queries";
import { type FieldStats, fieldStats, SIZE_CLASSES } from "@/lib/field-stats";
import { formatArea, formatResultDates, ru } from "@/i18n/ru";
import type { Download, ResultMeta } from "@/services/api";

/**
 * The result on the map: cell, scene or interval, fields and their statistics, variant and version, download, run log,
 * and a comparison with another result of the cell (`compare`; none: not offered). The owner's delete is in the
 * detail view's bar (`DetailView`).
 */
export function ResultCard({
  result,
  downloadUrl,
  compare,
}: {
  result: ResultMeta;
  downloadUrl: (format: Download) => string;
  compare?: Omit<ComparePanelProps, "result">;
}) {
  const fields = useFields(result.id);
  const stats = fields.data ? fieldStats(fields.data) : null;
  return (
    <section className="result-block" data-testid="result-panel">
      <div className="result-header">
        <Check size={15} />
        {ru.resultsReady}
      </div>
      <div className="job-meta font-mono">{result.cell}</div>
      <div className="job-meta" data-testid="result-dates">
        {formatResultDates(result)}
      </div>
      <div className="result-number">
        <span data-testid="result-fields-count">{result.n_fields ?? stats?.count ?? 0}</span> <small>{ru.fields}</small>
      </div>
      {stats && stats.count > 0 && <ResultStats stats={stats} />}
      <div className="job-meta" data-testid="result-method">
        {ru.method} <span className="font-mono">{result.variant}</span> ·{" "}
        <span className="whitespace-nowrap">
          {ru.version} <span className="font-mono">{result.model_version}</span>
          <CopyButton text={result.model_version} />
        </span>
      </div>
      <Downloads formats={DOWNLOADS.filter((f) => f === "geojson" || result.formats?.includes(f))} url={downloadUrl} />
      {/* keyed to start folded for another result; keys of siblings must differ, or React keeps the old one too */}
      <RunLogPanel key={`run-log-${result.id}`} resultId={result.id} />
      {compare && <ComparePanel key={`compare-${result.id}`} result={result} {...compare} />}
    </section>
  );
}

const DOWNLOADS: readonly Download[] = ["geojson", "gpkg", "parquet"];

/** GeoJSON always; fieldsr's GeoParquet and a GeoPackage of it when the runner uploaded them (pipeline results). */
function Downloads({ formats, url }: { formats: Download[]; url: (format: Download) => string }) {
  return (
    <div className="result-downloads" data-testid="downloads">
      <span className="result-downloads-label">
        <ArrowDownToLine size={13} />
        {ru.download}
      </span>
      <div className="result-downloads-row">
        {formats.map((f) => (
          <Button key={f} asChild variant="outline" size="sm" className="result-download">
            <a data-testid={`download-${f}`} href={url(f)} download title={ru.downloadHint[f]}>
              {ru.downloadName[f]}
            </a>
          </Button>
        ))}
      </div>
    </div>
  );
}

const classLabel = (i: number) => {
  const lo = SIZE_CLASSES[i];
  const hi = SIZE_CLASSES[i + 1];
  return hi === undefined ? `≥${lo}` : lo === 0 ? `<${hi}` : `${lo}–${hi}`;
};

export function ResultStats({ stats }: { stats: FieldStats }) {
  const max = Math.max(...stats.histogram);
  return (
    <div data-testid="result-stats">
      <dl className="result-stats">
        <dt>{ru.totalArea}</dt>
        <dd data-testid="result-total-area">{formatArea(stats.totalHa)}</dd>
        <dt>{ru.medianArea}</dt>
        <dd data-testid="result-median-area">{stats.medianHa === null ? "—" : formatArea(stats.medianHa)}</dd>
        <dt title={ru.cutFieldsHint}>{ru.cutFields}</dt>
        <dd data-testid="result-cut-fields" title={ru.cutFieldsHint}>
          {stats.cut}
        </dd>
      </dl>
      <figure className="size-histogram" data-testid="size-histogram">
        <figcaption>{ru.sizeHistogram}</figcaption>
        <ol>
          {stats.histogram.map((n, i) => (
            <li key={SIZE_CLASSES[i]} title={`${classLabel(i)} ${ru.hectare}: ${n}`}>
              <span className="size-histogram-count">{n || ""}</span>
              <span className="size-histogram-col">
                <span className="size-histogram-bar" style={{ height: `${max ? (n / max) * 100 : 0}%` }} />
              </span>
              <span className="size-histogram-label">{classLabel(i)}</span>
            </li>
          ))}
        </ol>
      </figure>
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <Button variant="ghost" size="icon" className="copy-version" aria-label={copied ? ru.copied : ru.copyVersion} title={ru.copyVersion} data-testid="copy-version" onClick={copy}>
      {copied ? <Check /> : <Copy />}
    </Button>
  );
}
