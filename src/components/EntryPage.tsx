import { ArrowUpRight, ScanLine, Sprout, ShieldCheck, LandPlot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ru } from "@/i18n/ru";

/** Static, portable markup: no state, data requests or event handlers. */
export function EntryPage({ error = "" }: { error?: string }) {
  const icons = [Sprout, ShieldCheck, LandPlot];
  return (
    <main className="entry-page">
      <section className="entry-hero">
        <img className="entry-image" src="/hero.jpg" alt="" fetchPriority="high" />
        <header className="entry-header">
          <a className="entry-brand" href="/_entry"><ScanLine aria-hidden="true" />{ru.title}</a>
          <a className="entry-key-link" href="#key">{ru.entry.keyDisclosure}<ArrowUpRight aria-hidden="true" /></a>
        </header>
        <div className="entry-intro">
          <h1>{ru.entry.title}</h1>
          <p>{ru.entry.description}</p>
          <div className="entry-actions">
            <Button asChild size="lg"><a href="/demo" data-testid="enter-demo">{ru.entry.demo}<ArrowUpRight aria-hidden="true" /></a></Button>
            <Button asChild size="lg" variant="outline"><a href="/demo#lead">{ru.leadCta}</a></Button>
          </div>
        </div>
        <div className="entry-facts" aria-label={ru.about}>
          {ru.entry.facts.map(([value, label]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}
        </div>
        <small className="entry-credit">{ru.entry.satelliteCredit}</small>
      </section>
      <section className="entry-uses">
        <h2>{ru.entry.usesTitle}</h2>
        <div>{ru.entry.uses.map((use, i) => { const Icon = icons[i] ?? Sprout; return <article key={use}><Icon aria-hidden="true" /><h3>{use}</h3></article>; })}</div>
      </section>
      <section className="entry-access" id="key">
        <details>
          <summary>{ru.entry.keyDisclosure}</summary>
          <form method="post" action="/login">
            <label htmlFor="entry-key">{ru.entry.key}</label>
            <div><input id="entry-key" name="key" type="password" autoComplete="current-password" required aria-describedby="entry-key-error" /><Button type="submit">{ru.entry.login}<ArrowUpRight aria-hidden="true" /></Button></div>
            <p id="entry-key-error" className="entry-key-error" role="alert">{error}</p>
          </form>
        </details>
      </section>
      <footer className="entry-footer">
        <span>{ru.entry.author}</span>
        <nav aria-label={ru.entry.author}>
          <a href="mailto:">{ru.entry.email}</a><a href="https://t.me/">Telegram</a><a href="https://www.linkedin.com/">LinkedIn</a><a href="https://github.com/">GitHub</a>
        </nav>
      </footer>
    </main>
  );
}