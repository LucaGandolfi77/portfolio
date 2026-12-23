// versioning:start
const __VERSIONED_APP_ID = "pocket-wild";
const __VERSIONED_APP_VERSION = "0.9.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["pocketwild-v15"];
const __VERSIONED_LEGACY_PREFIXES = ["pocketwild-"];
// versioning:end

/* Pocket Wild: the whole game is stored on the device at the first visit, then it starts without a network.
 * One version = one cache, filled completely before it takes over, so files of two versions never mix.
 * tests/sim.test.mjs checks that ASSETS lists every file of the game. */
'use strict';
const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icons/atlas.webp',
  './styles/style.css',
  './vendor/three.js',
  './models/aquirazza.glb',
  './models/base.glb',
  './models/bimbo.glb',
  './models/carpabarca.glb',
  './models/cestaruga.glb',
  './models/cicombrello.glb',
  './models/comodalpa.glb',
  './models/cose.glb',
  './models/dondolo.glb',
  './models/eroe.glb',
  './models/fisarmobruco.glb',
  './models/forbicervo.glb',
  './models/fornasso.glb',
  './models/galliseme.glb',
  './models/gommone.glb',
  './models/granchiave.glb',
  './models/innaffante.glb',
  './models/lampadipo.glb',
  './models/librellula.glb',
  './models/lina.glb',
  './models/macchia.glb',
  './models/martellepre.glb',
  './models/mira.glb',
  './models/mondo.glb',
  './models/organodrago.glb',
  './models/ricciospillo.glb',
  './models/silenzio.glb',
  './models/strappo.glb',
  './models/tostarana.glb',
  './models/trapuntorso.glb',
  './models/truciolo.glb',
  './src/app/audio.js',
  './src/app/hud.js',
  './src/app/i18n.js',
  './src/app/icons.js',
  './src/app/input.js',
  './src/app/main.js',
  './src/app/panels.js',
  './src/app/save.js',
  './src/app/voices.js',
  './src/data/atlas.js',
  './src/data/items.js',
  './src/data/outlines.js',
  './src/data/quests.js',
  './src/data/regions.js',
  './src/data/species.js',
  './src/data/story.js',
  './src/render/assets.js',
  './src/render/fx.js',
  './src/render/land.js',
  './src/render/paint.js',
  './src/render/view.js',
  './src/sim/base.js',
  './src/sim/draw.js',
  './src/sim/rng.js',
  './src/sim/sim.js',
  './src/sim/world.js'
];

const get = async (u, n = 3) => { for (;;) { try { const r = await fetch(u, { cache: 'reload' }); if (r.ok) return r; throw new Error(r.status + ' ' + u); } catch (e) { if (!n--) throw e; await new Promise((k) => setTimeout(k, 600)); } } };

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(CACHE), todo = [...ASSETS];
  await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length) { const u = todo.shift(); await c.put(u, await get(u)); } }));
  await self.skipWaiting();
})()));

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), page = e.request.mode === 'navigate' && !/legacy-/.test(url.pathname);
    // the page comes from the same version as its scripts; a newer version installs in the background
    if (page) return (await c.match('./index.html')) || fetch(e.request);
    return (await c.match(e.request, { ignoreSearch: true })) || fetch(e.request);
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
