// versioning:start
const __VERSIONED_APP_ID = "giardino-ore-fredde";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["giardino-ore-fredde-v2"];
const __VERSIONED_LEGACY_PREFIXES = ["giardino-ore-fredde-"];
// versioning:end

/* IL GIARDINO DELLE ORE FREDDE — offline service worker.
   Precaches the shell and the hashed Vite assets discovered from index.html,
   then caches same-origin assets on first use. */
const CACHE = __VERSIONED_CACHE_NAME;
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg", "./icons/apple-touch-icon.png", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png"];
/* Asset leggeri per l'offline immediato; i pesanti (kit GLB e fondali) si
   scaldano in background su richiesta del client dopo il primo idle, o al
   primo uso, così la prima visita mobile non blocca l'install del SW. */
const LIGHT_ASSETS = [
  "./art/env-ultimaEstate.webp",
  "./art/env-vendemmiaApi.webp",
  "./art/env-oraFredda.webp",
  "./art/env-primaGelata.webp",
  "./art/env-disgelo.webp",
  "./art/ground-detail.webp",
  "./art/ground-normal.webp"
];
const MOBILE_HEAVY_ASSETS = [
  "./models/kit-giardino-ore-fredde.glb",
  "./art/backdrop-ultimaEstate-sm.webp",
  "./art/backdrop-vendemmiaApi-sm.webp",
  "./art/backdrop-oraFredda-sm.webp",
  "./art/backdrop-primaGelata-sm.webp",
  "./art/backdrop-disgelo-sm.webp"
];
const HEAVY_ASSETS = [
  "./models/kit-giardino-ore-fredde.glb",
  "./art/backdrop-ultimaEstate.webp",
  "./art/backdrop-vendemmiaApi.webp",
  "./art/backdrop-oraFredda.webp",
  "./art/backdrop-primaGelata.webp",
  "./art/backdrop-disgelo.webp"
];
/* Edizione manga: scaricata solo se il giocatore sceglie la modalità manga. */
const MANGA_CHARACTERS = ["nella", "sami", "rosa", "mira", "teo"];
const MANGA_ASSETS = [
  "./manga/manifest.json",
  "./manga/plate-title.webp",
  "./manga/plate-ultimaEstate.webp",
  "./manga/plate-vendemmiaApi.webp",
  "./manga/plate-oraFredda.webp",
  "./manga/plate-primaGelata.webp",
  "./manga/plate-disgelo.webp",
  "./manga/plate-insert-tazze.webp",
  "./manga/plate-insert-semi.webp",
  "./manga/plate-insert-arnie.webp",
  "./manga/plate-insert-gelo.webp",
  "./manga/plate-ending-open.webp",
  "./manga/plate-ending-rest.webp",
  "./manga/plate-ending-sown.webp",
  ...MANGA_CHARACTERS.flatMap((id) => ["./manga/sprites/sprite-" + id + "-neutral.webp", "./manga/sprites/sprite-" + id + "-warm.webp"])
];

async function warmManga() {
  const cache = await caches.open(CACHE);
  await Promise.allSettled(
    MANGA_ASSETS.map(async (asset) => {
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
  if (event.data.type === "warm-manga") event.waitUntil(warmManga());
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
