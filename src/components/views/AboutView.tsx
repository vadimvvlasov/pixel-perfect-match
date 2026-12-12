import { ArrowLeft, Images, ScanLine, Network, LandPlot, Send } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { ru } from "@/i18n/ru";

export function AboutView({ onBack, onLead }: { onBack(): void; onLead(): void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const icons = [Images, ScanLine, Network, LandPlot];
  useEffect(() => {
    const panel = heading.current?.closest(".panel-content");
    if (panel) panel.scrollTop = 0;
    heading.current?.focus({ preventScroll: true });
  }, []);
  return (
    <section className="about-view" data-testid="about-view">
      <div className="detail-bar"><Button variant="ghost" size="sm" onClick={onBack} data-testid="about-back"><ArrowLeft />{ru.back}</Button><h2 className="detail-title" ref={heading} tabIndex={-1}>{ru.about}</h2></div>
      <h3 className="about-offer">{ru.entry.title}</h3>
      <p>{ru.entry.description}</p>
      <div className="about-facts">{ru.entry.facts.map(([value, label]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>
      <h3>{ru.entry.usesTitle}</h3>
      <ul className="about-uses">{ru.entry.uses.map((use) => <li key={use}>{use}</li>)}</ul>
      <h3>{ru.entry.how}</h3><p>{ru.entry.pipeline}</p>
      <ol className="about-steps">{ru.entry.steps.map(([title, text], i) => { const Icon = icons[i] ?? Images; return <li key={title}><Icon aria-hidden="true" /><div><strong>{title}</strong> {text}</div></li>; })}</ol>
      <p>{ru.entry.methods}</p>
      <p className="about-stack">{ru.entry.stack}</p>
      <footer><p>{ru.entry.author}</p><Button onClick={onLead} data-testid="about-lead"><Send />{ru.leadCta}</Button></footer>
    </section>
  );
}