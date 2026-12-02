import { describe, expect, it } from "vitest";
import { entitlementIsReadable, isAncestralReadable } from "./access-gate";

describe("paid reading gate", () => {
  const free = new Set(["personality"]);

  it("opens a free sphere only when the product is free", () => {
    expect(entitlementIsReadable({ sphere: "personality", source: "free", purchase: null }, free)).toBe(true);
    expect(entitlementIsReadable({ sphere: "spirituality", source: "free", purchase: null }, free)).toBe(false);
  });

  it("opens a paid sphere only after a confirmed payment", () => {
    expect(
      entitlementIsReadable(
        { sphere: "spirituality", source: "purchase", purchase: { status: "pending", paidAt: null } },
        free
      )
    ).toBe(false);
    expect(
      entitlementIsReadable(
        { sphere: "spirituality", source: "purchase", purchase: { status: "paid", paidAt: null } },
        free
      )
    ).toBe(false);
    expect(
      entitlementIsReadable(
        {
          sphere: "spirituality",
          source: "purchase",
          purchase: { status: "paid", paidAt: new Date("2026-10-15T12:00:00Z") }
        },
        free
      )
    ).toBe(true);
  });

  it("opens bundle spheres from a paid bundle purchase", () => {
    expect(
      entitlementIsReadable(
        {
          sphere: "health",
          source: "bundle",
          purchase: { status: "paid", paidAt: new Date("2026-10-15T12:00:00Z") }
        },
        new Set()
      )
    ).toBe(true);
  });

  it("allows admin grants and rejects unknown sources", () => {
    expect(entitlementIsReadable({ sphere: "money", source: "admin", purchase: null }, new Set())).toBe(true);
    expect(entitlementIsReadable({ sphere: "money", source: "hack", purchase: null }, new Set())).toBe(false);
  });

  it("opens the starter (first) sphere without a free product flag", () => {
    expect(entitlementIsReadable({ sphere: "personality", source: "starter", purchase: null }, new Set())).toBe(true);
  });
});

describe("ancestral program gate", () => {
  it("stays locked while only one neighbouring sphere is open", () => {
    expect(isAncestralReadable(["personality", "spirituality"], new Set(["personality"]))).toBe(false);
    expect(isAncestralReadable(["health", "personality"], new Set(["personality"]))).toBe(false);
  });

  it("opens only when both neighbouring spheres are unlocked", () => {
    expect(isAncestralReadable(["personality", "spirituality"], new Set(["personality", "spirituality"]))).toBe(true);
    expect(isAncestralReadable(["spirituality", "money"], new Set(["spirituality"]))).toBe(false);
    expect(isAncestralReadable(["health", "personality"], new Set(["personality", "health"]))).toBe(true);
  });

  it("stays locked without both neighbours, even if the starter sphere is open", () => {
    expect(isAncestralReadable([], new Set(["personality"]))).toBe(false);
    expect(isAncestralReadable(["relationships", "health"], new Set(["personality", "relationships"]))).toBe(false);
  });
});
