// versioning:start
const __VERSIONED_APP_ID = "casa-meridiana";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end

/* Casa Meridiana — service worker.
   Precache the whole cabinet: GLBs, Blender cards, fonts, local Three.js and
   shared shell, so every watch and complication works offline. */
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
  './css/app.css',
  './js/time-core.js',
  './js/i18n.js',
  './js/state.js',
  './js/audio.js',
  './js/chords.js',
  './js/watches-data.js',
  './js/viewer3d.js',
  './js/app.js',
  './fonts/cormorant-garamond-latin.woff2',
  './fonts/inter-latin.woff2',
  './vendor/three.module.js',
  './vendor/three-addons/GLTFLoader.js',
  './vendor/three-addons/BufferGeometryUtils.js',
  './models3d/abisso-300.glb',
  './models3d/pista-62.glb',
  './models3d/meridiano-24.glb',
  './models3d/selene.glb',
  './models3d/annuario.glb',
  './models3d/regolatore-60.glb',
  './models3d/rotta-9.glb',
  './models3d/quarzo-84.glb',
  './models3d/esploratore-43.glb',
  './models3d/solare.glb',
  './models3d/notturno-00.glb',
  './renders/cards/abisso-300.png',
  './renders/cards/pista-62.png',
  './renders/cards/meridiano-24.png',
  './renders/cards/selene.png',
  './renders/cards/annuario.png',
  './renders/cards/regolatore-60.png',
  './renders/cards/rotta-9.png',
  './renders/cards/quarzo-84.png',
  './renders/cards/esploratore-43.png',
  './renders/cards/solare.png',
  './renders/cards/notturno-00.png',
  '../_shared/tokens.css',
  '../_shared/base.css',
  '../_shared/shell.css',
  '../_shared/shell.js'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return Promise.allSettled(ASSETS.map(function (url) { return cache.add(url); })); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then(function (hit) {
      if (hit) return hit;
      return fetch(event.request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) { cache.put(event.request, copy).catch(function () {}); }).catch(function () {});
        }
        return response;
      }).catch(async function () {
        if (event.request.mode === 'navigate') {
          return (await caches.match('./index.html')) || Response.error();
        }
        return Response.error();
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
