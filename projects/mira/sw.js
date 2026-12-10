// versioning:start
const __VERSIONED_APP_ID = "mira";
const __VERSIONED_APP_VERSION = "0.5.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["pf-mira-shell-"];
// versioning:end

/* MIRA — service worker.
   The shell is versioned. MediaPipe WASM and the face model are cached at
   runtime on first use, so the app becomes offline-capable after the first
   successful face-tracking session. */

var CACHE = __VERSIONED_CACHE_NAME;

var CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  '../_vision/models/selfie_segmenter.tflite',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './css/app.css',
  './js/main.js',
  './js/metrics.js',
  './js/lenses.js',
  './js/effects.js',
  './js/props.js',
  './js/reactions.js',
  './js/looks.js',
  './js/shaders.js',
  './js/look-engine.js',
  './js/scan.js',
  './js/game.js',
  './js/stack.js',
  '../_vision/hands/hands.js',
  '../_vision/hands/nail-design.js',
  '../_vision/hands/nail-geometry.js',
  '../_vision/hands/nail-renderer.js',
  '../_vision/hands/puppet-config.js',
  '../_vision/hands/puppet-rig.js',
  '../_vision/hands/puppet-render.js',
  '../_vision/neural/neural.js',
  '../_vision/neural/pipeline.js',
  '../_vision/neural/styles.js',
  '../_vision/mediapipe/vision_bundle.js',
  '../_vision/mediapipe/wasm/vision_wasm_internal.js',
  '../_vision/mediapipe/wasm/vision_wasm_nosimd_internal.js'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) {
        return Promise.allSettled(CORE.map(function (url) { return cache.add(url); }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (key) {
          if (key === CACHE) return false;
          if (key.indexOf('mira--') === 0) return caches.delete(key);
          if (key.indexOf('pf-mira-shell-') === 0) return caches.delete(key);
          return false;
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url;
  try { url = new URL(request.url); } catch (error) { return; }
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(function (response) {
          if (response && response.ok) {
            var copy = response.clone();
            caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
          }
          return response;
        })
        .catch(function () {
          return caches.match(request).then(function (hit) {
            return hit || caches.match('./index.html');
          });
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(function (hit) {
      if (hit) return hit;
      return fetch(request).then(function (response) {
        if (response && response.status === 200) {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) {
            cache.put(request, copy).catch(function () {
              /* The model or WASM may be too large for a single cache entry. */
            });
          });
        }
        return response;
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
