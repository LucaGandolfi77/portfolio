// versioning:start
const __VERSIONED_APP_ID = "borgo-pwa";
const __VERSIONED_APP_VERSION = "0.10.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const CACHE = __VERSIONED_CACHE_NAME;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["borgo-san-donnino-"];
// versioning:end

// Commit-specific caches are cleaned up by the portfolio activation hook below.
const BUNDLE = []; // injected by Vite
const STREAM_MODELS = []; // injected by Vite
const LAZY_ASSETS = []; // injected by Vite
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon.svg', ...BUNDLE];
const files = new Set(SHELL.map(file => new URL(file, self.registration.scope).href));
const streamed = new Set([...STREAM_MODELS, ...LAZY_ASSETS].map(file => new URL(file, self.registration.scope).href));

self.addEventListener('message', event => {
  if (event.data?.type !== 'PREPARE_OPTIONAL' || !event.ports[0]) return;
  const port = event.ports[0];
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(__VERSIONED_CACHE_NAME);
      let done = 0;
      for (const file of [...LAZY_ASSETS, ...STREAM_MODELS]) {
        const url = new URL(file, self.registration.scope).href;
        if (!(await cache.match(url, {ignoreVary:true}))) {
          const response = await fetch(url);
          if (!response.ok) throw Error('Download failed');
          await cache.put(url, response);
        }
        port.postMessage({done: ++done, total: LAZY_ASSETS.length + STREAM_MODELS.length});
      }
      port.postMessage({complete:true});
    } catch { port.postMessage({error:true}); }
  })());
});

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(__VERSIONED_CACHE_NAME)
      .then(cache => cache.addAll(SHELL.map(file => new Request(file, {cache: 'reload'}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;

  if (request.mode === 'navigate') {
    // Keep the installed HTML matched to its hashed assets if a new release is offline.
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(__VERSIONED_CACHE_NAME);
      return (await cache.match('./index.html', {ignoreVary:true})) || Response.error();
    }));
    return;
  }

  // Module and stylesheet requests carry Origin, unlike precache requests.
  // Ignore Vary only for the exact public build assets in this game's manifest.
  // Cache visited landmarks on demand for subsequent offline visits.
  if (streamed.has(request.url)) {
    event.respondWith(caches.open(__VERSIONED_CACHE_NAME).then(async cache => {
      const cached = await cache.match(request, {ignoreVary:true});
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) {
        try { await cache.put(request, response.clone()); } catch { /* Storage may be full. */ }
      }
      return response;
    }));
    return;
  }
  if (!files.has(request.url)) return;
  event.respondWith(caches.open(__VERSIONED_CACHE_NAME).then(async cache => {
    const cached = await cache.match(request, {ignoreVary:true});
    return cached || fetch(request);
  }));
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
