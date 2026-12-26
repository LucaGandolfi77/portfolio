// versioning:start
const __VERSIONED_APP_ID = "watermelon-fall";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["watermelon-fall-pwa-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["watermelon-fall-pwa-"];
// versioning:end

/* Service Worker — Watermelon Fall */
const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './glass.css', './game.js', './physics.js',
  '../../assets/icon-180.png', '../../assets/icon-192.png',
  '../../assets/icon-512.png', '../../assets/icon-512-maskable.png',
  ...Array.from({ length: 7 }, (_, i) => '../../assets/images/games/bubble' + (i + 1) + '.jpeg'),
  '../../assets/favicon.svg'
];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(ASSETS.map(u => c.add(u)))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('watermelon-fall-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(caches.open(CACHE).then(async cache => (await cache.match(e.request)) || fetch(e.request))); });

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
