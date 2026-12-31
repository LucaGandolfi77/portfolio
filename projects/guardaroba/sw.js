// versioning:start
const __VERSIONED_APP_ID = "guardaroba";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end

/*
 * Gruccia — service worker.
 * Shell: precached at install. ONNX Runtime (15 MB) and
 * the two models are written by js/cut/models.js into "peel-engine-v1", shared with Peel and never deleted here.
 */
const CACHE = __VERSIONED_CACHE_NAME;
const PEEL = ['sam.js', 'matte.js'].map((f) => `../peel/js/${f}`);
const CORE = [
  './', './index.html', './manifest.webmanifest', './icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png', './css/app.css',
  ...['app', 'avatar', 'i18n', 'importer', 'photo', 'samples', 'stage', 'state', 'ui', 'view-dress', 'view-item', 'view-looks', 'view-settings', 'view-wardrobe', 'cut/auto', 'cut/classify', 'cut/client', 'cut/models', 'cut/refine', 'cut/worker', 'data/backup', 'data/colour', 'data/model', 'data/queue', 'data/shuffle', 'data/store', 'data/zip', 'dress/compose', 'dress/raster', 'dress/shape', 'dress/worn'].map((f) => `./js/${f}.js`),
  ...['bodies.json', 'hair.json', ...['aria', 'noor', 'sasha', 'teo', 'bruno', 'manichino'].map((b) => `body-${b}.webp`), ...['rasati', 'corti', 'ciuffo', 'ricci', 'caschetto', 'lunghi', 'raccolti', 'trecce', 'foulard', 'barba'].map((h) => `hair-${h}-front.webp`), 'hair-lunghi-back.webp', 'hair-trecce-back.webp'].map((f) => `./assets/avatar/${f}`),
  ...PEEL,
];

self.addEventListener('install', (event) => {
  // all or nothing: a shell with a missing module would not start offline
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(CORE.map((url) => new Request(url, { cache: 'reload' })))));
});
self.addEventListener('message', (event) => { if (event.data === 'go') self.skipWaiting(); });

self.addEventListener('fetch', (event) => {
  const { request } = event; if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url); if (url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE), key = request.mode === 'navigate' ? './index.html' : request, hit = await cache.match(key, { ignoreSearch: request.mode === 'navigate' });
    if (hit) return hit;
    if (/\/peel\/(vendor\/ort|models)\//.test(url.pathname)) { const shared = await caches.match(request); if (shared) return shared; }
    const response = await fetch(request);
    if (response.ok && response.status === 200 && !url.pathname.endsWith('.onnx')) cache.put(request, response.clone()).catch(() => { /* quota or private mode */ });
    return response;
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
