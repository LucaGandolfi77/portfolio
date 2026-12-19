// versioning:start
const __VERSIONED_APP_ID = "cdd";
const __VERSIONED_APP_VERSION = "2.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["cdd-v1", "cdd-v2", "cdd-v3"];
const __VERSIONED_LEGACY_PREFIXES = ["cdd-"];
// versioning:end

const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './index.html', './manifest.webmanifest', './styles.css',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable.png',
  './app.js', './assets.js', './audio.js', './effects.js', './render.js', './state.js', './ui.js',
  './stage3d.js', './share.js', './settings.js',
  './games/index.js', './games/scoring.js',
  './games/runner.js', './games/throw.js', './games/raffle.js', './games/outfit.js', './games/dj.js',
  './games/toast.js', './games/gifts.js', './games/photo.js', './games/tortelli.js',
  './assets/generated/bg/hub.webp', './assets/generated/bg/table.webp',
  './assets/generated/bg/throw.webp', './assets/generated/bg/raffle.webp',
  './assets/generated/bg/runway.webp', './assets/generated/bg/dj.webp',
  './assets/generated/bg/bar.webp', './assets/generated/bg/gifts.webp',
  './assets/generated/bg/photo.webp', './assets/generated/bg/kitchen.webp',
  './assets/generated/chars/player_classic_front.webp', './assets/generated/chars/player_classic_back.webp',
  './assets/generated/chars/player_elegant_front.webp', './assets/generated/chars/player_elegant_back.webp',
  './assets/generated/chars/player_sweater_front.webp', './assets/generated/chars/player_sweater_back.webp',
  './assets/generated/chars/boss.webp', './assets/generated/chars/host.webp',
  './assets/generated/chars/waiter.webp', './assets/generated/chars/dj.webp',
  './assets/generated/chars/colleague.webp', './assets/generated/chars/photographer.webp',
  './assets/generated/chars/zia.webp',
  './assets/generated/props/table.webp', './assets/generated/props/chair.webp',
  './assets/generated/props/bottle.webp', './assets/generated/props/panettone_box.webp',
  './assets/generated/props/speaker.webp', './assets/generated/props/tree.webp',
  './assets/generated/props/tray.webp', './assets/generated/props/camera.webp',
  './assets/generated/items/panettone.webp', './assets/generated/items/ticket.webp',
  './assets/generated/items/tortelli.webp', './assets/generated/items/gift.webp',
  './assets/generated/items/gift_green.webp', './assets/generated/items/gift_gold.webp',
  './assets/generated/items/gift_blue.webp', './assets/generated/items/gift_cream.webp',
  './assets/generated/items/flute.webp',
  './assets/generated/powerups/plate.webp', './assets/generated/powerups/spumante.webp',
  './assets/generated/powerups/espresso.webp', './assets/generated/powerups/mistletoe.webp',
  '../_kit/a11y.css'
];

/* The 3D stage (GLB + Three.js, ~1.9 MB) is fetched by the booting page right
 * away, so it is NOT precached at install time (that would download it twice
 * and slow down install). The fetch handler caches it on demand and the hub
 * asks for a deferred warm-up with postMessage('cdd:warm') once idle. */
const DEFERRED_ASSETS = [
  './assets/models/cdd-theatre.glb',
  '../_vendor/three.module.js',
  '../_vendor/three-addons/GLTFLoader.js',
  '../_vendor/three-addons/BufferGeometryUtils.js'
];

async function warmDeferred() {
  const cache = await caches.open(CACHE);
  await Promise.all(DEFERRED_ASSETS.map(async (url) => {
    try {
      if (await cache.match(url)) return;
      await cache.add(url);
    } catch (e) { /* optional asset: the game falls back to 2D */ }
  }));
}

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'cdd:warm') {
    event.waitUntil(warmDeferred());
  }
});

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache =>
      Promise.all(ASSETS.map(url => cache.add(url).catch(() => console.warn('[CDD] optional asset missing', url))))
    ).then(() => self.skipWaiting())
  );
});

// versioning:cleanup
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(names => Promise.all(
      names.filter(name => name !== CACHE && (
        name.startsWith(`${__VERSIONED_APP_ID}--`) ||
        __VERSIONED_LEGACY_NAMES.includes(name) ||
        __VERSIONED_LEGACY_PREFIXES.some(prefix => name.startsWith(prefix))
      )).map(name => caches.delete(name))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).then(response => {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(event.request, copy));
        return response;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then(hit => hit || fetch(event.request).then(response => {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(event.request, copy));
      }
      return response;
    }).catch(() => caches.match('./index.html')))
  );
});
