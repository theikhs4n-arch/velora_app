// VELORA: service worker dinonaktifkan sementara untuk memastikan pembaruan kode login dimuat.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.map((key) => caches.delete(key)));
  await self.clients.claim();
})()));
