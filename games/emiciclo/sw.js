/* ===== EMICICLO · Offline Service Worker ===== */
const CACHE_PREFIX = "emiciclo-";
const CACHE_NAME = `${CACHE_PREFIX}__BUILD_ID__`;

const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./manifest.json",
  "./src/data/snapshot.js",
  "./src/engine/model.js",
  "./src/engine/coalition.js",
  "./src/engine/vote-sim.js",
  "./src/engine/live-sync.js",
  "./src/ui/hemicycle.js",
  "./src/ui/panels.js",
  "./src/audio.js",
  "./src/storage.js",
  "./src/main.js",
  "./icons/icon-192.svg",
  "./icons/icon-512.svg"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        ASSETS.map((url) =>
          cache.add(new Request(url, { cache: "reload" })).catch((err) => {
            console.warn("emiciclo SW skipped:", url, err);
          })
        )
      )
    )
  );
});

self.addEventListener("activate", (event) => {
  self.clients.claim();
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    )
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((res) => {
          if (res && res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
          }
          return res;
        })
        .catch(() => caches.match("./index.html"));
    })
  );
});
