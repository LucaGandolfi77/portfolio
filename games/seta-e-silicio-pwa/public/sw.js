// versioning:start
const __VERSIONED_APP_ID = "seta-e-silicio-pwa";
const __VERSIONED_APP_VERSION = "1.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["seta-e-silicio-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["seta-e-silicio-v"];
// versioning:end

/* SETA E SILICIO — offline shell and Blender props.
   The shell is cached explicitly; the hashed Vite bundles are discovered from
   the built index.html, so a new deploy gets a new cache through the build id. */
const CACHE = __VERSIONED_CACHE_NAME;
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon.svg",
  "./models/silk_loom.glb",
  "./models/lantern_gate.glb",
  "./models/memory_tree.glb"
];

async function precache() {
  const cache = await caches.open(CACHE);
  await Promise.allSettled(SHELL.map((url) => cache.add(url)));
  try {
    const response = await fetch("./index.html", { cache: "reload" });
    const html = await response.text();
    await cache.put("./index.html", new Response(html, { headers: response.headers }));
    const assets = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((match) => match[1]);
    await Promise.allSettled([...new Set(assets)].map((asset) => cache.add(asset)));
  } catch {
    /* the shell still works; assets are cached on first controlled fetch */
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() =>
          caches
            .match(request, { ignoreVary: true, ignoreSearch: true })
            .then((cached) => cached || caches.match("./index.html", { ignoreVary: true }))
        )
    );
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreVary: true }).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (!response || response.status !== 200 || response.type === "opaque") return response;
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy));
        return response;
      });
    })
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
