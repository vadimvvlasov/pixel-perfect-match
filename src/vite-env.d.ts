/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "mock": MockFieldsApi in the browser; otherwise HttpFieldsApi against the Worker. */
  readonly VITE_API_MODE?: "mock" | "http";
  /** "off": the date interval mode is disabled (a runner that cannot search intervals); on by default. */
  readonly VITE_INTERVALS?: "off";
}
