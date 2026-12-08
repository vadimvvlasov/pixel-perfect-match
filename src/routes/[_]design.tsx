// The design system's showcase (tokens, controls, cards): web/src/design/DesignPage.tsx, dev only.
import { createFileRoute } from "@tanstack/react-router";

import { DesignPage } from "@/design/DesignPage";

export const Route = createFileRoute("/_design")({
  ssr: false,
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw new Error("Unavailable");
  },
  component: DesignPage,
});
