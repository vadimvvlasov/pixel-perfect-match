import type { Me } from "@/services/api";

/** The public demo: results can be inspected, but calculations and files require an access request. */
export const isGuest = (me: Me | undefined | null): boolean => me?.role === "guest";
