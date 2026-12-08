import { afterEach, describe, expect, it, vi } from "vitest";
import { hasWebGL } from "./webgl";

afterEach(() => vi.restoreAllMocks());

describe("hasWebGL", () => {
  it("is true when a canvas gives a WebGL 2 or WebGL 1 context", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(((kind: string) => (kind === "webgl" ? {} : null)) as never);
    expect(hasWebGL()).toBe(true);
  });
  it("is false when the browser gives none or throws", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    expect(hasWebGL()).toBe(false);
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(hasWebGL()).toBe(false);
  });
});
