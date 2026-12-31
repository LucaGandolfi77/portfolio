// versioning:start
const __VERSIONED_APP_ID = "candide";
const __VERSIONED_APP_VERSION = "0.3.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end

/* Everything the game needs, about 8 MB, is stored while the garden is already playable.
   A new version waits: places are loaded one at a time, and files of two versions must never meet. */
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
  './icons/things.webp',
  './models/cose.bin',
  './models/g_cast.bin',
  './models/g_eldorado.bin',
  './models/g_lisbona.bin',
  './models/g_olanda.bin',
  './models/g_ospiti.bin',
  './models/g_paraguay.bin',
  './models/g_parigi.bin',
  './models/g_surinam.bin',
  './models/g_venezia.bin',
  './models/g_vestfalia.bin',
  './models/giardino.bin',
  './models/s_eldorado.bin',
  './models/s_lisbona.bin',
  './models/s_olanda.bin',
  './models/s_paraguay.bin',
  './models/s_parigi.bin',
  './models/s_scatola.bin',
  './models/s_surinam.bin',
  './models/s_venezia.bin',
  './models/s_vestfalia.bin',
  './src/app/beats.js',
  './src/app/director.js',
  './src/app/garden.js',
  './src/app/play.js',
  './src/audio.js',
  './src/data/beats.js',
  './src/data/quotes.js',
  './src/data/readings.js',
  './src/data/suppers.js',
  './src/data/things.js',
  './src/data/words.js',
  './src/logic.js',
  './src/main.js',
  './src/net.js',
  './src/render/cloth.js',
  './src/render/engine.js',
  './src/render/extra.js',
  './src/render/garden.js',
  './src/render/puppet.js',
  './src/render/snow.js',
  './src/scenes/eldorado.js',
  './src/scenes/finale.js',
  './src/scenes/lisbona.js',
  './src/scenes/olanda.js',
  './src/scenes/paraguay.js',
  './src/scenes/parigi.js',
  './src/scenes/surinam.js',
  './src/scenes/venezia.js',
  './src/scenes/vestfalia.js',
  './src/ui.js',
  './vendor/three.js',
  // files:end
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: 'no-cache' })))));
});

self.addEventListener('message', (event) => { if (event.data?.type === 'SKIP_WAITING') self.skipWaiting(); });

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
