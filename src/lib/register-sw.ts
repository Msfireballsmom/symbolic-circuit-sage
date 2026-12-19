const PREVIEW_DOMAINS = ["lovable.app", "gpt-eng.com", "gptengineer.run"];
const PREVIEW_LABEL = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;
const DEV_PROJECT_LABEL = /^project--.+-dev$/;

function isDomainOrSubdomain(hostname: string, domain: string): boolean {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

export function isServiceWorkerContextAllowed(options: {
  production: boolean;
  hostname: string;
  framed: boolean;
  search: string;
}): boolean {
  if (!options.production || options.framed) return false;

  const hostname = options.hostname.toLowerCase();
  if (new URLSearchParams(options.search).get("sw") === "off") return false;
  if (
    isDomainOrSubdomain(hostname, "lovableproject.com") ||
    isDomainOrSubdomain(hostname, "lovableproject-dev.com") ||
    isDomainOrSubdomain(hostname, "beta.lovable.dev")
  ) {
    return false;
  }

  const firstLabel = hostname.split(".")[0];
  const isPreviewDomain = PREVIEW_DOMAINS.some((domain) =>
    hostname.endsWith(`.${domain}`),
  );
  if (
    isPreviewDomain &&
    (PREVIEW_LABEL.test(firstLabel) || DEV_PROJECT_LABEL.test(firstLabel))
  ) {
    return false;
  }

  return true;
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
