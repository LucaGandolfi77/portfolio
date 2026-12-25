// versioning:start
const __VERSIONED_APP_ID = "domus-studio";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["pf-domus-studio-"];
// versioning:end

/* Domus Studio — Offline-first Service Worker.
   Precaches all app assets, Project Kit and local Three.js bundle. */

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
  './src/main.js',
  './src/core/schema.js',
  './src/core/geometry.js',
  './src/core/rooms.js',
  './src/core/catalog.js',
  './src/core/ergonomics.js',
  './src/core/auto-furnish.js',
  './src/core/bom.js',
  './src/state/store.js',
  './src/storage/db.js',
  './src/storage/templates.js',
  './src/editor2d/viewport2d.js',
  './src/viewer3d/materials.js',
  './src/viewer3d/arch-builder.js',
  './src/viewer3d/furniture-builder.js',
  './src/viewer3d/pet-manager.js',
  './src/viewer3d/weather.js',
  './src/viewer3d/engine3d.js',
  './src/audio/ambience.js',
  './src/export/svg-plan.js',
  './src/export/house-card.js',
  './src/ui/i18n.js',
  './src/ui/inspector.js',
  './src/ui/modals.js',
  './models/pets/dog_golden.glb',
  './models/pets/dog_corgi.glb',
  './models/pets/cat_cozy.glb',
  './models/pets/cat_fluffy.glb',
  './models/pets/bird_parrot.glb',
  './models/pets/bird_cage_canary.glb',
  './models/pets/aquarium_tropical.glb',
  './models/pets/fishbowl_goldfish.glb',
  './models/pets/turtle_roaming.glb',
  './models/pets/turtle_terrarium.glb',
  './models/pets/hamster_habitat.glb',
  './models/pets/hamster_roaming.glb',
  './models/pets/bunny_cozy.glb',
  './models/pets/guinea_pig.glb',
  './models/extras/koi_pond.glb',
  './models/extras/greenhouse.glb',
  './models/extras/resident_avatar.glb',
  './models/extras/christmas_tree.glb',
  '../_shared/tokens.css',
  '../_shared/base.css',
  '../_shared/shell.css',
  '../_shared/shell.js',
  '../../games/_vendor/three.module.js',
  '../../games/_vendor/three-addons/GLTFLoader.js',
  '../../games/_vendor/three-addons/BufferGeometryUtils.js'
];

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

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(function (response) {
          if (response && response.ok) {
            var copy = response.clone();
            caches.open(CACHE).then(function (cache) {
              cache.put(request, copy);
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
    fetch(request)
      .then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) {
            cache.put(request, copy);
          });
        }
        return response;
      })
      .catch(function () {
        return caches.match(request);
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
