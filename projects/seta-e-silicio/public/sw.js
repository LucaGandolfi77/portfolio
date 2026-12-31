// versioning:start
const __VERSIONED_APP_ID = "seta-e-silicio";
const __VERSIONED_APP_VERSION = "0.4.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["seta-e-silicio-v2"];
const __VERSIONED_LEGACY_PREFIXES = ["seta-e-silicio-"];
// versioning:end

/* SETA E SILICIO — offline service worker.
   Precaches the shell and the hashed Vite assets discovered from index.html,
   then caches same-origin assets on first use. */
const CACHE = __VERSIONED_CACHE_NAME;
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg", "./icons/apple-touch-icon.png", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png"];
/* Asset leggeri per l'offline immediato; i pesanti (kit GLB e fondali) si
   scaldano in background su richiesta del client dopo il primo idle, o al
   primo uso, così la prima visita mobile non blocca l'install del SW. */
const LIGHT_ASSETS = [
  "./art/env-alba.webp",
  "./art/env-piazza.webp",
  "./art/env-giardino.webp",
  "./art/env-pioggia.webp",
  "./art/env-lanterne.webp",
  "./art/ground-detail.webp",
  "./art/ground-normal.webp"
];
const HEAVY_ASSETS = [
  "./light/alba.json",
  "./light/alba-ground.webp",
  "./light/alba-volume.webp",
  "./light/piazza.json",
  "./light/piazza-ground.webp",
  "./light/piazza-volume.webp",
  "./light/giardino.json",
  "./light/giardino-ground.webp",
  "./light/giardino-volume.webp",
  "./light/pioggia.json",
  "./light/pioggia-ground.webp",
  "./light/pioggia-volume.webp",
  "./light/lanterne.json",
  "./light/lanterne-ground.webp",
  "./light/lanterne-volume.webp",
  "./models/kit-suzhou.glb",
  "./models/people/mei.glb",
  "./models/people/nainai.glb",
  "./models/people/hao7.glb",
  "./models/people/chen.glb",
  "./models/people/feng.glb",
  "./models/people/shen.glb",
  "./models/people/zhou.glb",
  "./models/people/lin.glb",
  "./models/people/bo.glb",
  "./models/people/jia.glb",
  "./models/people/rui.glb",
  "./art/backdrop-alba.webp",
  "./art/backdrop-piazza.webp",
  "./art/backdrop-giardino.webp",
  "./art/backdrop-pioggia.webp",
  "./art/backdrop-lanterne.webp"
];

/* I moduli caricati a richiesta (mondo 3D, Three.js, persone…) non compaiono in
   index.html: si seguono i nomi scritti dentro i moduli già in cache. */
async function lazyModules(cache) {
  const found = new Set();
  const queue = (await cache.keys()).map((request) => request.url).filter((url) => /\/assets\/[^/]+\.js$/.test(url));
  while (queue.length) {
    const url = queue.pop();
    if (found.has(url)) continue;
    found.add(url);
    try {
      const response = (await cache.match(url, { ignoreVary: true })) || (await fetch(url));
      if (!response.ok) continue;
      if (!(await cache.match(url, { ignoreVary: true }))) await cache.put(url, response.clone());
      const text = await response.text();
      for (const [, name] of text.matchAll(/["'`](?:\.\/|assets\/|\.\/assets\/)([\w.-]+-[\w-]{8}\.js)["'`]/g)) {
        queue.push(new URL(name, url).href);
      }
    } catch {
      /* si riproverà alla prossima visita */
    }
  }
}

async function warmHeavy() {
  const cache = await caches.open(CACHE);
  await lazyModules(cache);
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
