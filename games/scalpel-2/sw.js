// versioning:start
const __VERSIONED_APP_ID = "scalpel-2";
const __VERSIONED_APP_VERSION = "1.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["scalpel2-v2"];
const __VERSIONED_LEGACY_PREFIXES = ["scalpel2-"];
// versioning:end

// Scalpel 2 service worker. The whole game is one consistent set of files per build: it is
// installed all together or not at all, and served from its own cache. A new build is fetched
// in the background and used at the next launch. Only caches of this app are ever removed:
// every PWA of the portfolio shares one origin.
const CACHE = __VERSIONED_CACHE_NAME;
const DEV = __VERSIONED_BUILD_ID.startsWith('__'); // not built: prefer the network, so edits show up
const ASSETS = [
  // list:start
  './',
  './index.html',
  './manifest.webmanifest',
  './css/game.css',
  './js/audio/sound.js',
  './js/data/crew.js',
  './js/data/ops/ago.js',
  './js/data/ops/bolle.js',
  './js/data/ops/buio.js',
  './js/data/ops/cantante.js',
  './js/data/ops/gatta.js',
  './js/data/ops/index.js',
  './js/data/ops/letti.js',
  './js/data/ops/nives.js',
  './js/data/ops/nodo.js',
  './js/data/ops/vetro.js',
  './js/data/story.js',
  './js/data/variants.js',
  './js/main.js',
  './js/session.js',
  './js/sim/bot.js',
  './js/sim/breath.js',
  './js/sim/debrief.js',
  './js/sim/duo.js',
  './js/sim/fluid.js',
  './js/sim/geom.js',
  './js/sim/goals.js',
  './js/sim/levels.js',
  './js/sim/op.js',
  './js/store.js',
  './js/ui/dom.js',
  './js/ui/hud.js',
  './js/ui/i18n.js',
  './js/ui/lessons.js',
  './js/ui/overlay.js',
  './js/ui/screens.js',
  './js/view/assets.js',
  './js/view/field.js',
  './js/view/sheet.js',
  './js/view/stage.js',
  './js/watch.js',
  './vendor/three.js',
  './assets/art/bg_sea_dawn.webp',
  './assets/art/bg_sea_dusk.webp',
  './assets/art/bg_sea_storm.webp',
  './assets/art/bg_theatre.webp',
  './assets/art/bg_theatre_dark.webp',
  './assets/art/bg_ward.webp',
  './assets/art/face_amalia.webp',
  './assets/art/face_baldo.webp',
  './assets/art/face_elio.webp',
  './assets/art/face_frisia.webp',
  './assets/art/face_gomena.webp',
  './assets/art/face_ines.webp',
  './assets/art/face_nives.webp',
  './assets/art/face_oria.webp',
  './assets/art/face_pino.webp',
  './assets/art/face_teo.webp',
  './assets/art/face_zita.webp',
  './assets/art/tool_cautery.webp',
  './assets/art/tool_clamp.webp',
  './assets/art/tool_fingers.webp',
  './assets/art/tool_forceps.webp',
  './assets/art/tool_gauze.webp',
  './assets/art/tool_needle.webp',
  './assets/art/tool_probe.webp',
  './assets/art/tool_retractor.webp',
  './assets/art/tool_scalpel.webp',
  './assets/art/tool_suction.webp',
  './assets/art/tool_syringe.webp',
  './assets/icons/icon-180.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/models/costole.glb',
  './assets/models/drape.glb',
  './assets/models/gola.glb',
  './assets/models/nodo.glb',
  './assets/models/schegge.glb',
  './assets/models/tools.glb',
  './assets/models/vasi.glb',
  './assets/tex/bowel_c.webp',
  './assets/tex/bowel_h.bin',
  './assets/tex/bowel_n.webp',
  './assets/tex/fat_c.webp',
  './assets/tex/fat_h.bin',
  './assets/tex/fat_n.webp',
  './assets/tex/heart_c.webp',
  './assets/tex/heart_h.bin',
  './assets/tex/heart_n.webp',
  './assets/tex/lung_c.webp',
  './assets/tex/lung_h.bin',
  './assets/tex/lung_n.webp',
  './assets/tex/muscle_c.webp',
  './assets/tex/muscle_h.bin',
  './assets/tex/muscle_n.webp',
  './assets/tex/neck_c.webp',
  './assets/tex/neck_h.bin',
  './assets/tex/neck_n.webp',
  './assets/tex/skin_a_c.webp',
  './assets/tex/skin_a_h.bin',
  './assets/tex/skin_a_n.webp',
  './assets/tex/skin_b_c.webp',
  './assets/tex/skin_b_h.bin',
  './assets/tex/skin_b_n.webp',
  './assets/tex/skin_c_c.webp',
  './assets/tex/skin_c_h.bin',
  './assets/tex/skin_c_n.webp',
  './assets/tex/skin_cat_c.webp',
  './assets/tex/skin_cat_h.bin',
  './assets/tex/skin_cat_n.webp',
  './assets/tex/spleen_c.webp',
  './assets/tex/spleen_h.bin',
  './assets/tex/spleen_n.webp',
  './assets/tex/stomach_c.webp',
  './assets/tex/stomach_h.bin',
  './assets/tex/stomach_n.webp',
  './assets/tex/veil_c.webp',
  './assets/tex/veil_h.bin',
  './assets/tex/veil_n.webp',
  // list:end
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = () => cache.match(req.mode === 'navigate' ? './index.html' : req, { ignoreSearch: true });
    if (DEV) { try { return await fetch(req); } catch (err) { return (await hit()) || Response.error(); } }
    return (await hit()) || fetch(req).catch(() => Response.error());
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
