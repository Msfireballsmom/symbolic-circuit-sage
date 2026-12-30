import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { AUTH_ENABLED, PAYMENTS_ENABLED, SALES_UI_ENABLED } from "@/lib/feature-flags";
import { COPYRIGHT_LINE, PUBLIC_ROUTES, PUBLIC_SITE_ORIGIN } from "@/lib/site-config";
import { decodeSharedSolution, encodeSharedSolution } from "@/lib/share-solution";

describe("Public discovery files stay honest and crawlable", () => {
  it("keeps sales flags off", () => {
    expect(AUTH_ENABLED).toBe(false);
    expect(PAYMENTS_ENABLED).toBe(false);
    expect(SALES_UI_ENABLED).toBe(false);
  });

  it("publishes a sitemap of the public routes and a robots file that points at it", () => {
    const sitemap = readFileSync(resolve(process.cwd(), "public/sitemap.xml"), "utf8");
    const robots = readFileSync(resolve(process.cwd(), "public/robots.txt"), "utf8");
    for (const route of PUBLIC_ROUTES) expect(sitemap).toContain(`<loc>${PUBLIC_SITE_ORIGIN}${route}</loc>`);
    expect(robots).toContain(`Sitemap: ${PUBLIC_SITE_ORIGIN}/sitemap.xml`);
  });

  it("ships a Digital Asset Links template and the city-only copyright line", () => {
    const assetlinks = readFileSync(resolve(process.cwd(), "public/.well-known/assetlinks.json"), "utf8");
    expect(assetlinks).toContain("android_app");
    expect(assetlinks).toContain("com.autodration.circuitsage");
    expect(assetlinks).toContain("REPLACE_WITH_PLAY_APP_SIGNING_SHA256");
    expect(COPYRIGHT_LINE).toBe("© 2026 Barbi Hartl · Traverse City, Michigan");
  });

  it("round-trips a shared solution payload", () => {
    const encoded = encodeSharedSolution({
      title: "DC Nodal Analysis",
      steps: ["V2 = 8 V"],
      results: [{ label: "V2", value: "8 V" }],
      verification: "verified",
    });
    expect(decodeSharedSolution(encoded)?.results?.[0].value).toBe("8 V");
  });
});
