import { Skeleton } from "@/components/ui/skeleton";
import { formatFiguresShort, ru } from "@/i18n/ru";
import { cn } from "@/lib/utils";
import { guestVariantDescription, guestVariantName } from "@/lib/variants";
import type { VariantCatalog, VariantId } from "@/services/api";

export interface VariantPickerProps {
  /** undefined: still loading. */
  catalog: VariantCatalog | undefined;
  failed: boolean;
  /** The chosen variant (the catalog's default until the person picks another). */
  value: VariantId | null;
  onChange(id: VariantId): void;
  guest?: boolean;
}

/** The runner has not sent a heartbeat for a while: nothing is computed now, a job waits in the queue. */
export const runnerOffline = (c: VariantCatalog) => c.variants.every((v) => v.unavailable_reason === "runner offline");

/** The catalog's default variant; null while it is not loaded. */
export const defaultVariant = (c: VariantCatalog | undefined) => c?.variants.find((v) => v.default)?.id ?? null;

/**
 * Why a job of `id` cannot be sent now, or null. A variant the online runner does not serve would wait for ever;
 * with the runner offline every variant waits the same, so the job is still sent (it starts when the runner is back).
 */
export function variantError(c: VariantCatalog | undefined, id: VariantId | null): string | null {
  const v = c?.variants.find((x) => x.id === id);
  return v && v.unavailable_reason === "not served by the runner" ? ru.variantNotServed : null;
}

/**
 * «Способ расчёта»: one card per variant of `GET /api/variants`, the default marked. A variant the runner does not
 * serve is greyed out with the reason and cannot be chosen; with the runner offline the choice stays as it is. A
 * variant whose run would wait for the GPU says so, and can be chosen: the job starts when the GPU is free.
 * Each card has fieldsr's figures of its version in a line (quality S, a season cell's time, the AWS cost), or says
 * that version is not measured yet. The chosen one's in full, the offline runner and a failed catalog: `ModelLine`.
 */
export function VariantPicker({ catalog, failed, value, onChange, guest = false }: VariantPickerProps) {
  if (!catalog)
    return failed ? null : ( // ModelLine says the catalog failed
      <div className="variant-list">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-[58px] rounded-[9px]" />
        ))}
      </div>
    );
  const offline = runnerOffline(catalog);
  return (
    <div className="variant-list" role="radiogroup" aria-label={ru.method}>
      {catalog.variants.map((v) => {
        const checked = v.id === value;
        return (
          <label key={v.id} className={cn("variant-card", checked && "is-checked", !v.available && "is-unavailable")} data-testid="variant-card" data-variant={v.id}>
            <input
              type="radio"
              className="sr-only"
              name="variant"
              value={v.id}
              checked={checked}
              disabled={!v.available}
              aria-describedby={`variant-${v.id}-about`}
              onChange={() => onChange(v.id)}
            />
            <span className="variant-head">
              <span className={`variant-dot variant-dot-${v.id}`} />
              <span className="variant-title">{guest ? guestVariantName(v.id) : v.title}</span>
              {v.default && <span className="variant-badge">{ru.variantDefault}</span>}
            </span>
            <span className="variant-about" id={`variant-${v.id}-about`}>
              {guest ? guestVariantDescription(v.id) : v.description}
            </span>
            {v.figures ? (
              <span className="variant-figures" data-testid="variant-figures">
                {formatFiguresShort(v.figures)}
              </span>
            ) : (
              v.version && (
                <span className="variant-figures is-none" data-testid="variant-figures-none">
                  {ru.figuresNone}
                </span>
              )
            )}
            <span className="variant-meta">
              {!guest && <span className="font-mono">{v.id}</span>}
              {!guest && v.version && (
                <>
                  {" · "}
                  {ru.version} <span className="font-mono">{v.version}</span>
                </>
              )}
              {v.unavailable_reason && !offline && (
                <span className="variant-reason" data-testid="variant-reason">
                  {!guest && " · "}
                  {ru.unavailable[v.unavailable_reason]}
                </span>
              )}
              {v.gpu_busy && (
                <span className="variant-reason" data-testid="variant-gpu-busy">
                  {!guest && " · "}
                  {ru.gpuBusy}
                </span>
              )}
            </span>
          </label>
        );
      })}
    </div>
  );
}
