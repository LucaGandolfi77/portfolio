// versioning:start
const __VERSIONED_APP_ID = "fashion-detector";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["pf-fashion-detect-shell-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["pf-fashion-detect-shell-"];
// versioning:end

/* Fashion Detect — Atelier Prism offline app shell + Blender assets + local Three.js */
"use strict";

const CACHE = __VERSIONED_CACHE_NAME;
const TURNTABLE = Array.from({ length: 36 }, (_, i) => `./assets/fashion/turntable/fashion-${String(i).padStart(2, '0')}.webp`);
const PRODUCTS = ['sneakers', 'boots', 'dress', 'jeans', 'jacket', 'heels'].map((id) => `./assets/fashion/products/${id}.webp`);

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/og-image.png',
  '../_shared/tokens.css',
  '../_shared/base.css',
  '../_shared/shell.css',
  '../_shared/shell.js',
  './css/app.css',
  './fonts/inter-latin.woff2',
  './fonts/cormorant-garamond-latin.woff2',
  './js/config.js',
  './js/i18n.js',
  './js/storage.js',
  './js/labels.js',
  './js/palette.js',
  './js/vision.js',
  './js/vision-worker.js',
  './js/stage.js',
  './js/viewer3d.js',
  './js/glass.js',
  './js/ui.js',
  './js/main.js',
  './vendor/three.module.js',
  './vendor/three-addons/GLTFLoader.js',
  './vendor/three-addons/BufferGeometryUtils.js',
  './models3d/fashion-prism.glb',
  './assets/fashion/hero.webp',
  './assets/fashion/og.webp',
  './assets/fashion/icon-source.png',
  './assets/fashion/state-idle.webp',
  './assets/fashion/state-scanning.webp',
  './assets/fashion/state-analyzing.webp',
  './assets/fashion/state-result.webp',
  './assets/fashion/state-error.webp',
  './assets/fashion/detail-form.webp',
  './assets/fashion/detail-swatches.webp',
  './assets/fashion/detail-focus.webp',
  ...PRODUCTS,
  ...TURNTABLE
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Cross-origin CDN/runtime/model and remote thumbnails stay network-only (they use the browser cache).
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE).then(cache => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match('./index.html')) || Response.error())
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(hit => hit || fetch(request).then(response => {
      if (response && response.status === 200) {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(request, copy)).catch(() => {});
      }
      return response;
    }))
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
