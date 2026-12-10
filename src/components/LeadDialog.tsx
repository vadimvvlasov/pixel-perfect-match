import { CheckCircle2, Loader2, Send } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useCreateLead } from "@/hooks/queries";
import { errorText, ru } from "@/i18n/ru";
import { formatLatLon, type LonLat } from "@/lib/geo";
import { AuthRequiredError, RateLimitError, type LeadRequest } from "@/services/api";

export interface LeadDialogProps {
  point: LonLat | null;
  /** The selected season year, or the custom interval. */
  season: string | null;
  /** Free text, prefilled "lat, lon — Region" when known. */
  region: string | null;
  onClose(): void;
}

/** «Оставить заявку»: the selected place and season are already filled in; no calculation is started. */
export function LeadDialog({ point, season, region, onClose }: LeadDialogProps) {
  const createLead = useCreateLead();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [locked, setLocked] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLocked(false);
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const lead: LeadRequest = {
      name: text("name"),
      email: text("email"),
      company: text("company") || null,
      region: text("region") || null,
      lon: point?.lon ?? null,
      lat: point?.lat ?? null,
      season,
      purpose: text("purpose") as LeadRequest["purpose"],
      comment: text("comment") || null,
    };
    try {
      await createLead.mutateAsync(lead);
      setSent(true);
    } catch (e) {
      if (e instanceof AuthRequiredError) {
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
        {sent ? (
          <div className="lead-success" data-testid="lead-success">
            <CheckCircle2 />
            <h3>{ru.leadSent}</h3>
            <p>{ru.leadSentHint}</p>
            <Button onClick={onClose}>{ru.close}</Button>
          </div>
        ) : (
          <form className="lead-form" onSubmit={submit}>
            {(point || season) && (
              <div className="lead-context" data-testid="lead-context">
                {point && <span>{ru.point}: <span className="font-mono">{formatLatLon(point)}</span></span>}
                {season && <span>{ru.seasonField}: {season}</span>}
              </div>
            )}
            <div className="lead-grid">
              <label>
                {ru.leadName}
                <input className="field-input" name="name" autoComplete="name" required autoFocus />
              </label>
              <label>
                {ru.leadEmail}
                <input className="field-input" name="email" type="email" autoComplete="email" required placeholder={ru.leadEmailPlaceholder} />
              </label>
              <label>
                {ru.leadCompany}
                <input className="field-input" name="company" autoComplete="organization" />
              </label>
              <label htmlFor="lead-purpose">
                {ru.leadPurpose}
                <select id="lead-purpose" className="field-input" name="purpose" defaultValue="monitoring">
                  <option value="monitoring">{ru.leadPurposes.monitoring}</option>
                  <option value="insurance">{ru.leadPurposes.insurance}</option>
                  <option value="cadastre">{ru.leadPurposes.cadastre}</option>
                  <option value="research">{ru.leadPurposes.research}</option>
                  <option value="other">{ru.leadPurposes.other}</option>
                </select>
              </label>
            </div>
            <label>
              {ru.leadRegion}
              <input className="field-input" name="region" defaultValue={region ?? ""} placeholder={ru.leadRegionPlaceholder} />
            </label>
            <label>
              {ru.leadComment}
              <textarea className="field-input lead-comment" name="comment" rows={3} placeholder={ru.leadCommentPlaceholder} />
            </label>
            {error && <p className={locked ? "lead-auth-hint" : "error-text"} role={locked ? undefined : "alert"}>{error}</p>}
            <Button className="lead-submit" type="submit" data-testid="lead-submit" disabled={createLead.isPending}>
              {createLead.isPending ? <Loader2 className="animate-spin" /> : <Send />}
              {createLead.isPending ? ru.leadSending : ru.leadSubmit}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
