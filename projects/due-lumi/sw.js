// versioning:start
const __VERSIONED_APP_ID = "due-lumi";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["due-lumi-v1", "due-lumi-legacy-v1"];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end

/* I Due Lumi — Service Worker.
   Precache della shell, del diorama Blender e dei 36 frame del turntable.
   Network-first per le navigazioni, cache-first per gli asset versionati. */

var CACHE = __VERSIONED_CACHE_NAME;

var TURNTABLE = Array.from(
  { length: 36 },
  function (_, i) { return './assets/blender/turntable/due-lumi-' + String(i).padStart(2, '0') + '.webp'; }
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
  './style.css',
  './fonts/inter-latin.woff2',
  './fonts/cormorant-garamond-latin.woff2',
  './js/i18n.js',
  './js/palette.js',
  './js/sprites.js',
  './js/audio.js',
  './js/input.js',
  './js/engine.js',
  './js/textlayer.js',
  './js/world.js',
  './js/textui.js',
  './js/items.js',
  './js/dialogue.js',
  './js/ui.js',
  './js/overworld.js',
  './js/battle.js',
  './js/story.js',
  './js/save.js',
  './js/stage.js',
  './js/viewer3d.js',
  './js/main.js',
  './vendor/three.module.js',
  './vendor/three-addons/GLTFLoader.js',
  './vendor/three-addons/BufferGeometryUtils.js',
  './models3d/due-lumi.glb',
  './assets/blender/hero.webp',
  './assets/blender/og.webp',
  './assets/blender/state-title.webp',
  './assets/blender/state-explore.webp',
  './assets/blender/state-battle.webp',
  './assets/blender/state-finale.webp',
  './assets/blender/detail-milo.webp',
  './assets/blender/detail-tito.webp',
  './assets/blender/detail-lantern.webp',
  './assets/blender/portrait-milo.webp',
  './assets/blender/portrait-tito.webp',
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
                key.indexOf('due-lumi--') === 0 ||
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
