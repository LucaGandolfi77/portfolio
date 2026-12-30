// versioning:start
const __VERSIONED_APP_ID = "puzzle-scale";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["pf-puzzle-scale-shell-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["pf-puzzle-scale-shell-"];
// versioning:end

/* Scale Puzzle — Service Worker.
   Precache di shell, diorama Blender e 36 frame del turntable. */

var CACHE = __VERSIONED_CACHE_NAME;

var TURNTABLE = Array.from(
  { length: 36 },
  function (_, i) { return './assets/blender/turntable/prism-' + String(i).padStart(2, '0') + '.webp'; }
);

var CORE = [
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
  './fonts/inter-latin.woff2',
  './fonts/cormorant-garamond-latin.woff2',
  './js/config.js',
  './js/i18n.js',
  './js/rng.js',
  './js/save.js',
  './js/storage.js',
  './js/generator.js',
  './js/engine.js',
  './js/audio.js',
  './js/fx.js',
  './js/render.js',
  './js/ui.js',
  './js/stage.js',
  './js/viewer3d.js',
  './js/main.js',
  './vendor/three.module.js',
  './vendor/three-addons/GLTFLoader.js',
  './vendor/three-addons/BufferGeometryUtils.js',
  './models3d/puzzle-scale.glb',
  './assets/blender/hero.webp',
  './assets/blender/og.webp',
  './assets/blender/state-title.webp',
  './assets/blender/state-preview.webp',
  './assets/blender/state-playing.webp',
  './assets/blender/state-victory.webp',
  './assets/blender/detail-tile.webp',
  './assets/blender/detail-beacon.webp',
  './assets/blender/detail-prisms.webp',
  '../_shared/tokens.css',
  '../_shared/base.css',
  '../_shared/shell.css',
  '../_shared/shell.js'
].concat(TURNTABLE);

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(function (cache) {
        return cache.addAll(CORE);
      })
      .then(function () {
        return self.skipWaiting();
      })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (keys) {
        return Promise.all(
          keys
            .filter(function (key) {
              return key !== CACHE && (
                key.indexOf('puzzle-scale--') === 0 ||
                __VERSIONED_LEGACY_NAMES.indexOf(key) >= 0 ||
                __VERSIONED_LEGACY_PREFIXES.some(function (prefix) { return key.indexOf(prefix) === 0; })
              );
            })
            .map(function (key) {
              return caches.delete(key);
            })
        );
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url;
  try {
    url = new URL(request.url);
  } catch (error) {
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(function (response) {
          if (response && response.status === 200) {
            var copy = response.clone();
            caches.open(CACHE).then(function (cache) {
              cache.put(request, copy).catch(function () {});
            });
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
            cache.put(request, copy).catch(function () {});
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
