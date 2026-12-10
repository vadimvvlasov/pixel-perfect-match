import { z } from "zod";
import { ru } from "@/i18n/ru";

export const LEAD_SENT_KEY = "fieldsr.lead-sent";
export function storedLeadSent(): boolean {
  try { return localStorage.getItem(LEAD_SENT_KEY) === "1"; } catch { return false; }
}
export function rememberLeadSent(): void {
  try { localStorage.setItem(LEAD_SENT_KEY, "1"); } catch { /* Confirmation still works for this visit. */ }
}

export const leadSchema = z.object({
  name: z.string().trim().min(1, ru.leadNameRequired).max(100, ru.leadTextTooLong),
  email: z.string().trim().email(ru.leadEmailInvalid).max(255, ru.leadTextTooLong),
  company: z.string().trim().max(200, ru.leadTextTooLong).nullable(),
  region: z.string().trim().max(500, ru.leadTextTooLong).nullable(),
  season: z.string().trim().max(100, ru.leadTextTooLong).nullable(),
  purpose: z.enum(["monitoring", "insurance", "cadastre", "research", "other"], { error: ru.leadPurposeInvalid }),
  comment: z.string().trim().max(1000, ru.leadCommentLimit).nullable(),
  lon: z.number().min(-180).max(180).nullable(),
  lat: z.number().min(-90).max(90).nullable(),
});
export const leadFormSchema = leadSchema.extend({ consent: z.literal(true, { error: ru.leadConsentRequired }) });