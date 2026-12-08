// The whole app, in the browser only (MapLibre, localStorage, the URL hash): this replaces web/src/main.tsx.
// Lovable's preview has no Worker, so the backend is always the mock; `?scenario=` picks one of SCENARIOS
// (auth, rate-limited, tester, ...). Do not add an HTTP backend here: our deploy builds web/, not this project.
import { createFileRoute } from "@tanstack/react-router";
import { StrictMode, useState } from "react";

import { App } from "@/App";
import { ApiProvider } from "@/services/api";
import { MockFieldsApi, SCENARIOS } from "@/services/api/mock/MockFieldsApi";

export const Route = createFileRoute("/")({
  ssr: false,
  component: Index,
});

function newMock() {
  const asked = new URLSearchParams(location.search).get("scenario");
  const scenario = SCENARIOS.find((s) => s === asked) ?? "default";
  console.info(`fieldsr-demo: mock backend, scenario "${scenario}"`);
  return new MockFieldsApi({ scenario, latencyMs: 300 });
}

function Index() {
  const [api] = useState(newMock);
  return (
    <StrictMode>
      <ApiProvider api={api}>
        <App />
      </ApiProvider>
    </StrictMode>
  );
}
