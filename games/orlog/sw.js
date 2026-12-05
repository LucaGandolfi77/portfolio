// versioning:start
const __VERSIONED_APP_ID = "orlog";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["pf-orlog-shell-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["pf-orlog-shell-"];
// versioning:end

/* Orlog — service worker (GitHub Pages offline) */
var CACHE = __VERSIONED_CACHE_NAME;
var ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './css/app.css',
  './js/main.js',
  './js/config.js',
  './js/engine.js',
  './js/modes.js',
  './js/progression.js',
  './js/share.js',
  './js/audio.js',
  './js/ui.js',
  './js/scene.js',
  './js/strings.js',
  './js/i18n.js',
  './js/dialogue.js',
  '../_kit/i18n.js',
  './vendor/three.js',
  './models/longhouse.glb',
  './models/bosses/manifest.json',
  './models/bosses/b1.glb',
  './models/bosses/b2.glb',
  './models/bosses/b3.glb',
  './models/bosses/b4.glb',
  './models/bosses/b5.glb',
  './models/bosses/b6.glb',
  './models/bosses/b7.glb',
  './models/bosses/b8.glb',
  './models/bosses/b9.glb',
  './models/bosses/b10.glb',
  './models/portraits/b1.png',
  './models/portraits/b2.png',
  './models/portraits/b3.png',
  './models/portraits/b4.png',
  './models/portraits/b5.png',
  './models/portraits/b6.png',
  './models/portraits/b7.png',
  './models/portraits/b8.png',
  './models/portraits/b9.png',
  './models/portraits/b10.png',
  '../../top_buttons.js'
];
self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(CACHE)
    .then(function (cache) { return Promise.allSettled(ASSETS.map(function (url) { return cache.add(url); })); })
    .then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (key) {
      return key.indexOf('pf-orlog-') === 0 && key !== CACHE;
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
