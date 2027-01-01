// The only place the offline service worker is registered. It must never run in
// dev, inside an iframe or on a Lovable preview host: a worker there keeps
// serving stale pages after the code changes.

const SW_PATH = "/sw.js";
const PROJECT_ID = "ceee546f-096b-415b-86fd-1469befd08b4";
const LOVABLE_ZONES = ["lovable.app", "gpt-eng.com", "gptengineer.run"];
const PREVIEW_LABEL = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;
const DEV_ZONES = ["lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"];

/** True for Lovable preview and editor hosts; published and custom domains are false. */
export function isPreviewHost(rawHostname: string): boolean {
  const hostname = rawHostname.toLowerCase();
  if (DEV_ZONES.some((zone) => hostname === zone || hostname.endsWith(`.${zone}`))) return true;
  const zone = LOVABLE_ZONES.find((z) => hostname.endsWith(`.${z}`));
  if (!zone) return false;
  const label = hostname.split(".")[0] ?? "";
  return PREVIEW_LABEL.test(label) || label === `project--${PROJECT_ID}-dev`;
}

function inIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function registrationRefused(): boolean {
  return (
    !import.meta.env.PROD ||
    inIframe() ||
    isPreviewHost(window.location.hostname) ||
    new URLSearchParams(window.location.search).get("sw") === "off"
  );
}

async function unregisterAppWorkers(): Promise<void> {
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.allSettled(
    registrations
      .filter((registration) => {
        const worker = registration.active ?? registration.waiting ?? registration.installing;
        return worker ? new URL(worker.scriptURL).pathname === SW_PATH : false;
      })
      .map((registration) => registration.unregister()),
  );
}

/** Keeps a copy of the current page so it can open with no connection. */
async function cacheCurrentPage(scope: string, refresh: boolean): Promise<void> {
  try {
    const cache = await caches.open(`workbox-runtime-${scope}`);
    const path = window.location.pathname;
    if (!refresh && (await cache.match(path))) return;
    const response = await fetch(path, { credentials: "same-origin" });
    if (response.ok) await cache.put(path, response);
  } catch {
    // Offline or storage blocked: the worker caches the page on the next visit.
  }
}

export async function registerServiceWorker(): Promise<void> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    if (registrationRefused()) {
      await unregisterAppWorkers();
      return;
    }
    const registration = await navigator.serviceWorker.register(SW_PATH, { scope: "/" });
    await navigator.serviceWorker.ready;
    await cacheCurrentPage(registration.scope, false);
    // After an update the saved page must match the newly saved app files.
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      void cacheCurrentPage(registration.scope, true);
    });
  } catch (error) {
    console.warn("Offline support could not start", error);
  }
}
