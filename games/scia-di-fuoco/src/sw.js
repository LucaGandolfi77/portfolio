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
const FILES = self.__WB_MANIFEST.map((entry) => entry.url);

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
