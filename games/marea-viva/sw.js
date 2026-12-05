// versioning:start
const __VERSIONED_APP_ID = "marea-viva";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end

const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './css/style.css',
  './js/app.mjs', './js/engine.mjs', './js/i18n.mjs', './js/rules.mjs', './js/rtp.mjs',
  './assets/backdrop.webp', './assets/shell.webp', './assets/star.webp', './assets/crab.webp',
  './assets/horse.webp', './assets/jelly.webp', './assets/puffer.webp', './assets/pearl.webp',
  './icons/icon-192.png', './icons/icon-512.png',
  // linked by the version banner that the site build adds
  '../../assets/css/version-badges.css'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(event.request, { ignoreSearch: true }).then((hit) => hit || fetch(event.request)
        .catch(() => (event.request.mode === 'navigate' ? cache.match('./index.html') : Response.error())))
    )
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
