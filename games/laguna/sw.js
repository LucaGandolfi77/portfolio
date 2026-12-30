// versioning:start
const __VERSIONED_APP_ID = "laguna";
const __VERSIONED_APP_VERSION = "0.4.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end

// The first part is stored at install, the rest (animals, furniture, large icons) when the page asks,
// after the village is on screen. The page says "ready offline" only when every file is stored.
const CACHE = __VERSIONED_CACHE_NAME;
const DEV = __VERSIONED_BUILD_ID.startsWith('__'); // not built: prefer the network, so edits show up
// list:start
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './src/app/audio.js',
  './src/app/film.js',
  './src/app/i18n.js',
  './src/app/icons.js',
  './src/app/main.js',
  './src/app/places.js',
  './src/app/ui.js',
  './src/data/bonds.js',
  './src/data/events.js',
  './src/data/far.js',
  './src/data/farfolk.js',
  './src/data/feasts.js',
  './src/data/items.js',
  './src/data/people.js',
  './src/data/quests.js',
  './src/data/species.js',
  './src/data/story.js',
  './src/data/works.js',
  './src/render/assets.js',
  './src/render/crowd.js',
  './src/render/far.js',
  './src/render/land.js',
  './src/render/paese.js',
  './src/render/shade.js',
  './src/render/sky.js',
  './src/render/view.js',
  './src/sim/backup.js',
  './src/sim/bonds.js',
  './src/sim/calendar.js',
  './src/sim/events.js',
  './src/sim/missions.js',
  './src/sim/rng.js',
  './src/sim/save.js',
  './src/sim/sim.js',
  './src/sim/works.js',
  './src/sim/world.js',
  './styles/app.css',
  './vendor/three.js',
  './models/gente.glb',
  './models/mondo.glb',
  './icons/icon-180.png',
  './icons/icon-192.png'
];
const REST = [
  './models/airone.glb',
  './models/anguilla.glb',
  './models/avocetta.glb',
  './models/cavaliere.glb',
  './models/cavalluccio.glb',
  './models/cefalo.glb',
  './models/cigno.glb',
  './models/cormorano.glb',
  './models/delfino.glb',
  './models/fenicottero.glb',
  './models/granchio.glb',
  './models/gufo.glb',
  './models/libellula.glb',
  './models/lontra.glb',
  './models/martino.glb',
  './models/medusa.glb',
  './models/oggetti.glb',
  './models/paese.glb',
  './models/stanza.glb',
  './models/stella.glb',
  './models/testuggine.glb',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];
// list:end

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

async function fill() {
  const c = await caches.open(CACHE);
  for (const u of [...CORE, ...REST]) if (!(await c.match(u))) await c.add(new Request(u, { cache: 'reload' }));
}
self.addEventListener('message', (e) => {
  if (e.data !== 'laguna:fill') return;
  e.waitUntil(fill().then(() => e.source?.postMessage('laguna:offline')).catch(() => { /* next visit tries again */ }));
});

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = () => cache.match(req.mode === 'navigate' ? './index.html' : req, { ignoreSearch: true });
    if (DEV) { try { return await fetch(req); } catch { return (await hit()) || Response.error(); } }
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
