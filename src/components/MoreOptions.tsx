import { ChevronRight } from "lucide-react";
import { type ReactNode, useState } from "react";
import { ru } from "@/i18n/ru";

const KEY = "fieldsr.more-open";

function stored(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false; // storage blocked: folded, as on a first visit
  }
}

/** «Подробнее»: the expert part of the form, folded by default; whether it is open is remembered in this browser. */
export function MoreOptions({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(stored);
  return (
    <details
      className="more-options"
      data-testid="more-options"
      open={open}
      onToggle={(e) => {
        const now = e.currentTarget.open;
        setOpen(now);
        try {
          localStorage.setItem(KEY, now ? "1" : "0");
        } catch {
          // a convenience only
        }
      }}
    >
      <summary className="more-summary">
        <ChevronRight className="more-chevron" />
        {ru.more}
      </summary>
      <div className="more-content">{children}</div>
    </details>
  );
}
