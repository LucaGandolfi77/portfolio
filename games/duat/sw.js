// versioning:start
const __VERSIONED_APP_ID = "duat";
const __VERSIONED_APP_VERSION = "1.0.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["duat-"];
// versioning:end

/* The page, the code and the first region are stored on install; the page asks for the rest ('fill')
   once you are playing. Everything a version needs comes from that version's own cache, the page
   included, so a new release can never mix with an old one: it waits until the player accepts it.
   The two lists are written by scripts/update-sw.mjs. */
const CACHE = __VERSIONED_CACHE_NAME;
// precache:start
const ASSETS = [
  './',
  './assets/models/a_ba.glb',
  './assets/models/a_cat.glb',
  './assets/models/a_herald.glb',
  './assets/models/a_human.glb',
  './assets/models/c_ba.glb',
  './assets/models/c_behemoth.glb',
  './assets/models/c_farinata.glb',
  './assets/models/c_franseshet.glb',
  './assets/models/c_guardian.glb',
  './assets/models/c_herald.glb',
  './assets/models/c_hero.glb',
  './assets/models/c_jackal.glb',
  './assets/models/c_jackal_archer.glb',
  './assets/models/c_kharon.glb',
  './assets/models/c_minos.glb',
  './assets/models/c_mummy.glb',
  './assets/models/c_pahotep.glb',
  './assets/models/c_ugonebu.glb',
  './assets/models/props.glb',
  './assets/tex/color.webp',
  './assets/tex/height.webp',
  './data/text/en.json',
  './data/text/it.json',
  './data/world.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable.png',
  './index.html',
  './manifest.json',
  './src/audio/audio.js',
  './src/audio/music.js',
  './src/engine/fx.js',
  './src/engine/post.js',
  './src/game/actors.js',
  './src/game/camera.js',
  './src/game/cast.js',
  './src/game/controls.js',
  './src/game/game.js',
  './src/game/settings.js',
  './src/game/weighing.js',
  './src/gfx/looks.js',
  './src/gfx/materials.js',
  './src/gfx/models.js',
  './src/gfx/sky.js',
  './src/gfx/stage.js',
  './src/gfx/surfaces.js',
  './src/main.js',
  './src/sim/combat.js',
  './src/sim/dialogue.js',
  './src/sim/heart.js',
  './src/sim/journey.js',
  './src/sim/mechanics.js',
  './src/sim/quality.js',
  './src/sim/rng.js',
  './src/sim/save.js',
  './src/sim/scales.js',
  './src/sim/senet.js',
  './src/sim/stats.js',
  './src/sim/text.js',
  './src/sim/world.js',
  './src/ui/dom.js',
  './src/ui/hud.js',
  './src/ui/panels.js',
  './src/ui/senet-ui.js',
  './src/world/dawn.js',
  './src/world/deep.js',
  './src/world/delta.js',
  './src/world/heights.js',
  './src/world/index.js',
  './src/world/kit.js',
  './src/world/west.js',
  './styles.css',
  './vendor/three.js',
];
const LATER = [
  './assets/models/a_ammit.glb',
  './assets/models/a_apep.glb',
  './assets/models/a_cobra.glb',
  './assets/models/a_croc.glb',
  './assets/models/a_maga.glb',
  './assets/models/a_scorpion.glb',
  './assets/models/c_ammit.glb',
  './assets/models/c_anubis.glb',
  './assets/models/c_apep.glb',
  './assets/models/c_babi.glb',
  './assets/models/c_broodling.glb',
  './assets/models/c_clay.glb',
  './assets/models/c_cobra.glb',
  './assets/models/c_croc.glb',
  './assets/models/c_ibis_scribe.glb',
  './assets/models/c_isis.glb',
  './assets/models/c_maga.glb',
  './assets/models/c_musician.glb',
  './assets/models/c_osiris.glb',
  './assets/models/c_overseer.glb',
  './assets/models/c_ra.glb',
  './assets/models/c_scorpion.glb',
  './assets/models/c_serpent_gate.glb',
  './assets/models/c_soul_f.glb',
  './assets/models/c_soul_m.glb',
  './assets/models/c_soul_old.glb',
  './assets/models/c_thoth.glb',
  './assets/models/c_ulyses.glb',
  './assets/models/c_ushabti.glb',
];
// precache:end

/* 0.1.0 answered page requests from the network but scripts from its cache: a mix that cannot run.
   Only when that version is found does this one take over without asking. */
const FROM_010 = () => caches.keys().then(names => names.some(n => n.startsWith('duat--0.1.0--')));

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(f => new Request(f, { cache: 'reload' })))).then(FROM_010).then(old => old && self.skipWaiting()));
});

async function fill(client) {
  const c = await caches.open(CACHE);
  let left = 0;
  for (const f of LATER) {
    if (await c.match(f)) continue;
    try { const r = await fetch(f); if (r.ok) await c.put(f, r); else left++; } catch { left++; }
  }
  client?.postMessage({ offline: left === 0 });
}

self.addEventListener('message', e => {
  if (e.data === 'update') self.skipWaiting();
  if (e.data === 'fill') e.waitUntil(fill(e.source));
});

self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  const page = request.mode === 'navigate';
  e.respondWith(caches.open(CACHE).then(c => c.match(page ? './index.html' : request, { ignoreSearch: true }).then(hit => hit || fetch(request).then(res => {
    if (res.ok && !page && res.status === 200) c.put(request, res.clone());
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
