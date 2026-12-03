// versioning:start
const __VERSIONED_APP_ID = "mustang-pwa";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["mustang-pwa-v3"];
const __VERSIONED_LEGACY_PREFIXES = ["mustang-pwa-"];
// versioning:end

/* ===== Mustang PWA Service Worker ===== */
const CACHE_NAME = __VERSIONED_CACHE_NAME;
const ASSETS = [
    "./", "./index.html", "./styles.css", "./manifest.json",
    "./src/data.js", "./src/audio.js", "./src/sprites.js", "./src/art.js",
    "./art/units.png", "./art/terrain.png", "./src/game.js",
    "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png",
    "./icons/icon-maskable-192.png", "./icons/icon-maskable-512.png",
    "./icons/icon-192.svg", "./icons/icon-512.svg",
];

// Install: cache all assets
self.addEventListener("install", (event) => {
    self.skipWaiting();
    event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
});

// Fetch: serve from cache first, fallback to network
self.addEventListener("fetch", (event) => {
    if (event.request.method !== "GET") return;
    const url = new URL(event.request.url);
    if (url.origin !== self.location.origin) return;
    event.respondWith(
        caches.match(event.request).then((response) => response || fetch(event.request))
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
