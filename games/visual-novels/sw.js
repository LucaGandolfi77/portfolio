// versioning:start
const __VERSIONED_APP_ID = "visual-novels";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["visual-novels-pwa-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["visual-novels-pwa-"];
// versioning:end

/* Visual Novels — Teatro 3D service worker.
   Precache the whole theatre: scripts, fonts, covers, Blender dioramas, cast
   and shared Three.js, so every story plays with no network at all. */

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
  './js/main.js',
  './js/engine.js',
  './js/story-kit.js',
  './js/stage.js',
  './js/stage-config.js',
  './js/audio.js',
  './js/i18n.js',
  './js/stories/index.js',
  './js/stories/fidenza.js',
  './js/stories/aitale.js',
  './js/stories/proust.js',
  './js/stories/karamazov.js',
  './js/stories/luca.js',
  './fonts/cormorant-garamond-latin.woff2',
  './fonts/inter-latin.woff2',
  './covers/fidenza.png',
  './covers/aitale.png',
  './covers/proust.png',
  './covers/karamazov.png',
  './covers/luca.png',
  './models/sets/aitale-core.glb',
  './models/sets/aitale-lab.glb',
  './models/sets/aitale-roof.glb',
  './models/sets/fidenza-car.glb',
  './models/sets/fidenza-home.glb',
  './models/sets/fidenza-hospital.glb',
  './models/sets/fidenza-island.glb',
  './models/sets/fidenza-round.glb',
  './models/sets/fidenza-wheat.glb',
  './models/sets/karamazov-court.glb',
  './models/sets/karamazov-house.glb',
  './models/sets/karamazov-monastery.glb',
  './models/sets/karamazov-snow.glb',
  './models/sets/luca-chaos.glb',
  './models/sets/luca-childhood.glb',
  './models/sets/luca-mirror.glb',
  './models/sets/luca-youth.glb',
  './models/sets/proust-bedroom.glb',
  './models/sets/proust-bois.glb',
  './models/sets/proust-combray.glb',
  './models/sets/proust-salon.glb',
  './models/cast/alyosha.glb',
  './models/cast/dmitri.glb',
  './models/cast/enzo.glb',
  './models/cast/fdor.glb',
  './models/cast/francoise.glb',
  './models/cast/giulia.glb',
  './models/cast/grushenka.glb',
  './models/cast/infermiera.glb',
  './models/cast/ivan.glb',
  './models/cast/leonie.glb',
  './models/cast/luca.glb',
  './models/cast/madre.glb',
  './models/cast/maman.glb',
  './models/cast/marcel.glb',
  './models/cast/matteo.glb',
  './models/cast/odette.glb',
  './models/cast/padre.glb',
  './models/cast/riflesso.glb',
  './models/cast/smerdyakov.glb',
  './models/cast/swann.glb',
  './models/cast/unit.glb',
  './models/cast/vance.glb',
  './models/cast/zosima.glb',
  '../_vendor/three.module.js',
  '../_vendor/three-addons/GLTFLoader.js',
  '../_vendor/three-addons/SkeletonUtils.js',
  '../_vendor/three-addons/BufferGeometryUtils.js',
  '../../projects/_shared/tokens.css',
  '../../projects/_shared/base.css',
  '../../projects/_shared/shell.css',
  '../../projects/_shared/shell.js'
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
