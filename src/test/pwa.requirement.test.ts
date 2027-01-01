import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { isServiceWorkerContextAllowed } from "@/lib/register-sw";

const publicFile = (name: string) =>
  readFileSync(resolve(process.cwd(), "public", name));

describe("Circuit Sage can be installed as an app", () => {
  it("The install manifest launches Circuit Sage as a standalone app", () => {
    const manifest = JSON.parse(
      publicFile("manifest.webmanifest").toString("utf8"),
    );

    expect(manifest.name).toBe("Circuit Sage — Step-by-step circuit analysis");
    expect(manifest.short_name).toBe("Circuit Sage");
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
    expect(manifest.display).toBe("standalone");
    expect(manifest.description).toContain("Verified step-by-step circuit analysis");
  });

  it("Every install icon is a valid PNG at its advertised dimensions", () => {
    const icons = [
      ["icon-192.png", 192],
      ["icon-512.png", 512],
      ["icon-512-maskable.png", 512],
      ["apple-touch-icon.png", 180],
    ] as const;

    for (const [name, size] of icons) {
      const png = publicFile(name);
      expect(png.subarray(1, 4).toString("ascii")).toBe("PNG");
      expect(png.readUInt32BE(16)).toBe(size);
      expect(png.readUInt32BE(20)).toBe(size);
    }
  });

  it("The app advertises its manifest, dark theme, and Apple home-screen metadata", () => {
    const html = readFileSync(resolve(process.cwd(), "index.html"), "utf8");

    expect(html).toContain('href="/manifest.webmanifest"');
    expect(html).toContain('href="/apple-touch-icon.png"');
    expect(html).toContain('name="theme-color" content="#0B0D12"');
    expect(html).toContain(
      'name="mobile-web-app-capable" content="yes"',
    );
    expect(html).toContain("Content-Security-Policy");
  });
});

describe("The offline app shell stays out of development and previews", () => {
  const allowedOptions = {
    production: true,
    hostname: "circuitsage.autodration.com",
    framed: false,
    search: "",
  };

  it("A production app on its public domain may register the offline shell", () => {
    expect(isServiceWorkerContextAllowed(allowedOptions)).toBe(true);
  });

  it("Development never registers the offline shell", () => {
    expect(
      isServiceWorkerContextAllowed({ ...allowedOptions, production: false }),
    ).toBe(false);
  });

  it("A copy of the build on any other address never registers the offline shell", () => {
    expect(
      isServiceWorkerContextAllowed({
        ...allowedOptions,
        hostname:
          "id-preview--574529b6-9d9a-46c2-8cbc-00c5bd1e29be.lovable.app",
      }),
    ).toBe(false);
  });

  it("The offline shell kill switch prevents registration", () => {
    expect(
      isServiceWorkerContextAllowed({ ...allowedOptions, search: "?sw=off" }),
    ).toBe(false);
  });

  it("An embedded preview never registers the offline shell", () => {
    expect(
      isServiceWorkerContextAllowed({ ...allowedOptions, framed: true }),
    ).toBe(false);
  });
});
