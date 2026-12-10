import { Loader2, Send } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useCreateLead } from "@/hooks/queries";
import { errorText, ru } from "@/i18n/ru";
import { formatLatLon, type LonLat } from "@/lib/geo";
import { leadFormSchema, rememberLeadSent } from "@/lib/leads";
import { AuthRequiredError, RateLimitError, ValidationError } from "@/services/api";

export interface LeadDialogProps {
  point: LonLat | null;
  /** The selected season year, or the custom interval. */
  season: string | null;
  /** Free text, prefilled "lat, lon — Region" when known. */
  region: string | null;
  onSent?(): void;
  onClose(): void;
}

/** «Оставить заявку»: the selected place and season are already filled in; no calculation is started. */
export function LeadDialog({ point, season, region, onClose, onSent }: LeadDialogProps) {
  const createLead = useCreateLead();
  const [error, setError] = useState("");
  const [locked, setLocked] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  function success() {
    rememberLeadSent();
    onSent?.();
    onClose();
    toast.success(ru.leadSent, { description: ru.leadSentHint, duration: 7000 });
  }
  const fieldProps = (name: string) => ({ "aria-invalid": Boolean(fields[name]), "aria-describedby": fields[name] ? `lead-error-${name}` : undefined });
  const fieldError = (name: string) => fields[name] ? <p id={`lead-error-${name}`} className="error-text" role="alert">{fields[name]}</p> : null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLocked(false);
    setFields({});
    const element = event.currentTarget;
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    if (text("website")) { success(); return; }
    const parsed = leadFormSchema.safeParse({
      name: text("name"),
      email: text("email"),
      company: text("company") || null,
      region: text("region") || null,
      lon: point?.lon ?? null,
      lat: point?.lat ?? null,
      season: text("season") || null,
      purpose: text("purpose"),
      comment: text("comment") || null,
      consent: form.get("consent") === "on",
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0]);
        next[key] ??= issue.message;
      }
      setFields(next);
      const first = parsed.error.issues[0]?.path[0];
      if (first) element.querySelector<HTMLElement>(`[name="${String(first)}"]`)?.focus();
      return;
    }
    const { consent: _consent, ...lead } = parsed.data;
    try {
      await createLead.mutateAsync(lead);
      success();
    } catch (e) {
      if (e instanceof ValidationError) {
        const field = e.field ?? ["name", "email", "company", "region", "season", "purpose", "comment"].find((key) => e.message.toLowerCase().includes(key)) ?? "email";
        setFields({ [field]: e.message });
        element.querySelector<HTMLElement>(`[name="${field}"]`)?.focus();
      } else if (e instanceof AuthRequiredError) {
        setLocked(true);
        setError(ru.leadAuthHint);
      } else if (e instanceof RateLimitError) setError(ru.leadRateLimit);
      else setError(e instanceof Error ? errorText(e.message) : ru.networkError);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="lead-dialog" data-testid="lead-dialog">
        <DialogHeader>
          <DialogTitle>{ru.leadTitle}</DialogTitle>
          <DialogDescription>{ru.leadDescription}</DialogDescription>
        </DialogHeader>
          <form className="lead-form" data-testid="lead-form" noValidate onSubmit={submit} aria-busy={createLead.isPending}>
            <input type="text" name="website" hidden tabIndex={-1} autoComplete="off" aria-hidden="true" />
            {(point || season) && (
              <div className="lead-context" data-testid="lead-context">
                {point && <span>{ru.point}: <span className="font-mono">{formatLatLon(point)}</span></span>}
                {season && <span>{ru.seasonField}: {season}</span>}
              </div>
            )}
            <div className="lead-grid">
              <label>
                {ru.leadName}
                <input className="field-input" name="name" autoComplete="name" required autoFocus maxLength={100} {...fieldProps("name")} />
                {fieldError("name")}
              </label>
              <label>
                {ru.leadEmail}
                <input className="field-input" name="email" type="email" autoComplete="email" required maxLength={255} placeholder={ru.leadEmailPlaceholder} {...fieldProps("email")} />
                {fieldError("email")}
              </label>
              <label>
                {ru.leadCompany}
                <input className="field-input" name="company" autoComplete="organization" maxLength={200} {...fieldProps("company")} />
                {fieldError("company")}
              </label>
              <label htmlFor="lead-purpose">
                {ru.leadPurpose}
                <select id="lead-purpose" className="field-input" name="purpose" defaultValue="monitoring" {...fieldProps("purpose")}>
                  <option value="monitoring">{ru.leadPurposes.monitoring}</option>
                  <option value="insurance">{ru.leadPurposes.insurance}</option>
                  <option value="cadastre">{ru.leadPurposes.cadastre}</option>
                  <option value="research">{ru.leadPurposes.research}</option>
                  <option value="other">{ru.leadPurposes.other}</option>
                </select>
                {fieldError("purpose")}
              </label>
            </div>
            <label>
              {ru.leadRegion}
              <input className="field-input" name="region" defaultValue={region ?? (point ? formatLatLon(point) : "")} maxLength={500} placeholder={ru.leadRegionPlaceholder} {...fieldProps("region")} />
              {fieldError("region")}
            </label>
            <label>{ru.seasonField}
              <input className="field-input" name="season" defaultValue={season ?? ""} maxLength={100} {...fieldProps("season")} />
              {fieldError("season")}
            </label>
            <label>
              {ru.leadComment}
              <textarea className="field-input lead-comment" name="comment" rows={3} maxLength={1000} placeholder={ru.leadCommentPlaceholder} {...fieldProps("comment")} />
              {fieldError("comment")}
            </label>
            <label className="lead-consent"><input type="checkbox" name="consent" required {...fieldProps("consent")} /><span>{ru.leadConsent}</span></label>
            {fieldError("consent")}
            {error && <p className={locked ? "lead-auth-hint" : "error-text"} role={locked ? undefined : "alert"}>{error}</p>}
            <Button className="lead-submit" type="submit" data-testid="lead-submit" disabled={createLead.isPending}>
              {createLead.isPending ? <Loader2 className="animate-spin" /> : <Send />}
              {createLead.isPending ? ru.leadSending : ru.leadSubmit}
            </Button>
          </form>
      </DialogContent>
    </Dialog>
  );
}
