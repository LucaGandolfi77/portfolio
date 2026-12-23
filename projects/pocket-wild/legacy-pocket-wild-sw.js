/* Retired: the old launcher page had its own worker. This one removes itself and its two files. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  if (await caches.has('./')) { const c = await caches.open('./'); for (const f of ['./legacy-pocket-wild.html', './legacy-pocket-wild.webmanifest']) await c.delete(f); }
  await self.registration.unregister();
  for (const w of await self.clients.matchAll({ type: 'window' })) w.navigate(w.url).catch(() => {});
})()));
