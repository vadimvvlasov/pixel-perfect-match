// What the backend can do and does not announce (the runner's heartbeat says only which variants it serves).

/**
 * The date interval: the runner on `fieldsr pipeline` searches a whole interval, so the "Интервал" mode is on.
 * VITE_INTERVALS=off at build time turns it off (shown but disabled, with a reason), e.g. for a runner rolled back to
 * one that cannot; the mock always understands intervals.
 */
export const INTERVALS_ENABLED = import.meta.env.VITE_INTERVALS !== "off" || import.meta.env.VITE_API_MODE === "mock";
