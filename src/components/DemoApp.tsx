import { StrictMode, useState } from "react";
import { App } from "@/App";
import { ApiProvider } from "@/services/api";
import { MockFieldsApi, SCENARIOS } from "@/services/api/mock/MockFieldsApi";

function newMock() {
  const asked = new URLSearchParams(location.search).get("scenario");
  const scenario = SCENARIOS.find((s) => s === asked) ?? (location.pathname === "/demo" ? "guest" : "default");
  console.info(`fieldsr-demo: mock backend, scenario "${scenario}"`);
  return new MockFieldsApi({ scenario, latencyMs: 300 });
}

export function DemoApp() {
  const [api] = useState(newMock);
  return (
    <StrictMode>
      <ApiProvider api={api}>
        <App />
      </ApiProvider>
    </StrictMode>
  );
}
