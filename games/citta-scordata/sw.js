// versioning:start
const __VERSIONED_APP_ID = "citta-scordata";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end

/* The page downloads in stages and registers this only when it has everything:
   here each file is only checked again (304), then the game works without a network. */
const CACHE_NAME = __VERSIONED_CACHE_NAME;
const FILES = [
  // files:start
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable.png',
  './models/barberia.csp',
  './models/bordone.csp',
  './models/city.csp',
  './models/crowd.csp',
  './models/hero.csp',
  './models/imperiale.csp',
  './models/lampionaia.csp',
  './models/lavandaia.csp',
  './models/melma.csp',
  './models/organo.csp',
  './models/people.csp',
  './models/serra.csp',
  './models/spazzacamino.csp',
  './models/staffetta.csp',
  './models/strillona.csp',
  './src/app/store.js',
  './src/audio/audio.js',
  './src/audio/score.js',
  './src/core/math.js',
  './src/data/city.js',
  './src/data/districts/butte.js',
  './src/data/districts/canal.js',
  './src/data/districts/mercati.js',
  './src/data/districts/opera.js',
  './src/data/districts/under.js',
  './src/data/doors.js',
  './src/data/items.js',
  './src/data/machines.js',
  './src/data/quests.js',
  './src/data/rules.js',
  './src/data/sockets.js',
  './src/data/story.js',
  './src/data/text.js',
  './src/data/tools.js',
  './src/main.js',
  './src/render/actors.js',
  './src/render/cityview.js',
  './src/render/crowdview.js',
  './src/render/engine.js',
  './src/render/fx.js',
  './src/render/pack.js',
  './src/render/rig.js',
  './src/render/shading.js',
  './src/render/skinned.js',
  './src/render/static.js',
  './src/render/view.js',
  './src/sim/after.js',
  './src/sim/boss.js',
  './src/sim/crowd.js',
  './src/sim/machine.js',
  './src/sim/player.js',
  './src/sim/quests.js',
  './src/sim/sim.js',
  './src/sim/tuning.js',
  './src/sim/world.js',
  './src/ui/hud.js',
  './src/ui/icons.js',
  './src/ui/input.js',
  './src/ui/overlay.js',
  './src/ui/screens.js',
  './vendor/three.js',
  // files:end
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: 'no-cache' })))));
});

self.addEventListener('fetch', (event) => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME), hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    try { return await fetch(request); } catch (error) { const page = request.mode === 'navigate' && await cache.match('./index.html'); if (page) return page; throw error; }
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
