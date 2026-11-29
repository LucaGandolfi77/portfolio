// BlackHoleOrbit — offline service worker (portfolio PWA kit). __BUILD_ID__ becomes the
// commit SHA at deploy; only caches with this game's prefix are removed.
const PREFIX = 'blackhole-orbit-';
const CACHE = PREFIX + '__BUILD_ID__';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './js/audio.js',
  './js/data.js',
  './js/game.js',
  './js/save.js',
  './js/sprites.js',
  './js/ui.js',
  './js/world.js',
  './style.css',
  './vendor/pixi.min.js'
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.startsWith(PREFIX)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request).then((hit) => hit || caches.match('./index.html'))));
    return;
  }
  // stale-while-revalidate: what was seen once works offline afterwards
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request).then((hit) => {
    const fresh = fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || fresh;
  })));
});
