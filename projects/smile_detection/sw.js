// versioning:start
const __VERSIONED_APP_ID = "smile-detection";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["pf-smile-detection-shell-v2"];
const __VERSIONED_LEGACY_PREFIXES = ["pf-smile-detection-shell-"];
// versioning:end

/* Smile Detection — service worker */
var CACHE = __VERSIONED_CACHE_NAME;
var ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './css/app.css',
  './js/main.js',
  './js/face.js',
  './js/emotion.js',
  './js/emotion-worker.js',
  './js/fusion.js',
  './js/teeth.js',
  './js/ui.js',
  './js/storage.js',
  './js/i18n.js',
  '../vision-lab/js/vendor/mediapipe/vision_bundle.js',
  '../vision-lab/js/vendor/mediapipe/wasm/vision_wasm_internal.js',
  '../vision-lab/js/vendor/mediapipe/wasm/vision_wasm_internal.wasm',
  '../vision-lab/js/vendor/mediapipe/wasm/vision_wasm_nosimd_internal.js',
  '../vision-lab/js/vendor/mediapipe/wasm/vision_wasm_nosimd_internal.wasm',
  '../vision-lab/model/face_landmarker.task',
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
      return key.indexOf('pf-smile-detection-') === 0 && key !== CACHE;
    }).map(function (key) { return caches.delete(key); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;

  // Network-first per le pagine: le correzioni devono raggiungere anche chi torna.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then(function (response) {
          if (response.ok) {
            var copy = response.clone();
            caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
          }
          return response;
        })
        .catch(function () {
          return caches.match(event.request).then(function (hit) {
            return hit || caches.match('./index.html');
          });
        })
    );
    return;
  }

  event.respondWith(caches.match(event.request).then(function (hit) { return hit || fetch(event.request); }));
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
