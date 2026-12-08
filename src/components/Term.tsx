import { Fragment, type ReactNode, useState } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ru } from "@/i18n/ru";

export type TermId = keyof typeof ru.terms;

/**
 * A word with its explanation (`ru.terms`) in a tooltip: on hover or focus, and on a tap (a touch screen has no
 * hover, so the trigger is a button that toggles it).
 */
export function Term({ id, children }: { id: TermId; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="term"
          data-testid={`term-${id}`}
          onClick={(e) => {
            e.preventDefault(); // inside a <label> or <summary>: explain, do not toggle
            setOpen((o) => !o);
          }}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent className="term-tip" data-testid="term-tip">
        {ru.terms[id]}
      </TooltipContent>
    </Tooltip>
  );
}

const MARK = /\[\[(\w+)\|([^\]]+)\]\]/g;

/** A string of `ru` with `[[term|text]]` marks: the marks become `Term`s (an unknown term stays plain text). */
export function withTerms(text: string): ReactNode {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(MARK)) {
    out.push(text.slice(last, m.index));
    const [, id, words] = m;
    out.push(id in ru.terms ? <Term key={m.index} id={id as TermId}>{words}</Term> : words);
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  return out.map((part, i) => <Fragment key={i}>{part}</Fragment>);
}
