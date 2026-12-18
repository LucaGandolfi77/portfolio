// versioning:start
const __VERSIONED_APP_ID = "stormtide";
const __VERSIONED_APP_VERSION = "0.13.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["stormtide-"];
// versioning:end

// Other crew models (models/crew_*.glb) are cached by the fetch handler on first use.
const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = ['./', './index.html', './styles.css', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable.png',
  './src/main.js', './src/i18n/en.js', './src/i18n/it.js',
  './src/data/crew.js', './src/data/gear.js', './src/data/islands.js',
  './src/sim/run.js', './src/sim/rng.js', './src/sim/grid.js', './src/sim/bot.js',
  './src/data/meta.js', './src/data/abilities.js', './src/sim/abilities.js', './src/meta/save.js', './src/ui/harbor.js', './src/render/portraits.js',
  './src/render/scene.js', './src/render/models.js', './src/render/assets.js', './src/ui/input.js', './src/ui/juice.js', './src/audio/sound.js', './src/render/quality.js',
  './models/crew_marla.glb', './models/enemies.glb', './models/bosses.glb', './models/shoals.glb',
  './models/fogbone.glb', './models/ember.glb', './models/frostmast.glb', './models/fortress.glb', './models/gear.glb', './models/abilities.glb', './models/ship.glb',
  './src/render/effects.js', './src/render/weapons.js', './src/moba/data.js', './src/moba/sim.js', './src/moba/ai.js', './src/moba/view.js', './src/moba/game.js', './models/moba.glb', './models/story.glb', './src/render/fxkit.js', './src/ui/herohud.js', './src/game/coach.js', './src/ui/coach.js', './src/story/data.js', './src/story/text.js', './src/story/sim.js', './src/story/view.js', './src/story/game.js',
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
