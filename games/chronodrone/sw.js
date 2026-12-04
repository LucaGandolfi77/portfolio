// versioning:start
const __VERSIONED_APP_ID = "chronodrone";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["chronodrone-"];
// versioning:end

// World kits (models/world_*.glb) are not listed: the fetch handler keeps each one after its first visit.
const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = ['./', './index.html', './styles.css', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable.png',
  './src/main.js', './src/i18n/en.js', './src/i18n/it.js', './src/ui/modes.js', './src/worlds/hangar.js',
  './src/render/world.js', './src/render/fallback.js', './src/render/quality.js',
  './src/render/fpvfx.js', './src/render/models.js', './src/worlds/drones.js',
  './models/drones.glb', './models/props.glb', './models/hangar.glb', './src/ui/flight.js', './src/ui/missions.js', './src/worlds/map.js',
  './src/missions/schema.js', './src/missions/engine.js', './src/missions/progress.js', './src/missions/autopilot.js',
  './src/missions/data/school.js', './src/missions/data/hangar.js', './src/input/controls.js', './src/input/sticks.js',
  './src/sim/math.js', './src/sim/rates.js', './src/sim/quad.js', './src/sim/collide.js',
  './src/worlds/index.js', './src/worlds/kit.js', './src/worlds/giza.js', './src/worlds/colosseum.js',
  './src/worlds/fjord.js', './src/worlds/kyoto.js', './src/sim/env.js', './src/audio/music.js', './src/missions/data/eras.js', './src/missions/data/eras2.js', './src/missions/data/finale.js', './src/missions/atlas.js', './src/input/calibrate.js', './src/builder/codes.js', './src/builder/tracks.js', './src/ui/builder.js', './src/worlds/eras2.js', './src/missions/data/arcade.js', './src/missions/modes.js', './src/missions/tricks.js',
  './vendor/three.js', '../_kit/i18n.js', '../_kit/pwa.js', '../_kit/storage.js'];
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
  e.respondWith(caches.open(CACHE).then(c => c.match(request).then(hit => hit || fetch(request).then(res => {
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
