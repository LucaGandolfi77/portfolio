// versioning:start
const __VERSIONED_APP_ID = "syncro-roller-cup";
const __VERSIONED_APP_VERSION = "1.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["syncro-roller-cup-"];
// versioning:end

const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './src/data.js',
  './src/formations.js',
  './src/engine.js',
  './src/fantaroller-data.js',
  './src/fantaroller.js',
  './src/renderer.js',
  './src/audio.js',
  './src/main.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './assets/renders/rink_parquet.png',
  './assets/renders/hero_arena.png',
  './assets/renders/hero_skater.png',
  './assets/renders/skater_gold.png',
  './assets/renders/skater_rose.png',
  './assets/renders/skater_aqua.png',
  './assets/renders/skater_violet.png',
  './assets/renders/skater_spin.png',
  './assets/renders/trophy_worldcup.png',
  './assets/renders/medal_gold.png',
  './assets/renders/medal_silver.png',
  './assets/renders/medal_bronze.png',
  './assets/renders/badge_push.png',
  './assets/renders/badge_balance.png',
  './assets/renders/skate_emblem.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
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

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(event.request, copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then((hit) => hit || fetch(event.request).then((res) => {
      if (res && res.ok && event.request.url.startsWith(self.location.origin)) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(event.request, copy));
      }
      return res;
    }))
  );
});
