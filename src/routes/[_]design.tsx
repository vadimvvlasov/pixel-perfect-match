// The design system's showcase (tokens, controls, cards): web/src/design/DesignPage.tsx, dev only.
import { createFileRoute } from "@tanstack/react-router";

import { DesignPage } from "@/design/DesignPage";

export const Route = createFileRoute("/_design")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Поля по клику — дизайн-система" },
    { name: "description", content: "Компоненты и состояния интерфейса Поля по клику." },
    { property: "og:title", content: "Поля по клику — дизайн-система" },
    { property: "og:description", content: "Витрина компонентов интерфейса спутниковой карты и расчётов полей." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw new Error("Unavailable");
  },
  component: DesignPage,
});
