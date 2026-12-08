import { ru } from "@/i18n/ru";
import type { VariantId } from "@/services/api";

/** Neutral public names: no internal model or pipeline names in the guest demo. */
export const guestVariantName = (id: VariantId): string => ru.guestVariants[id].name;

/** One plain line about what the method is for. */
export const guestVariantDescription = (id: VariantId): string => ru.guestVariants[id].description;
