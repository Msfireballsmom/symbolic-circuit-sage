import { PUBLIC_SITE_ORIGIN } from "./site-config";

/** Only the public site and a local production build may install the offline shell. */
const ALLOWED_HOSTS = [new URL(PUBLIC_SITE_ORIGIN).hostname, "localhost", "127.0.0.1"];

export function isServiceWorkerContextAllowed(options: {
  production: boolean;
  hostname: string;
  framed: boolean;
  search: string;
}): boolean {
  if (!options.production || options.framed) return false;

  const hostname = options.hostname.toLowerCase();
  if (new URLSearchParams(options.search).get("sw") === "off") return false;
  return ALLOWED_HOSTS.includes(hostname);
}

async function unregisterAppWorker(): Promise<void> {
  const registrations = await navigator.serviceWorker.getRegistrations();
  const appRegistrations = registrations.filter((registration) =>
    [registration.active, registration.waiting, registration.installing].some(
      (worker) => worker && new URL(worker.scriptURL).pathname === "/sw.js",
    ),
  );
  await Promise.allSettled(
    appRegistrations.map((registration) => registration.unregister()),
  );
}

export async function registerAppServiceWorker(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;

  try {
    const allowed = isServiceWorkerContextAllowed({
      production: import.meta.env.PROD,
      hostname: window.location.hostname,
      framed: window.self !== window.top,
      search: window.location.search,
    });

    if (!allowed) {
      await unregisterAppWorker();
      return;
    }

    await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  } catch (error) {
    console.warn("Circuit Sage offline setup is unavailable", error);
  }
}
