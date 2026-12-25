// versioning:start
const __VERSIONED_APP_ID = "scarlius";
const __VERSIONED_APP_VERSION = "0.3.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["scarlius-v4"];
const __VERSIONED_LEGACY_PREFIXES = ["scarlius-"];
// versioning:end

// Cache cleanup: delete only older versions of THIS app's cache (same name
// stem, e.g. 'app-v1' -> 'app-v2'). Other PWAs share the origin
// (lucagandolfi77.github.io) and their caches must not be touched.
var CACHE = __VERSIONED_CACHE_NAME;
var CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './js/phaser.min.js',
  './js/audio.js',
  './js/data.js',
  './js/assets.js',
  './js/preload.js',
  './js/main.js',
  './js/dialogue.js',
  './js/minigames.js',
  './js/riddles.js',
  './js/rooms.js',
  './assets/manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', function (event) {
  var assets = fetch('./assets/manifest.json').then(function (res) {
    return res.ok ? res.json() : [];
  }).catch(function () { return []; });
  event.waitUntil(caches.open(CACHE).then(function (cache) {
    return Promise.all([
      cache.addAll(CORE),
      assets.then(function (list) { return list.length ? cache.addAll(list) : null; })
    ]);
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE && k.replace(/-[^-]*$/, '') === CACHE.replace(/-[^-]*$/, ''); }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET' || req.url.indexOf('http') !== 0) return;
  event.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        var copy = res.clone();
        if (res && res.ok && req.url.indexOf(self.location.origin) === 0) {
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); }).catch(function () {});
        }
        return res;
      });
    }).catch(function () {
      if (req.mode === 'navigate') return caches.match('./index.html');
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
