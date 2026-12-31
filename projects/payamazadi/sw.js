// versioning:start
const __VERSIONED_APP_ID = "payamazadi-mesh-p2p";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["payamazadi-pwa-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["payamazadi-mesh-p2p-"];
// versioning:end

/* ===================================================
   Payamazadi — Service Worker
   Network-first per la shell con fallback alla copia
   precache; nessuna richiesta cross-origin viene intercettata.
   Messaggi e identità restano in IndexedDB.
   =================================================== */
const CACHE = __VERSIONED_CACHE_NAME;
const TURNTABLE = Array.from(
  { length: 24 },
  (_, i) => `./assets/payam/turntable/payam-${String(i).padStart(2, '0')}.webp`
);
const ASSETS = [
  './',
  './index.html',
  './css/app.css',
  './manifest.webmanifest',
  './icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/og-image.png',
  './assets/payam/girih.svg',
  './assets/payam/hero.webp',
  './assets/payam/og.webp',
  './assets/payam/state-idle.webp',
  './assets/payam/state-seeking.webp',
  './assets/payam/state-connected.webp',
  './assets/payam/state-error.webp',
  ...TURNTABLE,
  './models3d/payamazadi.glb',
  '../_shared/tokens.css',
  '../_shared/base.css',
  '../_shared/shell.css',
  '../_shared/shell.js',
  './js/app.js',
  './js/config.js',
  './js/crypto.js',
  './js/i18n.js',
  './js/glass.js',
  './js/stage.js',
  './js/qr.js',
  './js/protocol.js',
  './js/router.js',
  './js/sync.js',
  './js/storage.js',
  './js/link.js',
  './js/transport-broadcast.js',
  './js/transport-rtc.js',
  './js/transport-peer.js',
  './js/network.js',
  './vendor/peerjs.min.js',
  './vendor/qrcode-generator.js',
  './vendor/jsQR.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((k) => k !== CACHE && k.startsWith(`${__VERSIONED_APP_ID}--`))
          .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(async () => (await caches.match('./index.html')) || (await caches.match(req)) || Response.error())
    );
    return;
  }

  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(async () => {
        const hit = await caches.match(req);
        if (hit) return hit;
        if (req.destination === 'document') {
          const fallback = await caches.match('./index.html');
          if (fallback) return fallback;
        }
        return Response.error();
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
