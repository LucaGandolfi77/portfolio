// versioning:start
const __VERSIONED_APP_ID = "duat";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["duat-"];
// versioning:end

/* Offline-first: everything the game needs is precached on install; only same-origin
   GET requests are handled. The list between the markers is written by
   scripts/update-sw.mjs (node games/duat/scripts/update-sw.mjs). */
const CACHE = __VERSIONED_CACHE_NAME;
// precache:start
const ASSETS = [
  './',
  './assets/models/architecture/canopic_jar.glb',
  './assets/models/architecture/column_broken.glb',
  './assets/models/architecture/column_lotus.glb',
  './assets/models/architecture/confession_altar.glb',
  './assets/models/architecture/gate_pylon.glb',
  './assets/models/architecture/golden_scales.glb',
  './assets/models/architecture/heart_scarab.glb',
  './assets/models/architecture/obelisk.glb',
  './assets/models/architecture/palm_tree.glb',
  './assets/models/architecture/solar_brazier.glb',
  './assets/models/architecture/sphinx_statue.glb',
  './assets/models/architecture/wall_block.glb',
  './assets/models/enemies/ammit_herald.glb',
  './assets/models/enemies/anubis_guardian.glb',
  './assets/models/enemies/apep_serpent.glb',
  './assets/models/enemies/jackal_sentinel.glb',
  './assets/models/enemies/ulyses_pillar.glb',
  './assets/models/enemies/ushabti_warden.glb',
  './assets/models/enemies/wandering_shade.glb',
  './assets/models/manifest.json',
  './assets/models/npcs/ba_player.glb',
  './assets/models/npcs/behemoth_cat.glb',
  './assets/models/npcs/farinata_sarcophagus.glb',
  './assets/models/npcs/kharon_skiff.glb',
  './assets/models/npcs/lovers_scribes.glb',
  './assets/models/npcs/minos_judge.glb',
  './assets/models/npcs/osiris_throne.glb',
  './assets/models/npcs/ra_barque.glb',
  './assets/models/npcs/ugonebu_tomb.glb',
  './assets/models/weapons/ankh_buckler.glb',
  './assets/models/weapons/bow_sekhmet.glb',
  './assets/models/weapons/glaive_waset.glb',
  './assets/models/weapons/khopesh_gold.glb',
  './assets/models/weapons/papyrus_book.glb',
  './data/duat_world.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable.png',
  './index.html',
  './manifest.json',
  './src/engine/assets.js',
  './src/engine/audio.js',
  './src/engine/fallbacks.js',
  './src/engine/fx.js',
  './src/engine/input.js',
  './src/engine/materials.js',
  './src/engine/post.js',
  './src/engine/renderer.js',
  './src/engine/viewmodel.js',
  './src/engine/water.js',
  './src/game/avatar.js',
  './src/game/enemy-view.js',
  './src/game/game.js',
  './src/game/weighing.js',
  './src/game/zone-view.js',
  './src/game/zones.js',
  './src/main.js',
  './src/sim/combat.js',
  './src/sim/dialogue.js',
  './src/sim/heart.js',
  './src/sim/quality.js',
  './src/sim/rng.js',
  './src/sim/save.js',
  './src/sim/scales.js',
  './src/sim/senet.js',
  './src/sim/stats.js',
  './src/sim/world.js',
  './src/ui/senet-ui.js',
  './src/ui/ui.js',
  './styles.css',
  './vendor/three.js',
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
