const CACHE_NAME = "velora-shell-v37";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css?v=12",
  "./home.css?v=21",
  "./app.js?v=161",
  "./manifest.webmanifest",
  "./assets/velora-mark.svg?v=14",
  "./assets/hero-velora-moonlit.svg",
  "./assets/hero-velora-rose.svg",
  "./assets/hero-velora-starlight.svg",
  "./assets/velora-new-year-ayu-2027.webp"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.allSettled(APP_SHELL.map(path => cache.add(path)));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith("velora-shell-") && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes("/auth/") || url.pathname.includes("/rest/") || url.pathname.includes("/storage/")) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put("./index.html", response.clone());
        }
        return response;
      } catch {
        return (await caches.match("./index.html")) || (await caches.match("./")) || Response.error();
      }
    })());
    return;
  }

  const isAppAsset = /\.(?:css|js|svg|webmanifest|webp|jpg|jpeg|png)$/.test(url.pathname) || url.pathname.endsWith("/index.html");
  if (!isAppAsset) return;
  event.respondWith((async () => {
    const cached = await caches.match(request);
    const network = fetch(request).then(async response => {
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    }).catch(() => null);
    return cached || await network || Response.error();
  })());
});
