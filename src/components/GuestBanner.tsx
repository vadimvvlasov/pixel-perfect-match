import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ru } from "@/i18n/ru";

const KEY = "fieldsr.guest-banner-collapsed";

function storedCollapsed(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

/** A slim explanation of the public demo; folding it is remembered in this browser. */
export function GuestBanner({ onLead, onAbout, sent = false }: { onLead(): void; onAbout?(): void; sent?: boolean }) {
  const [collapsed, setCollapsed] = useState(storedCollapsed);
  const store = (value: boolean) => {
    setCollapsed(value);
    try {
      if (value) localStorage.setItem(KEY, "1");
      else localStorage.removeItem(KEY);
    } catch {
      // A convenience only; the banner still folds for this visit.
    }
  };
  if (collapsed)
    return (
      <button type="button" className="guest-banner-collapsed" data-testid="guest-banner-collapsed" onClick={() => store(false)}>
        {sent ? ru.leadSent : ru.guestDemoShort}
        <ChevronDown />
      </button>
    );
  return (
    <section className="guest-banner" data-testid="guest-banner">
      <p role={sent ? "status" : undefined}>{sent ? ru.leadSent : ru.guestBanner}</p>
      <div className="guest-banner-actions">
        <Button variant="secondary" size="sm" onClick={onLead}>
          {ru.leadCta}
        </Button>
        {onAbout && <Button variant="ghost" size="sm" onClick={onAbout} data-testid="banner-about">{ru.about}</Button>}
        <Button variant="ghost" size="icon" className="guest-banner-fold" aria-label={ru.guestBannerCollapse} title={ru.guestBannerCollapse} data-testid="guest-banner-collapse" onClick={() => store(true)}>
          <ChevronUp />
        </Button>
      </div>
    </section>
  );
}
