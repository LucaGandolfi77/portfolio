// versioning:start
const __VERSIONED_APP_ID = "court-clash";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["court-clash-v3"];
const __VERSIONED_LEGACY_PREFIXES = ["court-clash-"];
// versioning:end

/* Dunk Deck — offline cache. Whole game is pre-cached on install: it plays fully offline. */
const CACHE = __VERSIONED_CACHE_NAME;
const CORE = [
  './',
  './index.html',
  './offline.html',
  './manifest.webmanifest',
  './style.css',
  './js/audio.js',
  './js/config.js',
  './js/i18n.js',
  './js/main.js',
  './js/ui/match-view.js',
  './js/core/rng.js',
  './js/render/court.js',
  './js/render/portrait.js',
  './js/meta/economy.js',
  './js/meta/league.js',
  './js/meta/progression.js',
  './js/meta/save.js',
  './js/sim/bot.js',
  './js/sim/headless.js',
  './js/sim/match.js',
  './js/data/arenas.js',
  './js/data/bots.js',
  './js/data/cards.js',
  './js/data/league-odds.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable.png',
  './icons/apple-touch-icon.png',
  './icons/icon.svg',
  './icons/icon-maskable.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE)
    .then(cache => Promise.allSettled(CORE.map(url => cache.add(new Request(url, { cache: 'reload' })))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).then(response => {
      const copy = response.clone();
      caches.open(CACHE).then(cache => cache.put(event.request, copy)).catch(() => {});
      return response;
    }).catch(async () => (await caches.match(event.request, { ignoreSearch: true })) || (await caches.match('./index.html')) || (await caches.match('./offline.html'))));
    return;
  }
  event.respondWith(caches.match(event.request, { ignoreSearch: true }).then(hit => hit || fetch(event.request).then(response => {
    if (response.ok) { const copy = response.clone(); caches.open(CACHE).then(cache => cache.put(event.request, copy)).catch(() => {}); }
    return response;
  })));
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
