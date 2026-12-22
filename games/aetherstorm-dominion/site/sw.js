// Retired service worker. Aetherstorm moved from site/ to the game folder in
// 1.0.0; this worker clears the old Workbox caches, unregisters itself and
// sends open pages to the new address.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith("aetherstorm-") || n.startsWith("workbox-")).map((n) => caches.delete(n)));
    await self.registration.unregister();
    const clients = await self.clients.matchAll({ type: "window" });
    for (const c of clients) c.navigate(new URL("../", self.registration.scope).href);
  })());
});
