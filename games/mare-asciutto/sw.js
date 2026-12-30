// versioning:start
const __VERSIONED_APP_ID = "mare-asciutto";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end

/* Everything the game needs is stored while the first chapter is already playable.
   A new version waits: chapters are loaded one at a time, and files of two versions must never meet. */
const CACHE_NAME = __VERSIONED_CACHE_NAME;
const FILES = [
  // files:start
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './assets/light/porto_alba.webp',
  './assets/light/porto_ao.webp',
  './assets/light/porto_mattina.webp',
  './assets/light/porto_notte.webp',
  './assets/light/secca_ao.webp',
  './assets/light/secca_giorno.webp',
  './assets/light/secca_mattina.webp',
  './assets/light/secca_oro.webp',
  './assets/light/secca_tempesta.webp',
  './assets/light/secca_tramonto.webp',
  './assets/models/a_gente.glb',
  './assets/models/chiatta.glb',
  './assets/models/cisterna.glb',
  './assets/models/comuni.glb',
  './assets/models/cose.glb',
  './assets/models/l_chiatta.glb',
  './assets/models/l_cisterna.glb',
  './assets/models/l_p_capitano.glb',
  './assets/models/l_p_carovana.glb',
  './assets/models/l_p_carovana2.glb',
  './assets/models/l_p_gazza.glb',
  './assets/models/l_p_meccanico.glb',
  './assets/models/l_p_pilota.glb',
  './assets/models/l_p_scorta.glb',
  './assets/models/l_p_tobia.glb',
  './assets/models/l_p_vedetta.glb',
  './assets/models/l_rimorchiatore.glb',
  './assets/models/l_testa.glb',
  './assets/models/l_vagone.glb',
  './assets/models/l_vela.glb',
  './assets/models/l_zanzara.glb',
  './assets/models/mani.glb',
  './assets/models/p_capitano.glb',
  './assets/models/p_carovana.glb',
  './assets/models/p_carovana2.glb',
  './assets/models/p_gazza.glb',
  './assets/models/p_mano.glb',
  './assets/models/p_meccanico.glb',
  './assets/models/p_pilota.glb',
  './assets/models/p_scorta.glb',
  './assets/models/p_tobia.glb',
  './assets/models/p_vedetta.glb',
  './assets/models/porto.glb',
  './assets/models/rimorchiatore.glb',
  './assets/models/secca.glb',
  './assets/models/testa.glb',
  './assets/models/vagone.glb',
  './assets/models/vela.glb',
  './assets/models/zanzara.glb',
  './assets/tex/chiatta_c.webp',
  './assets/tex/chiatta_n.webp',
  './assets/tex/cisterna_c.webp',
  './assets/tex/cisterna_n.webp',
  './assets/tex/comuni_c.webp',
  './assets/tex/comuni_n.webp',
  './assets/tex/cose_c.webp',
  './assets/tex/cose_n.webp',
  './assets/tex/logorio.webp',
  './assets/tex/mani_c.webp',
  './assets/tex/mani_n.webp',
  './assets/tex/p_capitano_c.webp',
  './assets/tex/p_capitano_n.webp',
  './assets/tex/p_carovana2_c.webp',
  './assets/tex/p_carovana2_n.webp',
  './assets/tex/p_carovana_c.webp',
  './assets/tex/p_carovana_n.webp',
  './assets/tex/p_gazza_c.webp',
  './assets/tex/p_gazza_n.webp',
  './assets/tex/p_meccanico_c.webp',
  './assets/tex/p_meccanico_n.webp',
  './assets/tex/p_pilota_c.webp',
  './assets/tex/p_pilota_n.webp',
  './assets/tex/p_scorta_c.webp',
  './assets/tex/p_scorta_n.webp',
  './assets/tex/p_tobia_c.webp',
  './assets/tex/p_tobia_n.webp',
  './assets/tex/p_vedetta_c.webp',
  './assets/tex/p_vedetta_n.webp',
  './assets/tex/porto_c.webp',
  './assets/tex/porto_n.webp',
  './assets/tex/rimorchiatore_c.webp',
  './assets/tex/rimorchiatore_n.webp',
  './assets/tex/rumore.webp',
  './assets/tex/sabbia.webp',
  './assets/tex/sale.webp',
  './assets/tex/scoppio.webp',
  './assets/tex/secca_c.webp',
  './assets/tex/secca_n.webp',
  './assets/tex/testa_c.webp',
  './assets/tex/testa_n.webp',
  './assets/tex/vagone_c.webp',
  './assets/tex/vagone_n.webp',
  './assets/tex/vela_c.webp',
  './assets/tex/vela_n.webp',
  './assets/tex/zanzara_c.webp',
  './assets/tex/zanzara_n.webp',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable.png',
  './src/app/save.js',
  './src/app/score.js',
  './src/audio/sound.js',
  './src/data/daily.js',
  './src/data/hits.js',
  './src/data/lights.js',
  './src/data/maps.js',
  './src/data/missions.js',
  './src/data/text.js',
  './src/data/things.js',
  './src/main.js',
  './src/render/engine.js',
  './src/render/fx.js',
  './src/render/ground.js',
  './src/render/hands.js',
  './src/render/models.js',
  './src/render/shaders.js',
  './src/render/view.js',
  './src/sim/ballistics.js',
  './src/sim/cars.js',
  './src/sim/math.js',
  './src/sim/people.js',
  './src/sim/shooter.js',
  './src/sim/terrain.js',
  './src/sim/world.js',
  './src/ui/hud.js',
  './src/ui/input.js',
  './vendor/three.js',
  // files:end
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: 'no-cache' })))));
});

self.addEventListener('message', (event) => { if (event.data === 'update') self.skipWaiting(); });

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
