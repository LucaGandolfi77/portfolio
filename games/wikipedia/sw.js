// versioning:start
const __VERSIONED_APP_ID = "wikipedia";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["wikipedia-"];
// versioning:end

// Lemma — offline service worker. The whole game is cached at install, so one
// visit is enough to play without a network. Wikipedia answers are never cached
// here: js/live.js keeps a small, expiring copy of its own.
const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './assets/arts.webp',
  './assets/daily.webp',
  './assets/everyday.webp',
  './assets/history.webp',
  './assets/nature.webp',
  './assets/places.webp',
  './assets/science.webp',
  './assets/space.webp',
  './assets/tech.webp',
  './data/atlas.js',
  './data/clues.js',
  './data/hubs.js',
  './data/measured.js',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './js/app.js',
  './js/content.js',
  './js/core/game.js',
  './js/core/rng.js',
  './js/core/text.js',
  './js/core/timer.js',
  './js/glass.js',
  './js/i18n.js',
  './js/live.js',
  './js/modes/clues.js',
  './js/modes/duel.js',
  './js/modes/route.js',
  './js/sound.js',
  './js/spring.js',
  './js/store.js',
  './js/ui.js'
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    // the page itself: network first, so an update arrives; cached copy offline
    e.respondWith(fetch(req).then((res) => (res.ok ? res : caches.match('./index.html').then((hit) => hit || res)))
      .catch(() => caches.open(CACHE).then((c) => c.match('./index.html'))));
    return;
  }
  e.respondWith(caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: true })).then((hit) => hit || fetch(req)));
});

// versioning:cleanup
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(
        names
          .filter((name) =>
            !name.startsWith(__VERSIONED_CACHE_NAME) &&
            (name.startsWith(`${__VERSIONED_APP_ID}--`) ||
              __VERSIONED_LEGACY_NAMES.includes(name) ||
              __VERSIONED_LEGACY_PREFIXES.some((prefix) => name.startsWith(prefix)))
          )
          .map((name) => caches.delete(name))
      )
    ).then(() => self.clients.claim())
  );
});
