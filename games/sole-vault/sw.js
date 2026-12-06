// versioning:start
const __VERSIONED_APP_ID = "sole-vault";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end

/* Offline shell. Blender .glb models (assets/models/**) are not listed: the fetch handler keeps each one
 * after its first visit, so adding models never needs a list change. */
const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './',
  './assets/manifest.json',
  './data/archive.json',
  './data/silhouettes.json',
  './data/sneakers.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable.png',
  './icons/icon.svg',
  './index.html',
  './manifest.webmanifest',
  './src/logic/achievements.js',
  './src/logic/battle.js',
  './src/logic/catalog.js',
  './src/logic/drops.js',
  './src/logic/economy.js',
  './src/logic/eggs.js',
  './src/logic/flair.js',
  './src/logic/missions.js',
  './src/logic/raffle.js',
  './src/logic/rng.js',
  './src/logic/save.js',
  './src/logic/wall.js',
  './src/render/assets.js',
  './src/render/base.js',
  './src/render/cardface.js',
  './src/render/cardmat.js',
  './src/render/cardview.js',
  './src/render/carousel.js',
  './src/render/crates.js',
  './src/render/diorama.js',
  './src/render/inspector.js',
  './src/render/materials.js',
  './src/render/pack.js',
  './src/render/quality.js',
  './src/render/reveal.js',
  './src/render/rip.js',
  './src/render/shoe.js',
  './src/render/shoegeom.js',
  './src/render/stage.js',
  './src/render/thumbs.js',
  './src/ui/app.js',
  './src/ui/audio.js',
  './src/ui/dom.js',
  './src/ui/main.js',
  './src/ui/spring.js',
  './src/ui/tilt.js',
  './src/ui/views/archive.js',
  './src/ui/views/battle.js',
  './src/ui/views/binder.js',
  './src/ui/views/drops.js',
  './src/ui/views/raffle.js',
  './src/ui/views/wall.js',
  './styles.css',
  './vendor/three.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  if (request.mode === 'navigate') {
    e.respondWith(fetch(request).catch(() => caches.open(CACHE).then((c) => c.match('./index.html'))));
    return;
  }
  e.respondWith(caches.open(CACHE).then((c) => c.match(request).then((hit) => hit || fetch(request).then((res) => {
    if (res.ok) c.put(request, res.clone());
    return res;
  }))));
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
