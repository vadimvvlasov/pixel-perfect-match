import { Keyboard, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ru } from "@/i18n/ru";

/** "?": the keyboard shortcuts. */
export function ShortcutsDialog({ onClose }: { onClose(): void }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="command-modal glass" role="dialog" aria-modal="true" aria-label={ru.shortcuts} onClick={(e) => e.stopPropagation()}>
        <div className="command-header">
          <Keyboard />
          <h2>{ru.shortcuts}</h2>
          <Button variant="ghost" size="icon" aria-label={ru.close} onClick={onClose}>
            <X />
          </Button>
        </div>
        <div className="command-body">
          {[
            [ru.helpNew, "N"],
            [ru.helpSearch, "⌘ K / /"],
            [ru.helpClose, "Esc"],
          ].map(([label, key]) => (
            <div className="shortcut-row" key={key}>
              <span>{label}</span>
              <kbd>{key}</kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
