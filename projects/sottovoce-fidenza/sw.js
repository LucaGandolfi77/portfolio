// versioning:start
const __VERSIONED_APP_ID = "sottovoce-fidenza";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end

// Sottovoce service worker. The shell is kept at install; the town (models, surfaces, data) is kept as it
// arrives, and the page asks for the rest once the ride has begun. Only caches with our own prefix are removed.
const CACHE = __VERSIONED_CACHE_NAME, SHELL = [
  './', './index.html', './style.css', './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './vendor/three.js',
  ...['main', 'input', 'map', 'mini', 'save'].map((f) => `./js/app/${f}.js`), './js/audio/sound.js', './js/audio/synth.js', './js/audio/tunes.js', ...['layers', 'places', 'radio', 'region', 'shop', 'spots', 'strings', 'venues'].map((f) => `./js/data/${f}.js`),
  ...['beacon', 'body', 'build', 'city', 'contact', 'engine', 'glow', 'facade', 'ground', 'landmarks', 'light', 'mirror', 'models', 'props', 'rider', 'shade', 'signs', 'siren', 'textures', 'trail', 'worker'].map((f) => `./js/render/${f}.js`), ...['auto', 'drive', 'furnish', 'jobs', 'life', 'listen', 'modes', 'ride', 'tilt', 'watch', 'world'].map((f) => `./js/sim/${f}.js`),
];
const TOWN = [
  './data/town.json', './data/surface.bin', './data/sky.bin', ...['bike', 'mezzi', 'things', 'people', 'trees', 'traffic', 'duomo', 'porta', 'comunale', 'teatro', 'stazione'].map((f) => `./models/${f}.svm`),
  ...['ashlar', 'asphalt', 'brick', 'cobble', 'coppi', 'dark', 'deck', 'fabric', 'flat', 'grass', 'gravel', 'hedge', 'louvre', 'paver', 'planks', 'plaster', 'plasterOld', 'roller', 'setts', 'sheet', 'shop', 'slab', 'soil', 'trim', 'window'].map((f) => `./tex/${f}.webp`),
];
const LOCAL = __VERSIONED_BUILD_ID.includes('BUILD_ID');   // not a published build: always prefer the network
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
const keep = async (req, res) => { if (res.ok && res.status === 200) { const c = await caches.open(CACHE); await c.put(req, res.clone()).catch(() => {}); } return res; };
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  // A published version answers whole from its own cache: page, code and style always match. The next version waits for the next start.
  if (r.mode === 'navigate' && !LOCAL) { e.respondWith(caches.open(CACHE).then(async (c) => await c.match('./index.html') || fetch(r))); return; }
  if (r.mode === 'navigate') { e.respondWith(fetch(r).then((s) => { if (s.ok) e.waitUntil(keep('./index.html', s.clone())); return s; }).catch(() => caches.open(CACHE).then((c) => c.match('./index.html')))); return; }
  e.respondWith(caches.open(CACHE).then(async (c) => { if (LOCAL) { try { return await keep(r, await fetch(r)); } catch (err) { const hit = await c.match(r, { ignoreSearch: true }); if (hit) return hit; throw err; } } return await c.match(r, { ignoreSearch: true }) || keep(r, await fetch(r)); }));
});
self.addEventListener('message', (e) => {
  if (e.data !== 'whole') return;
  e.waitUntil((async () => { const c = await caches.open(CACHE); for (const u of TOWN) if (!await c.match(u)) await c.add(u); e.source?.postMessage('whole'); })().catch(() => {}));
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
