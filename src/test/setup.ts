import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
  // what a test remembered in the browser (the open tab, «Понятно») does not leak into the next one
  if (typeof localStorage !== "undefined") localStorage.clear();
  if (typeof history !== "undefined") history.replaceState(null, "", "/"); // nor the address (the tab, a job, a result)
});

// jsdom has no ResizeObserver; cmdk (the ⌘K palette's list) observes its height.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
// nor scrollIntoView, which cmdk calls on the selected item (the node environment of the Worker tests has no Element)
if (typeof Element !== "undefined") Element.prototype.scrollIntoView ??= function () {};
