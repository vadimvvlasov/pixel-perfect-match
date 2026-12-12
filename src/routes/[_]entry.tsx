import { createFileRoute } from "@tanstack/react-router";
import { EntryPage } from "@/components/EntryPage";
import { ru } from "@/i18n/ru";

export const Route = createFileRoute("/_entry")({
  head: () => ({ meta: [
    { title: `${ru.title} — ${ru.entry.title}` },
    { name: "description", content: ru.entry.description },
    { property: "og:title", content: `${ru.title} — ${ru.entry.title}` },
    { property: "og:description", content: ru.entry.description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: EntryPage,
});