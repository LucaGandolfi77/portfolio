// versioning:start
const __VERSIONED_APP_ID = "python";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end

/* Python Lab — service worker.
   The app shell is precached. The Pyodide runtime and its wheels are cached
   the first time they load successfully, so later boots work offline. */

var CACHE = __VERSIONED_CACHE_NAME;
var RUNTIME_CACHE = __VERSIONED_CACHE_NAME + '--runtime';
var RUNTIME_HOST = 'cdn.jsdelivr.net';
var RUNTIME_PATH = '/pyodide/';
var CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './js/core.js',
  './js/memory.js',
  './js/app.js',
  './js/worker.js',
  './icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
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
          return cache.add(url).catch(function () { /* one miss must not break install */ });
        }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url;
  try { url = new URL(request.url); } catch (error) { return; }

  // Let the browser handle byte ranges itself (Pyodide packages may ask for them).
  if (request.headers.has('range')) return;

  if (url.origin !== self.location.origin) {
    var isRuntime = url.hostname === RUNTIME_HOST && url.pathname.indexOf(RUNTIME_PATH) === 0;
    if (!isRuntime) return;
    event.respondWith((async function () {
      var cache = await caches.open(RUNTIME_CACHE);
      var hit = await cache.match(request);
      if (hit) return hit;
      var response = await fetch(request);
      if (response && response.ok) {
        var copy = response.clone();
        event.waitUntil(cache.put(request, copy).catch(function () {}));
      }
      return response;
    })());
    return;
  }

  if (url.pathname.endsWith('/sw.js')) return;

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
          return (await caches.match(request)) || (await caches.match('./index.html')) || (await caches.match('./')) || Response.error();
        })
    );
    return;
  }

  event.respondWith((async function () {
    var hit = await caches.match(request);
    if (hit) return hit;
    try {
      var response = await fetch(request);
      if (response && response.ok) {
        var copy = response.clone();
        event.waitUntil(caches.open(CACHE).then(function (cache) { return cache.put(request, copy); }).catch(function () {}));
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
