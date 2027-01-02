// versioning:start
const __VERSIONED_APP_ID = "king-shot-pwa";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["king-shot-pwa-v6"];
const __VERSIONED_LEGACY_PREFIXES = ["king-shot-pwa-"];
// versioning:end

const CACHE_NAME = __VERSIONED_CACHE_NAME;
const CACHE_PREFIX = 'king-shot-pwa-';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  '../shared/arcade.js',
  './src/config.js',
  './src/rng.js',
  './src/content.js',
  './src/storage.js',
  './src/sim.js',
  './src/audio.js',
  './src/render.js',
  './src/ui.js',
  './src/main.js',
  './src/actors.js',
  './src/assets.js',
  './src/materials.js',
  './src/post.js',
  './src/render2d.js',
  './src/stage.js',
  './vendor/three.js',
  './models/bat.glb',
  './models/bow.glb',
  './models/brute.glb',
  './models/castle.glb',
  './models/guard.glb',
  './models/imp.glb',
  './models/king.glb',
  './models/props.glb',
  './models/scene_forest.glb',
  './models/scene_neon.glb',
  './models/scene_ocean.glb',
  './models/scene_royal.glb',
  './models/slime.glb',
  './models/warlord.glb',
  './textures/characters_normal.webp',
  './textures/forest_color.webp',
  './textures/forest_normal.webp',
  './textures/neon_color.webp',
  './textures/neon_normal.webp',
  './textures/ocean_color.webp',
  './textures/ocean_normal.webp',
  './textures/royal_color.webp',
  './textures/royal_normal.webp',
  './textures/stone_color.webp',
  './textures/stone_normal.webp',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const copy = response.clone();
    caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(() =>
        caches.match('./index.html').then((response) => response || caches.match('./'))
      )
    );
    return;
  }

  event.respondWith(cacheFirst(event.request).catch(() => caches.match(event.request)));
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
