// versioning:start
const __VERSIONED_APP_ID = "punto-linea";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["punto-linea-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["punto-linea-"];
// versioning:end

/* PUNTO · LINEA — L'ultima voce: offline service worker.
   Precaches the shell, sound is fully procedural (no audio files), and the
   heavy diorama kit + window vistas are warmed in background after first idle. */
const CACHE = __VERSIONED_CACHE_NAME;
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg", "./icons/apple-touch-icon.png", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png"];
const LIGHT_ASSETS = [
  "./art/backdrop-title.webp",
  "./art/env-sereno.webp",
  "./art/env-notte.webp",
  "./art/env-tempesta.webp",
  "./art/env-alba.webp"
];
const MOBILE_HEAVY_ASSETS = [
  "./models/kit-punto-linea.glb",
  "./art/backdrop-notte1-sm.webp",
  "./art/backdrop-notte2-sm.webp",
  "./art/backdrop-notte3-sm.webp",
  "./art/backdrop-notte4-sm.webp",
  "./art/backdrop-notte5-sm.webp"
];
const HEAVY_ASSETS = [
  "./models/kit-punto-linea.glb",
  "./art/backdrop-notte1.webp",
  "./art/backdrop-notte2.webp",
  "./art/backdrop-notte3.webp",
  "./art/backdrop-notte4.webp",
  "./art/backdrop-notte5.webp"
];

async function warmHeavy(small = false) {
  const cache = await caches.open(CACHE);
  const list = small ? MOBILE_HEAVY_ASSETS : HEAVY_ASSETS;
  await Promise.allSettled(
    list.map(async (asset) => {
      if (await cache.match(asset, { ignoreVary: true })) return;
      try {
        const response = await fetch(asset, { cache: "force-cache" });
        if (response && response.ok) await cache.put(asset, response);
      } catch {
        /* si riproverà al prossimo uso o alla prossima visita */
      }
    })
  );
}

self.addEventListener("message", (event) => {
  if (!event.data || typeof event.waitUntil !== "function") return;
  if (event.data.type === "warm-heavy") event.waitUntil(warmHeavy(Boolean(event.data.small)));
});

async function precache() {
  const cache = await caches.open(CACHE);
  await cache.addAll(SHELL);
  try {
    const response = await fetch("./index.html", { cache: "reload" });
    const html = await response.text();
    await cache.put("./index.html", new Response(html, { headers: response.headers }));
    const assets = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((m) => m[1]);
    await Promise.allSettled([...new Set(assets)].map((asset) => cache.add(asset)));
    await Promise.allSettled(LIGHT_ASSETS.map((asset) => cache.add(asset)));
  } catch {
    /* the shell still works; assets will be cached on first controlled fetch */
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

function withCors(response) {
  const headers = new Headers(response.headers);
  headers.set("Access-Control-Allow-Origin", "*");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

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
            .match(request, { ignoreVary: true })
            .then((cached) => cached || caches.match("./index.html", { ignoreVary: true }))
        )
    );
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreVary: true }).then((cached) => {
      if (cached) return withCors(cached);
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
