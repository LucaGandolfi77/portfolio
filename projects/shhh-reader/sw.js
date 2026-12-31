// versioning:start
const __VERSIONED_APP_ID = "shhh-reader";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["shhh-v3", "shhh-preview-v2"];
const __VERSIONED_LEGACY_PREFIXES = ["shhh-"];
// versioning:end

/* SHHH — service worker.
   Precache the whole local reader (vendors included) so books, the reader and
   the silence console keep working with no network at all. Remote pages opened
   in the Web tab are never cached and stay network-only. */

var CACHE = __VERSIONED_CACHE_NAME;
var ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/og-image.png',
  './css/app.css',
  './js/app.js',
  './js/i18n.js',
  './js/library.js',
  './js/audio-monitor.js',
  './js/reader.js',
  './js/silence-logic.js',
  './js/storage-logic.js',
  './js/text-format.js',
  './vendor/pdfjs/pdf.min.js',
  './vendor/pdfjs/pdf.worker.min.js',
  './vendor/epub/epub.min.js',
  './vendor/epub/jszip.min.js',
  '../_shared/tokens.css',
  '../_shared/base.css',
  '../_shared/shell.css',
  '../_shared/shell.js'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) {
        return Promise.all(ASSETS.map(function (url) {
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
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;

  event.respondWith((async function () {
    var cache = await caches.open(CACHE);
    var hit = await cache.match(request, { ignoreSearch: request.mode === 'navigate' });
    if (hit) return hit;
    try {
      var response = await fetch(request);
      if (response && response.ok) {
        var copy = response.clone();
        event.waitUntil(cache.put(request, copy).catch(function () {}));
      }
      return response;
    } catch (error) {
      if (request.mode === 'navigate') {
        return (await caches.match('./index.html')) || (await caches.match('./')) || Response.error();
      }
      return (await cache.match(request)) || Response.error();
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
