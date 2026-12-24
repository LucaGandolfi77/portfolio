// versioning:start
const __VERSIONED_APP_ID = "bros-saga-pwa";
const __VERSIONED_APP_VERSION = "0.8.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["bros-saga-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["bros-saga-"];
// versioning:end

const CACHE = __VERSIONED_CACHE_NAME;
const SHELL = [
  './', './index.html', './manifest.webmanifest', './icon.svg',
  './art/ui/title.webp', './art/ui/icon-192.png', './art/ui/icon-512.png',
  './art/sprites/atlas.webp', './art/sprites/atlas.json',
  './art/tiles/atlas.png', './art/tiles/atlas.json',
  './art/areas/plains.webp', './art/areas/forest.webp', './art/areas/town.webp',
  './art/areas/cavern.webp', './art/areas/harbour.webp', './art/areas/keep.webp',
  './art/areas/dune.webp', './art/areas/frost.webp', './art/areas/citadel.webp',
  './art/areas/sunken.webp', './art/areas/clockworks.webp', './art/areas/stormpeak.webp',
  './art/areas/nightgate.webp'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.startsWith('bros-saga-')).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
    if (res && res.status === 200 && res.type === 'basic') {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
    }
    return res;
  }).catch(() => caches.match('./index.html'))));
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
