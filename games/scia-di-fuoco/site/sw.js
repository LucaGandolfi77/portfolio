// versioning:start
const __VERSIONED_APP_ID = "scia-di-fuoco";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end

// Offline play against the bots: the build writes the list of every file (page, code, .glb models,
// Draco decoder, icons) in place of the marker below, each with a content hash.
const CACHE = __VERSIONED_CACHE_NAME;
const FILES = [
  {"revision":"978068f1fc5eadee5837ff4e110bf908","url":"assets/index.css"},
  {"revision":"b8b2755b91e3fd130832be262c76af69","url":"assets/index.js"},
  {"revision":"79ac01290862c05c8f7e46305b4eb8f5","url":"assets/three.js"},
  {"revision":"279c1ac3a88b5620490d0b9835ab222f","url":"draco/draco_decoder.wasm"},
  {"revision":"7a48a3fdc5785631621f4b20cd0937dc","url":"draco/draco_wasm_wrapper.js"},
  {"revision":"74dec693891e3cf417ecfab135e6acb5","url":"icons/icon-192.png"},
  {"revision":"931f420cb5d3cda9f3e6f536c7c443c3","url":"icons/icon-512.png"},
  {"revision":"b0ee1f1fba2593d49d73cdf529102fc3","url":"icons/icon-maskable.png"},
  {"revision":"ef2812510dcbda9b89c30340fa3e01b8","url":"index.html"},
  {"revision":"dd239e1b73c53c5cadd8a4f4cabbe3f8","url":"manifest.json"},
  {"revision":"f037166a755eb67992d3e5f26d958583","url":"models/destroyer_kaldra.glb"},
  {"revision":"bf4459b6c3d4d38becd310507b7bbb49","url":"models/frigate_venturo.glb"},
  {"revision":"f40e412a484208d2c569463ec087da33","url":"models/island_a.glb"},
  {"revision":"67024319fcf4cd38069b21ab53e7b680","url":"models/island_b.glb"},
  {"revision":"41ffd47fe5a3393bfd0bfe22fac851d1","url":"models/island_c.glb"},
  {"revision":"24cb722e7800029d8f820b671f10f2eb","url":"models/island_d.glb"},
].map((entry) => entry.url);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(['./', ...FILES].map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  if (request.mode === 'navigate') {
    // Fresh page when online, the cached one when not.
    event.respondWith(fetch(request).catch(() => caches.open(CACHE).then((c) => c.match('./index.html'))));
    return;
  }
  event.respondWith(
    caches.open(CACHE).then((cache) => cache.match(request, { ignoreSearch: true }).then((hit) => hit || fetch(request).then((res) => {
      if (res.ok) cache.put(request, res.clone());
      return res;
    }))),
  );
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
