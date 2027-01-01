import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parseProblem } from "@/lib/problem-parser";
import { decodeSharedSolution, encodeSharedSolution } from "@/lib/share-solution";
import { buildReportHtml } from "@/lib/pdf-export";
import { hasPrototypePollution, rejectOversizedText } from "@/lib/input-guard";
import { SECURITY_HEADERS } from "@/lib/security-headers";
import { AUTH_ENABLED, PAYMENTS_ENABLED, SALES_UI_ENABLED } from "@/lib/feature-flags";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("Security lockdown", () => {
  it("ships the required HTTP security headers", () => {
    const headers = read("public/_headers");
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      expect(headers).toContain(name);
      expect(headers).toContain(value.slice(0, 24));
    }
    const html = read("index.html");
    expect(html).toContain("Content-Security-Policy");
    expect(html).toContain("nosniff");
    for (const source of [headers, html, SECURITY_HEADERS["Content-Security-Policy"]]) {
      expect(source).toContain("connect-src 'self';");
      expect(source).not.toMatch(/supabase|lovable/i);
    }
  });

  it("rejects oversized problem text and prototype-pollution objects", () => {
    expect(() => rejectOversizedText("x".repeat(8001))).toThrow(/exceeds/);
    expect(() => parseProblem("x".repeat(8001))).toThrow(/exceeds/);
    expect(hasPrototypePollution(JSON.parse('{"__proto__": {"admin": true}}'))).toBe(true);
  });

  it("does not execute XSS payloads in PDF or share output", () => {
    const html = buildReportHtml({
      title: '<img src=x onerror=alert(1)>',
      steps: ['<script>steal()</script>'],
      results: [{ label: "V2", value: "<b>8 V</b>" }],
      verification: "verified",
    });
    expect(html).not.toContain("<script>steal()");
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;script&gt;steal()");
    const encoded = encodeSharedSolution({
      title: "<script>alert(1)</script>",
      steps: ["ok"],
      verification: "unverified",
    });
    expect(decodeSharedSolution(encoded)?.title).toContain("<script>");
    expect(decodeSharedSolution("%%%")).toBeNull();
    expect(decodeSharedSolution("a".repeat(12001))).toBeNull();
  });

  it("keeps sales and payments off and finds no eval of user input", () => {
    expect(AUTH_ENABLED).toBe(false);
    expect(PAYMENTS_ENABLED).toBe(false);
    expect(SALES_UI_ENABLED).toBe(false);
    const files = [
      "src/lib/problem-parser.ts",
      "src/lib/quantity.ts",
      "src/lib/share-solution.ts",
      "src/lib/pdf-export.ts",
      "src/lib/circuit-solver.ts",
    ];
    for (const file of files) {
      const source = read(file);
      expect(source).not.toMatch(/\beval\s*\(/);
      expect(source).not.toMatch(/new Function\s*\(/);
    }
  });

  it("keeps AI edge functions on schema checks, rate limits, and safe errors", () => {
    const safety = read("supabase/functions/_shared/ai-safety.ts");
    const extract = read("supabase/functions/circuit-extract/index.ts");
    const checkout = read("supabase/functions/create-checkout/index.ts");
    const subscription = read("supabase/functions/check-subscription/index.ts");
    expect(safety).toContain("consume_ai_request");
    expect(safety).toContain("readBody");
    expect(extract).toContain("safeParse");
    expect(checkout).toContain("Checkout is unavailable.");
    expect(subscription).toContain("Subscription check failed.");
    expect(checkout).not.toContain("error.stack");
    expect(subscription).not.toContain("error.stack");
    expect(read("supabase/migrations/20261221200000_lock_guest_solves_and_tier_columns.sql")).toContain("guest_solves");
  });
});
