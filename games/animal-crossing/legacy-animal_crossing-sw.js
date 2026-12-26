// The game moved to games/laguna. This worker only cleans up after the old one, then retires.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((n) => n.startsWith("animal-crossing--") || n.startsWith("animal_crossing-")).map((n) => caches.delete(n))))
    .then(() => self.registration.unregister())
    .then(() => self.clients.matchAll({ type: 'window' }))
    .then((all) => Promise.all(all.map((c) => c.navigate(c.url).catch(() => {})))));
});
