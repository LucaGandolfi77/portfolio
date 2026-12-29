// versioning:start
const __VERSIONED_APP_ID = "rasputin";
const __VERSIONED_APP_VERSION = "0.6.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end

/* Everything the game needs, about 12 MB, is stored while the first room is already playable.
   A new version waits: places are loaded one at a time, and files of two versions must never meet. */
const CACHE_NAME = __VERSIONED_CACHE_NAME;
const FILES = [
  // files:start
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './assets/faces/achmatova.webp',
  './assets/faces/ammiraglio.webp',
  './assets/faces/anastasia.webp',
  './assets/faces/comitato.webp',
  './assets/faces/contessa.webp',
  './assets/faces/dunja.webp',
  './assets/faces/fuochista.webp',
  './assets/faces/generale.webp',
  './assets/faces/maesta.webp',
  './assets/faces/majakovskij.webp',
  './assets/faces/malevic.webp',
  './assets/faces/ministro.webp',
  './assets/faces/prokofev.webp',
  './assets/faces/rasputin.webp',
  './assets/faces/teffi.webp',
  './assets/models/a_ambulante.glb',
  './assets/models/a_ammiraglio.glb',
  './assets/models/a_corvo.glb',
  './assets/models/a_generale.glb',
  './assets/models/a_human.glb',
  './assets/models/a_mastino.glb',
  './assets/models/a_matrioska.glb',
  './assets/models/c_achmatova.glb',
  './assets/models/c_ambulante.glb',
  './assets/models/c_ammiraglio.glb',
  './assets/models/c_anastasia.glb',
  './assets/models/c_campanaro.glb',
  './assets/models/c_contessa.glb',
  './assets/models/c_corazziere.glb',
  './assets/models/c_corvo.glb',
  './assets/models/c_fuciliere.glb',
  './assets/models/c_generale.glb',
  './assets/models/c_guardia.glb',
  './assets/models/c_hero.glb',
  './assets/models/c_lampionaio.glb',
  './assets/models/c_maesta.glb',
  './assets/models/c_majakovskij.glb',
  './assets/models/c_malevic.glb',
  './assets/models/c_mastino.glb',
  './assets/models/c_matrioska.glb',
  './assets/models/c_ministro.glb',
  './assets/models/c_palombaro.glb',
  './assets/models/c_prokofev.glb',
  './assets/models/c_teffi.glb',
  './assets/models/c_valletto.glb',
  './assets/models/c_velata.glb',
  './assets/models/gear.glb',
  './assets/places/caldaia.glb',
  './assets/places/caldaia.json',
  './assets/places/caldaia_env0.webp',
  './assets/places/caldaia_env1.webp',
  './assets/places/caldaia_env2.webp',
  './assets/places/caldaia_env3.webp',
  './assets/places/caldaia_light.webp',
  './assets/places/canali.glb',
  './assets/places/canali.json',
  './assets/places/canali_env0.webp',
  './assets/places/canali_env1.webp',
  './assets/places/canali_env2.webp',
  './assets/places/canali_env3.webp',
  './assets/places/canali_light.webp',
  './assets/places/palazzo.glb',
  './assets/places/palazzo.json',
  './assets/places/palazzo_env0.webp',
  './assets/places/palazzo_env1.webp',
  './assets/places/palazzo_env2.webp',
  './assets/places/palazzo_env3.webp',
  './assets/places/palazzo_light.webp',
  './assets/places/torre.glb',
  './assets/places/torre.json',
  './assets/places/torre_env0.webp',
  './assets/places/torre_env1.webp',
  './assets/places/torre_env2.webp',
  './assets/places/torre_env3.webp',
  './assets/places/torre_light.webp',
  './assets/places/treno.glb',
  './assets/places/treno.json',
  './assets/places/treno_env0.webp',
  './assets/places/treno_env1.webp',
  './assets/places/treno_env2.webp',
  './assets/places/treno_env3.webp',
  './assets/places/treno_light.webp',
  './assets/tex/color.webp',
  './assets/tex/height.webp',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable.png',
  './src/app/run.js',
  './src/app/tutor.js',
  './src/audio/instruments.js',
  './src/audio/music.js',
  './src/audio/sound.js',
  './src/data/album.js',
  './src/data/arms.js',
  './src/data/enemies.js',
  './src/data/places.js',
  './src/data/story.js',
  './src/data/text.js',
  './src/main.js',
  './src/render/engine.js',
  './src/render/fx.js',
  './src/render/goals.js',
  './src/render/models.js',
  './src/render/shading.js',
  './src/render/view.js',
  './src/render/world.js',
  './src/sim/bosses.js',
  './src/sim/foes.js',
  './src/sim/goals.js',
  './src/sim/math.js',
  './src/sim/sim.js',
  './src/ui/hud.js',
  './src/ui/icons.js',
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
