// versioning:start
const __VERSIONED_APP_ID = "roma-forensics";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end

// Fuori Campo service worker. __BUILD_ID__ becomes the commit SHA at deploy (scripts/build-site.mjs).
// Every PWA of the portfolio shares one origin, so only this app's own caches are ever removed (see below).
// The ASSETS list is generated: node tools/sw-assets.mjs
const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).then((r) => {
      const copy = r.clone(); caches.open(CACHE).then((c) => c.put(event.request, copy)); return r;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  // the photographs used without WebGL are not downloaded up front: they are kept the first time they are needed
  event.respondWith(caches.match(event.request).then((hit) => hit || fetch(event.request).then((r) => {
    if (r.ok && /\/roma-forensics\/art\/(stills|props)\//.test(event.request.url)) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(event.request, copy)); }
    return r;
  })));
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
