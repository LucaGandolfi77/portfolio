// versioning:start
const __VERSIONED_APP_ID = "maison-zero";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["maison-zero-"];
// versioning:end

/* Offline first: the whole game is precached at install. The list between the markers is
 * written by scripts/precache.mjs (a unit test fails if a file is missing from it). */
const CACHE = __VERSIONED_CACHE_NAME;
// precache:start
const ASSETS = [
  './',
  './assets/manifest.json',
  './assets/models/garments/boot_platform.glb',
  './assets/models/garments/coat_opera.glb',
  './assets/models/garments/collar_brass.glb',
  './assets/models/garments/hat_wide.glb',
  './assets/models/mannequins/mannequin_classic.glb',
  './assets/textures/basket_n.png',
  './assets/textures/boucle_n.png',
  './assets/textures/twill_n.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable.png',
  './index.html',
  './manifest.webmanifest',
  './src/audio/score.js',
  './src/logic/calendar.js',
  './src/logic/coherence.js',
  './src/logic/crisis.js',
  './src/logic/critic.js',
  './src/logic/data.js',
  './src/logic/eggs.js',
  './src/logic/frontrow.js',
  './src/logic/houses.js',
  './src/logic/rng.js',
  './src/logic/save.js',
  './src/logic/scoring.js',
  './src/logic/season.js',
  './src/logic/staging.js',
  './src/main.js',
  './src/render/assets.js',
  './src/render/atmos.js',
  './src/render/body.js',
  './src/render/garments.js',
  './src/render/mannequin.js',
  './src/render/materials.js',
  './src/render/quality.js',
  './src/render/runway.js',
  './src/render/stage.js',
  './src/render/venues.js',
  './src/render/vips.js',
  './src/ui/atelier.js',
  './src/ui/dom.js',
  './src/ui/lookbook.js',
  './src/ui/screens.js',
  './src/ui/show.js',
  './styles.css',
  './vendor/three.js'
];
// precache:end

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  if (request.mode === 'navigate') {
    e.respondWith(fetch(request).catch(() => caches.open(CACHE).then(c => c.match('./index.html'))));
    return;
  }
  e.respondWith(caches.open(CACHE).then(c => c.match(request, { ignoreSearch: true }).then(hit => hit || fetch(request).then(res => {
    if (res.ok) c.put(request, res.clone());
    return res;
  }))));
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
