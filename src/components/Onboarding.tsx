import { CircleHelp, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ru } from "@/i18n/ru";
import { withTerms } from "./Term";

const KEY = "fieldsr.onboarding-done";

function done(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false; // storage blocked: the steps every time, closable
  }
}

/**
 * The first visit: how it works in three steps, until «Понятно». Then one line of explanation, with the steps a click
 * away («Как это работает?»). Remembered in this browser.
 */
export function Onboarding({ guest = false }: { guest?: boolean }) {
  const [open, setOpen] = useState(() => !done());
  function close() {
    setOpen(false);
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      // a convenience only
    }
  }
  if (!open)
    return (
      <p className="explanation" data-testid="explanation">
        {withTerms(guest ? ru.guestExplanation : ru.explanation)}{" "}
        <button type="button" className="onboarding-reopen" data-testid="onboarding-reopen" onClick={() => setOpen(true)}>
          <CircleHelp />
          {ru.onboarding.reopen}
        </button>
      </p>
    );
  return (
    <section className="onboarding" data-testid="onboarding" aria-labelledby="onboarding-title">
      <div className="onboarding-heading">
        <h2 id="onboarding-title">{ru.onboarding.title}</h2>
        <Button variant="ghost" size="icon" className="onboarding-close" aria-label={ru.close} title={ru.close} onClick={close}>
          <X />
        </Button>
      </div>
      <ol className="onboarding-steps">
        {(guest ? ru.guestOnboarding.steps : ru.onboarding.steps).map(([title, text], i) => (
          <li key={title} data-testid="onboarding-step">
            <span className="onboarding-number">{i + 1}</span>
            <div>
              <strong>{title}</strong>
              <p>{withTerms(text)}</p>
            </div>
          </li>
        ))}
      </ol>
      <Button variant="secondary" className="onboarding-done" data-testid="onboarding-done" onClick={close}>
        {ru.onboarding.done}
      </Button>
    </section>
  );
}
