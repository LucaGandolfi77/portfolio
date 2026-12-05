// versioning:start
const __VERSIONED_APP_ID = "ultimo-miglio";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end

const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = ['./', './index.html', './styles.css', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable.png',
  './img/cover.webp', './img/nina.webp', './img/samira.webp', './img/oreste.webp', './img/dario.webp', './img/ermanno.webp', './img/vera.webp', './img/adele.webp',
  './models/ground.glb', './models/buildings.glb', './models/props.glb', './models/vehicles.glb', './models/people.glb',
  './src/main.js', './src/i18n.js', './src/audio.js', './src/data/story.js',
  './src/sim/city.js', './src/sim/world.js', './src/render/view.js', './src/render/assets.js',
  './src/ui/input.js', './src/ui/map.js', './vendor/three.js',
  '../_kit/i18n.js', '../_kit/storage.js', '../_kit/pwa.js', '../_kit/audio.js'];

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
  e.respondWith(caches.open(CACHE).then((c) => c.match(request).then((hit) => hit || fetch(request))));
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
