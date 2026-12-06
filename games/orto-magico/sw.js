// versioning:start
const __VERSIONED_APP_ID = "orto-magico";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["pf-orto-magico-shell-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["pf-orto-magico-shell-"];
// versioning:end

/* Orto Magico — service worker (GitHub Pages / PWA completa) */
var CACHE = __VERSIONED_CACHE_NAME;
var ASSETS = [
  './',
  './index.html',
  './style.css',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './js/main.js',
  './js/config.js',
  './js/garden.js',
  './js/modes.js',
  './js/progress.js',
  './js/story.js',
  './js/share.js',
  './js/audio.js',
  './js/ui.js',
  './assets/generated/scenes/spring.webp',
  './assets/generated/scenes/summer.webp',
  './assets/generated/scenes/autumn.webp',
  './assets/generated/scenes/winter.webp',
  './assets/generated/spirits/fata.webp',
  './assets/generated/spirits/gnomo.webp',
  './assets/generated/spirits/gufo.webp',
  './assets/generated/spirits/serra.webp',
  './assets/generated/spirits/bruma.webp',
  './assets/generated/spirits/cuore.webp',
  './assets/generated/plants/lettuce.webp',
  './assets/generated/plants/lettuce2.webp',
  './assets/generated/plants/carrot.webp',
  './assets/generated/plants/strawberry.webp',
  './assets/generated/plants/tomato.webp',
  './assets/generated/plants/sunflower.webp',
  './assets/generated/plants/rose.webp',
  './assets/generated/plants/rainbowrose.webp',
  './assets/generated/plants/mushroom.webp',
  './assets/generated/plants/cactus.webp',
  './assets/generated/plants/orchid.webp',
  './assets/generated/plants/pepper.webp',
  './assets/generated/plants/pumpkin.webp',
  './assets/generated/plants/wheat.webp',
  './assets/generated/plants/holly.webp',
  './assets/generated/plants/moonflower.webp',
  './assets/generated/plants/starfruit.webp'
];
self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(CACHE)
    .then(function (cache) { return Promise.allSettled(ASSETS.map(function (url) { return cache.add(url); })); })
    .then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (key) {
      return key.indexOf('pf-orto-magico-') === 0 && key !== CACHE;
    }).map(function (key) { return caches.delete(key); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  event.respondWith(caches.match(event.request).then(function (hit) {
    if (hit) return hit;
    return fetch(event.request).then(function (response) {
      if (response && response.ok) {
        var copy = response.clone();
        caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
      }
      return response;
    });
  }));
});
self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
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
