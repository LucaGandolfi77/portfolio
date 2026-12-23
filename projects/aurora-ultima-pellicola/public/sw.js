// versioning:start
const __VERSIONED_APP_ID = "aurora-ultima-pellicola";
const __VERSIONED_APP_VERSION = "0.5.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["aurora-ultima-pellicola-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["aurora-ultima-pellicola-"];
// versioning:end

/* AURORA — L'ultima pellicola — offline service worker.
   Precaches the shell and the hashed Vite assets discovered from index.html,
   then caches same-origin assets on first use. */
const CACHE = __VERSIONED_CACHE_NAME;
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg", "./icons/apple-touch-icon.png", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png"];
/* Asset leggeri per l'offline immediato; i pesanti (kit GLB e fondali) si
   scaldano in background su richiesta del client dopo il primo idle, o al
   primo uso, così la prima visita mobile non blocca l'install del SW. */
const LIGHT_ASSETS = [
  "./art/env-cabina.webp",
  "./art/env-paese.webp",
  "./art/env-biglietto.webp",
  "./art/env-brucia.webp",
  "./art/env-luce.webp",
  "./art/floor-wood-detail.webp",
  "./art/floor-wood-normal.webp",
  "./art/floor-wood-rough.webp",
  "./art/floor-carpet-detail.webp",
  "./art/floor-carpet-normal.webp",
  "./art/floor-carpet-rough.webp",
  "./art/floor-cobble-detail.webp",
  "./art/floor-cobble-normal.webp",
  "./art/floor-cobble-rough.webp"
];
const HEAVY_ASSETS = [
  "./models/kit-aurora.glb",
  "./art/backdrop-cabina.webp",
  "./art/backdrop-paese.webp",
  "./art/backdrop-biglietto.webp",
  "./art/backdrop-brucia.webp",
  "./art/backdrop-luce.webp",
  "./art/orm-metal.webp",
  "./art/orm-wood.webp",
  "./art/orm-velvet.webp",
  "./art/orm-leather.webp",
  "./art/decal-poster-aurora.webp",
  "./art/decal-poster-ultimo.webp",
  "./art/decal-poster-pellicola.webp",
  "./art/decal-board-bacheca.webp",
  "./art/decal-sign-biglietti.webp",
  "./art/decal-label-aurora.webp",
  "./art/decal-ticket.webp",
  "./art/decal-sheet-music.webp",
  "./art/decal-clock-face.webp",
  "./art/decal-projector-plate.webp",
  "./art/decal-grime.webp"
];

async function warmHeavy() {
  const cache = await caches.open(CACHE);
  await Promise.allSettled(
    HEAVY_ASSETS.map(async (asset) => {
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
  if (event.data && event.data.type === "warm-heavy" && typeof event.waitUntil === "function") {
    event.waitUntil(warmHeavy());
  }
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
