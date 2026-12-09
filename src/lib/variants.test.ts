import { describe, expect, it } from "vitest";
import { isGuest } from "./access";
import { guestVariantDescription, guestVariantName } from "./variants";

describe("guest access and method names", () => {
  it("recognizes only the guest role", () => {
    expect(isGuest({ role: "guest" } as never)).toBe(true);
    expect(isGuest({ role: "member" } as never)).toBe(false);
    expect(isGuest(undefined)).toBe(false);
  });

  it.each([
    ["sen2sr-da", "Точный"],
    ["fieldsr", "Сезонный"],
    ["tci-da", "Быстрый"],
  ] as const)("%s is shown as %s", (id, name) => {
    expect(guestVariantName(id)).toBe(name);
    expect(guestVariantDescription(id).length).toBeGreaterThan(20);
  });
});
