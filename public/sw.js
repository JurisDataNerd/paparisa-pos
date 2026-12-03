const CACHE_NAME = "paparisa-pos-v5";
const SHELL_ROUTES = [
  "/login",
  "/logo-paparisa.png",
  "/logo-paparisa-1.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        SHELL_ROUTES.map(async (url) => {
          const res = await fetch(url);
          if (res.ok && !res.redirected) {
            await cache.put(url, res);
          }
        })
      )
    )
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  if (req.headers.get("Next-Action")) return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Never cache API endpoints
  if (url.pathname.startsWith("/api/")) return;

  // Cache-first for immutable Next build assets, icons, and product photos
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/products/") ||
    url.pathname.startsWith("/uploads/") ||
    url.pathname.startsWith("/logo-paparisa") ||
    url.pathname === "/favicon.ico"
  ) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req)
          .then((res) => {
            if (res.ok) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
            }
            return res;
          })
          .catch(() => Response.error());
      })
    );
    return;
  }

  // Network-first for Next.js App Router soft-navigation RSC payloads, with offline cache fallback
  const isRsc = url.searchParams.has("_rsc") || req.headers.get("RSC") === "1";
  if (isRsc && !req.headers.get("Next-Router-Prefetch")) {
    const cacheKey = `${url.origin}${url.pathname}?__rsc_cache=1`;
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && !res.redirected) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, clone));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(cacheKey, { ignoreVary: true });
          return cached ?? Response.error();
        })
    );
    return;
  }

  // Network-first for app pages/navigations so online data is fresh, falling back to cached shell offline
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && !res.redirected) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
          }
          return res;
        })
        .catch(async () => {
          const exact = await caches.match(req);
          if (exact) return exact;
          const fallback = (await caches.match("/pos")) || (await caches.match("/login"));
          return fallback ?? Response.error();
        })
    );
  }
});
