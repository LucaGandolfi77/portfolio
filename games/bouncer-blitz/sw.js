// versioning:start
const __VERSIONED_APP_ID = "bouncer-blitz";
const __VERSIONED_APP_VERSION = "1.0.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["bouncer-blitz-"];
// versioning:end

// Bouncer Blitz offline service worker. __BUILD_ID__ is stamped at deploy by scripts/build-site.mjs;
// only caches with this app's prefix are pruned so sibling portfolio PWAs remain intact.
const PREFIX = 'bouncer-blitz-';
const CACHE = __VERSIONED_CACHE_NAME;

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './js/main.js',
  './js/config.js',
  './js/assets.js',
  './js/audio.js',
  './js/world.js',
  './js/pools.js',
  './js/entities.js',
  './js/input.js',
  './js/renderer.js',
  './js/game.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/icon.svg',
  './assets/player.png',
  './assets/bouncer_classic.png',
  './assets/bouncer_enforcer.png',
  './assets/bouncer_master.png',
  './assets/bouncer_vip.png',
  './assets/bouncer_tracksuit.png',
  './assets/bouncer_boss.png',
  './assets/pickups.png',
  './assets/prop_bollard.png',
  './assets/prop_crate.png',
  './assets/prop_velvet_h.png',
  './assets/prop_velvet_v.png',
  './assets/prop_van_h.png',
  './assets/prop_van_v.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => {
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return new Response('Offline', { status: 503, statusText: 'Offline' });
        });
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
