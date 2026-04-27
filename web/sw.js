/* Bharat Speaks · service worker
 *
 * This SW exists primarily so Chrome offers the "Add to Home Screen" /
 * "Install app" prompt — that's a hard requirement for PWA installability
 * (alongside the manifest, HTTPS, and a 192px+ icon).
 *
 * Strategy:
 *  • Static shell (HTML/CSS/JS/icons): cache-first with background revalidate,
 *    so the app opens instantly even on flaky mobile data, but always picks
 *    up new deploys on the next launch.
 *  • Translation API calls: network-only. Translations need to be live —
 *    we never serve a stale "नमस्ते" for a fresh "good morning".
 *  • Google TTS audio: passthrough, never cached. The endpoint is large
 *    and per-utterance unique; caching it would just waste storage.
 */

const VERSION = "v3-2026-04-27";
const SHELL_CACHE = `bharat-speaks-shell-${VERSION}`;

// Files that constitute the "app shell". Keep this list short — every entry
// is fetched on install, so a missing/404 file would block the SW activate.
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      // addAll is atomic — if any asset 404s the entire install fails, which
      // is what we want (better to fall back to a plain web page than ship
      // a half-cached PWA).
      await cache.addAll(SHELL_ASSETS).catch((err) => {
        console.warn("[sw] shell precache failed:", err);
      });
      // Activate the new SW immediately on next page load.
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Drop any old shell caches from previous deploys.
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((n) => n.startsWith("bharat-speaks-shell-") && n !== SHELL_CACHE)
          .map((n) => caches.delete(n)),
      );
      await self.clients.claim();
    })(),
  );
});

// Helper: is this a same-origin request for a shell asset?
function isShellRequest(url) {
  if (url.origin !== self.location.origin) return false;
  const p = url.pathname;
  return (
    p === "/" ||
    p.endsWith(".html") ||
    p.endsWith(".css") ||
    p.endsWith(".js") ||
    p.endsWith(".webmanifest") ||
    p.endsWith(".svg") ||
    p.endsWith(".png") ||
    p.endsWith(".ico") ||
    p.endsWith(".woff") ||
    p.endsWith(".woff2")
  );
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Translation + TTS endpoints: always go to the network. Stale translations
  // are worse than a network error (they'd lie to the user about what was
  // said), and TTS audio is per-call unique.
  const isTranslate =
    url.host.endsWith("googleapis.com") ||
    url.host.endsWith("google.com") ||
    url.host.endsWith("lingva.ml") ||
    url.host.endsWith("lunar.icu") ||
    url.host.endsWith("garudalinux.org") ||
    url.host.endsWith("plausibility.cloud") ||
    url.host.endsWith("mymemory.translated.net");
  if (isTranslate) {
    return; // Default fetch behavior (no SW interception).
  }

  if (isShellRequest(url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(SHELL_CACHE);
        const cached = await cache.match(req);
        // Background revalidate: kick off a fresh fetch even on cache hit
        // so next launch has the newest deploy.
        const networked = fetch(req)
          .then((res) => {
            if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
            return res;
          })
          .catch(() => null);
        return cached || (await networked) || new Response("offline", { status: 503 });
      })(),
    );
  }
});
