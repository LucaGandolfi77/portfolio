// versioning:start
const __VERSIONED_APP_ID = "forza4";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["forza4-v3"];
const __VERSIONED_LEGACY_PREFIXES = ["forza4-v"];
// versioning:end

// Cache cleanup: delete only older versions of THIS app's cache (same name
// stem, e.g. 'app-v1' -> 'app-v2'). Other PWAs share the origin
// (lucagandolfi77.github.io) and their caches must not be touched.
const CACHE = __VERSIONED_CACHE_NAME;
// The whole game: it opens and plays offline after the first visit.
const ASSETS = [
  './assets/board.glb',
  './assets/figures.glb',
  './assets/pieces.glb',
  './assets/room-dawn.webp',
  './assets/room-dusk.webp',
  './assets/room-night.webp',
  './assets/table.glb',
  './css/game.css',
  './icons/ghiro.webp',
  './icons/gracchio.webp',
  './icons/gufo.webp',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512-maskable.png',
  './icons/icon-512.png',
  './icons/marmotta.webp',
  './icons/stambecco.webp',
  './icons/volpe.webp',
  './index.html',
  './js/audio.js',
  './js/core/ai.js',
  './js/core/engine.js',
  './js/core/explain.js',
  './js/core/rules.js',
  './js/core/worker.js',
  './js/i18n.js',
  './js/quota.js',
  './js/puzzles.js',
  './js/store.js',
  './js/view/flat.js',
  './js/view/scene.js',
  './manifest.webmanifest',
  './vendor/three.js',
  '../miraggio-pass/js/bridge.js',
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k.replace(/-[^-]*$/, '') === CACHE.replace(/-[^-]*$/, '')).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).then(r => {
      if (r.ok && !r.redirected && new URL(event.request.url).pathname.endsWith('/index.html')) { const copy = r.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); }
      return r;
    }).catch(() => caches.match('./index.html', { ignoreSearch: true })));
    return;
  }
  event.respondWith(caches.open(CACHE).then(c => c.match(event.request)).then(hit => hit || fetch(event.request)));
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
