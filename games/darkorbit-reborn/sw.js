// The game moved to ../ember-meridian/. This worker replaces the old one, removes its caches and retires.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => n.startsWith('darkorbit-reborn-')).map((n) => caches.delete(n))))
      .then(() => self.registration.unregister())
  );
});
