import { Cpu, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatFiguresLong, ru } from "@/i18n/ru";
import type { VariantCatalog, VariantId } from "@/services/api";
import { guestVariantDescription, guestVariantName } from "@/lib/variants";
import { runnerOffline } from "./VariantPicker";

export interface ModelLineProps {
  /** undefined: still loading. */
  catalog: VariantCatalog | undefined;
  failed: boolean;
  variantId: VariantId | null;
  guest?: boolean;
}

/**
 * The simple form's «Модель: …» line for the chosen variant, with an info popover (where its quality is known, its
 * figures). What a person must know without opening «Подробнее» is here too: the runner is offline, the GPU is busy,
 * the catalog did not load.
 */
export function ModelLine({ catalog, failed, variantId, guest = false }: ModelLineProps) {
  if (!catalog && failed)
    return (
      <p className="submit-hint" data-testid="variants-failed">
        {ru.variantsFailed}
      </p>
    );
  const chosen = catalog?.variants.find((v) => v.id === variantId);
  const name = (variantId && (guest ? guestVariantName(variantId) : ru.modelName[variantId])) ?? chosen?.title ?? "…";
  return (
    <>
      <div className="model-line" data-testid="model-line">
        <Cpu />
        <span>
          {guest ? ru.method : ru.model}: <span data-testid="model-name">{name}</span>
        </span>
        {variantId && (
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="model-info" aria-label={guest ? ru.methodAbout : ru.modelAbout} title={guest ? ru.methodAbout : ru.modelAbout}>
                <Info />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="model-about" data-testid="quality-note">
              {guest ? guestVariantDescription(variantId) : ru.qualityNote[variantId]}
              {!guest && chosen?.figures && (
                <span className="block mt-1" data-testid="figures-note">
                  {formatFiguresLong(chosen.figures)}
                </span>
              )}
            </PopoverContent>
          </Popover>
        )}
      </div>
      {!guest && catalog && runnerOffline(catalog) ? (
        <p className="variant-offline" data-testid="runner-offline">
          {ru.runnerOffline}
        </p>
      ) : (
        !guest && chosen?.gpu_busy && (
          <p className="variant-offline" data-testid="model-gpu-busy">
            {ru.gpuBusy}
          </p>
        )
      )}
    </>
  );
}
