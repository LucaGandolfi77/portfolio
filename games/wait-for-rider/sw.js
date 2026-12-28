// versioning:start
const __VERSIONED_APP_ID = "wait-for-rider";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["wait-for-rider-"];
// versioning:end

// Only caches of this game are ever removed: every PWA of the portfolio shares one origin.
const CACHE = __VERSIONED_CACHE_NAME;
// The whole game: it opens and plays offline after the first visit.
const ASSETS = [
  './assets/home.bin',
  './assets/home.webp',
  './assets/people.bin',
  './assets/stairs.bin',
  './assets/stairs.webp',
  './assets/street.bin',
  './assets/street.webp',
  './css/attesa.css',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './index.html',
  './js/attesa.js',
  './js/audio.js',
  './js/i18n.js',
  './js/store.js',
  './js/data/story.js',
  './js/sim/night.js',
  './js/sim/rng.js',
  './js/ui/map.js',
  './js/view/models.js',
  './js/view/puppets.js',
  './js/view/shade.js',
  './js/view/stage.js',
  './manifest.webmanifest',
  './vendor/three.js',
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).then(r => {
      if (r.ok && !r.redirected && /\/(index\.html)?$/.test(new URL(event.request.url).pathname)) { const copy = r.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); }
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
