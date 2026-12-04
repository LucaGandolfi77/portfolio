// versioning:start
const __VERSIONED_APP_ID = "aura-camera";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end

/* Aura Camera — service worker */
const CACHE = __VERSIONED_CACHE_NAME;
const MODELS = [
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',
  'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/latest/efficientdet_lite0.tflite'
];
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './manifest.webmanifest',
  './icon.svg',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './js/main.js',
  './js/mask.js',
  './js/renderer.js',
  './js/segmenter.js',
  './js/people.js',
  './js/i18n.js',
  '../vision-lab/js/vendor/mediapipe/vision_bundle.js',
  '../vision-lab/js/vendor/mediapipe/wasm/vision_wasm_internal.js',
  '../vision-lab/js/vendor/mediapipe/wasm/vision_wasm_internal.wasm',
  '../vision-lab/js/vendor/mediapipe/wasm/vision_wasm_nosimd_internal.js',
  '../vision-lab/js/vendor/mediapipe/wasm/vision_wasm_nosimd_internal.wasm',
  ...MODELS
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE)
    .then((cache) => Promise.allSettled(ASSETS.map((url) => cache.add(url))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  event.respondWith(caches.open(CACHE).then(async (cache) => {
    const keep = (response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    };
    // Network-first per le pagine, cache-first per il resto.
    if (request.mode === 'navigate') {
      return fetch(request).then(keep).catch(async () => (await cache.match(request)) || cache.match('./index.html'));
    }
    const hit = await cache.match(request);
    if (hit) return hit;
    const response = await fetch(request);
    return MODELS.includes(request.url) || request.url.startsWith(self.location.origin) ? keep(response) : response;
  }));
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
