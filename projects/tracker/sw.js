// versioning:start
const __VERSIONED_APP_ID = "ar-tracker";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["pf-tracker-shell-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["pf-tracker-shell-"];
// versioning:end

/* Camera Tracker — service worker con scope dedicato */

"use strict";

const CACHE = __VERSIONED_CACHE_NAME;

const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './css/liquid.css',
  './manifest.webmanifest',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './js/config.js',
  './js/i18n.js',
  './js/loader.js',
  './js/camera.js',
  './js/ai.js',
  './js/filters.js',
  './js/gallery.js',
  './js/subtitles.js',
  './js/ui.js',
  './js/main.js',
  './js/mediapipe.js',
  './js/ar.js',
  './js/barcode.js',
  './js/recorder.js',
  './js/photo-tools.js',
  './js/voice.js',
  '../vision-lab/js/vendor/mediapipe/vision_bundle.js',
  '../../assets/js/face_tracker.js',
  '../../assets/js/ai_tracker.js',
  '../../assets/js/hand_tracker.js',
  '../../top_buttons.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => Promise.allSettled(ASSETS.map(url =>
        cache.add(url).catch(err => console.warn('[Tracker] asset non cachato:', url, err && err.message))
      )))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('pf-tracker-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isKnownCdn(url) {
  return url.hostname.indexOf('jsdelivr.net') !== -1 ||
    url.hostname.indexOf('unpkg.com') !== -1;
}

function isOurAsset(url) {
  if (url.origin !== self.location.origin) return isKnownCdn(url);
  return url.pathname.indexOf('/projects/tracker/') !== -1 ||
    url.pathname.indexOf('/projects/vision-lab/js/vendor/mediapipe/') !== -1 ||
    url.pathname.indexOf('/projects/vision-lab/model/') !== -1 ||
    url.pathname.indexOf('/assets/js/face_tracker') !== -1 ||
    url.pathname.indexOf('/assets/js/ai_tracker') !== -1 ||
    url.pathname.indexOf('/assets/js/hand_tracker') !== -1 ||
    /\/top_buttons\.js$/.test(url.pathname);
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (!isOurAsset(url)) return;

  if (request.mode === 'navigate' || request.destination === 'document') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE).then(c => c.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request)
          .then(hit => hit || caches.match('./index.html'))
          .then(hit => hit || Response.error()))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      const network = fetch(request).then(response => {
        if (response && (response.status === 200 || response.type === 'opaque')) {
          const copy = response.clone();
          caches.open(CACHE).then(c => c.put(request, copy));
        }
        return response;
      }).catch(() => null);
      if (cached) { network.catch(() => {}); return cached; }
      return network.then(r => r || new Response('', { status: 504, statusText: 'Offline' }));
    })
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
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
