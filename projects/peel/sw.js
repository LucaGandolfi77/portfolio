// versioning:start
const __VERSIONED_APP_ID = "peel";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end

/* Peel — service worker.
   Shell precached at install; the ONNX runtime and the MODNet model are cached
   the first time they are fetched (they are large), so later runs work offline. */

var CACHE = __VERSIONED_CACHE_NAME;
var CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './css/app.css',
  './js/app.js',
  './js/engine.js',
  './js/engine-worker.js',
  './js/i18n.js',
  './js/image.js',
  './js/matte.js',
  './js/sam.js',
  './js/refine.js',
  '../_shared/tokens.css',
  '../_shared/base.css',
  '../_shared/shell.css',
  '../_shared/shell.js'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) {
        return Promise.all(CORE.map(function (url) {
          return cache.add(url).catch(function () { /* non-blocking: one miss must not break install */ });
        }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    var keys = await caches.keys();
    await Promise.all(keys.map(function (key) {
      var mine = key === CACHE || key.indexOf('peel--') === 0 || __VERSIONED_LEGACY_NAMES.indexOf(key) >= 0 || __VERSIONED_LEGACY_PREFIXES.some(function (prefix) { return key.indexOf(prefix) === 0; });
      if (mine && key !== CACHE) return caches.delete(key);
      return false;
    }));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url;
  try { url = new URL(request.url); } catch (error) { return; }
  if (url.origin !== self.location.origin) return;

  // Let the browser handle byte ranges itself.
  if (request.headers.has('range')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(function (response) {
          if (response && response.ok) {
            var copy = response.clone();
            caches.open(CACHE).then(function (cache) { cache.put(request, copy).catch(function () {}); });
          }
          return response;
        })
        .catch(async function () {
          return (await caches.match(request)) || (await caches.match('./index.html')) || Response.error();
        })
    );
    return;
  }

  event.respondWith((async function () {
    // Look through every local cache: the engine/model live in "peel-engine-v1".
    var hit = await caches.match(request);
    if (hit) return hit;
    try {
      var response = await fetch(request);
      // ONNX models are stored once by engine.js in "peel-engine-v1"; do not
      // duplicate them in the app shell cache.
      var modelUrl = /\/models\/[^/]+\.onnx$/.test(url.pathname);
      if (!modelUrl && response && response.ok && response.status === 200) {
        var copy = response.clone();
        caches.open(CACHE).then(function (cache) {
          cache.put(request, copy).catch(function () { /* quota / private mode */ });
        }).catch(function () {});
      }
      return response;
    } catch (error) {
      var fallback = await caches.match(request);
      if (fallback) return fallback;
      throw error;
    }
  })());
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
