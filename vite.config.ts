import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";
import { SECURITY_HEADERS } from "./src/lib/security-headers";

// Vite's React refresh needs an inline script on the dev server. Builds and preview keep the strict policy.
const allowDevInlineScripts = (policy: string) =>
  policy.replace("script-src 'self';", "script-src 'self' 'unsafe-inline';");

const devHeaders = Object.fromEntries(
  Object.entries(SECURITY_HEADERS).map(([name, value]) => [name, allowDevInlineScripts(value)]),
);

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
    headers: devHeaders,
  },
  preview: {
    headers: SECURITY_HEADERS,
  },
  plugins: [
    react(),
    { name: "dev-csp", apply: "serve" as const, transformIndexHtml: allowDevInlineScripts },
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: null,
      manifest: false,
      filename: "sw.js",
      devOptions: { enabled: false },
      workbox: {
        globPatterns: ["**/*.{js,css,html}"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/~oauth(?:\/|$)/],
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        runtimeCaching: [
          {
            urlPattern: ({ request, sameOrigin, url }) =>
              sameOrigin &&
              url.pathname.startsWith("/assets/") &&
              /\/[^/]+-[A-Za-z0-9_-]{8,}\.[^/]+$/.test(url.pathname) &&
              request.method === "GET",
            handler: "CacheFirst",
            options: {
              cacheName: "circuit-sage-hashed-assets",
              cacheableResponse: { statuses: [0, 200] },
              expiration: {
                maxEntries: 64,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
            },
          },
          {
            urlPattern: ({ request, sameOrigin }) =>
              sameOrigin &&
              request.method === "GET" &&
              ["script", "style", "worker", "image", "font", "manifest"].includes(
                request.destination,
              ),
            handler: "NetworkFirst",
            options: {
              cacheName: "circuit-sage-static",
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
    mode === "development" && componentTagger(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
