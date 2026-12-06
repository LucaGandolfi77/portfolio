// versioning:start
const __VERSIONED_APP_ID = "italy-3d-flight-sim";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["italy-3d-flight-sim-"];
// versioning:end

// Cache cleanup: delete only older versions of THIS app's cache (same name
// stem, e.g. 'app-v1' -> 'app-v2'). Other PWAs share the origin
// (lucagandolfi77.github.io) and their caches must not be touched.
const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './', './index.html', './styles.css', './manifest.webmanifest',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable.png',
  './data/italy-height.dem', './data/italy-meta.json', './data/italy-vector.json',
  './data/imagery-manifest.json', './data/imagery-list.json', './data/buildings.json', './data/landmarks.json',
  './js/config.js', './js/projection.js', './js/height-codec.js', './js/geo.js', './js/flight.js', './js/flight-model.js', './js/airfields.js', './js/coast.js', './js/terrain-grid.js', './js/terrain-material.js', './js/autopilot.js', './js/instruments.js', './js/cockpit-audio.js', './js/terrain.js', './js/planes.js',
  './js/render.js', './js/traffic.js', './js/game.js', './js/main.js',
  './js/imagery.js', './js/buildings.js', './js/landmarks.js', './js/models.js',
  ...['cessna', 'stol', 'jet', 'airliner', 'heli', 'cub', 'concorde', 'f35', 'interceptor', 'starfighter', 'cruiser'].map(id => `./models/${id}.glb`),
  '../_vendor/three.module.js', '../../top_buttons.js',
  '../_kit/core.js', '../_kit/storage.js', '../_kit/i18n.js', '../_kit/audio.js', '../_kit/pwa.js'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    await c.addAll(ASSETS);
    try {
      const res = await fetch('./data/imagery-list.json');
      const list = await res.json();
      await Promise.all(list.map(url => c.add(url).catch(() => {})));
    } catch (err) { /* imagery list is optional */ }
    await self.skipWaiting();
  }));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k.replace(/-[^-]*$/, '') === CACHE.replace(/-[^-]*$/, '')).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(r => {
      const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
    if (r && r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); }
    return r;
  })));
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
