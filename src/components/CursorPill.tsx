import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ru } from "@/i18n/ru";
import { formatLatLon as fmt, type LonLat } from "@/lib/geo";

/** Coordinates under the mouse (the map centre on touch screens); a click copies them. */
export function CursorPill({ cursor }: { cursor: (LonLat & { zoom: number }) | null }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    if (!cursor) return;
    await navigator.clipboard?.writeText(fmt(cursor)).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  }
  return (
    <Button variant="ghost" className="cursor-pill glass" data-testid="cursor-pill" title={ru.copy} onClick={copy}>
      {copied ? <Check /> : <Copy />}
      {copied ? ru.copied : cursor ? `${fmt(cursor)} · ${ru.zoom} ${cursor.zoom.toFixed(1)}` : ru.cursorHint}
    </Button>
  );
}
