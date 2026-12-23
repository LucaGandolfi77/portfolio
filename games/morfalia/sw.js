// versioning:start
const __VERSIONED_APP_ID = "morfalia";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["morfalia-pwa-"];
// versioning:end

/* ===== MORFALIA · Offline Service Worker ===== */
const CACHE_PREFIX = 'morfalia-pwa-';
const CACHE_NAME = __VERSIONED_CACHE_NAME;

const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './icons/icon-192.svg',
  './icons/icon-512.svg',
  './vendor/three.js',
  './models/personaggi.glb',
  './models/animazioni.glb',
  './models/mimo.glb',
  './src/main.js',
  './src/data/config.js',
  './src/data/items.js',
  './src/data/biomini.js',
  './src/data/habitats.js',
  './src/data/story.js',
  './src/data/visitors.js',
  './src/engine/audio.js',
  './src/engine/storage.js',
  './src/engine/worldgen.js',
  './src/engine/simulation.js',
  './src/engine/models3d.js',
  './src/engine/bake.js',
  './src/engine/pathfind.js',
  './src/engine/guide.js',
  './src/engine/objectbatches.js',
  './src/engine/characters.js',
  './src/engine/renderer3d.js',
  './src/ui/input.js',
  './src/ui/hud.js'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        ASSETS.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch((err) => {
            console.warn('Morfalia SW skipped:', url, err);
          })
        )
      )
    )
  );
});

self.addEventListener('activate', (event) => {
  self.clients.claim();
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    )
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        })
        .catch(() => caches.match('./index.html'));
    })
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
