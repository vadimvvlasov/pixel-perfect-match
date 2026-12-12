import { createFileRoute } from "@tanstack/react-router";
import { DemoApp } from "@/components/DemoApp";
import { ru } from "@/i18n/ru";

export const Route = createFileRoute("/demo")({
  ssr: false,
  head: () => ({ meta: [
    { title: `${ru.title} — гостевое демо` },
    { name: "description", content: ru.guestExplanation },
    { property: "og:title", content: `${ru.title} — гостевое демо` },
    { property: "og:description", content: ru.guestExplanation },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: DemoApp,
});
