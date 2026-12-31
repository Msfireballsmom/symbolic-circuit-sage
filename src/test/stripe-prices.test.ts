import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

const KEYS = ["STUDENT", "STUDENT_YEARLY", "PRO", "TEAM"] as const;

describe("Stripe prices come from the environment", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("has no built-in Stripe ids and maps nothing when none are set", async () => {
    for (const key of KEYS) vi.stubEnv(`VITE_STRIPE_PRICE_${key}`, "");
    vi.resetModules();
    const { TIERS, PRICE_TO_TIER } = await import("@/lib/tier-config");
    expect(Object.values(TIERS).map((tier) => tier.price_id)).toEqual(["", "", ""]);
    expect(PRICE_TO_TIER).toEqual({});
    expect(readFileSync("src/lib/tier-config.ts", "utf8")).not.toMatch(/(price|prod)_[A-Za-z0-9]{8,}/);
  });

  it("uses the ids it is given", async () => {
    for (const key of KEYS) vi.stubEnv(`VITE_STRIPE_PRICE_${key}`, `test-${key}`);
    vi.resetModules();
    const { TIERS, PRICE_TO_TIER } = await import("@/lib/tier-config");
    expect(TIERS.pro.price_id).toBe("test-PRO");
    expect(PRICE_TO_TIER["test-TEAM"]).toBe("team");
    expect(PRICE_TO_TIER["test-STUDENT_YEARLY"]).toBe("student");
  });
});
