// versioning:start
const __VERSIONED_APP_ID = "rally-beans";
const __VERSIONED_APP_VERSION = "1.0.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["rally-beans-"];
// versioning:end

// Rally Beans service worker. __BUILD_ID__ becomes the commit SHA at deploy (scripts/build-site.mjs);
// only caches with our own prefix are removed, because every PWA of the portfolio shares one origin.
// The pose model and the MediaPipe wasm live in other folders of the site: requests made by this
// page go through this worker too, so they are cached on first use (cache-first, they never change).
const PREFIX = 'rally-beans-';
const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './', './index.html', './styles.css', '../_kit/a11y.css', './manifest.webmanifest',
  './js/main.js', './js/camera.js', './js/tracker.js', './js/overlay.js', './js/strings.js',
  './js/session.js', './js/swing.js', './js/calibration.js', './js/body.js', './js/filters.js', './js/fallback-input.js', './js/marathon.js', './js/match.js', './js/rules.js', './js/ai.js', './js/physics.js', './js/world.js',
  '../_kit/pwa.js', '../_vendor/three.module.js', '../_vendor/three-addons/GLTFLoader.js', '../_vendor/three-addons/BufferGeometryUtils.js',
  './js/assets.js', './js/court-meta.js', './js/progress.js', './js/sound.js', './js/party.js', './js/wardrobe.js', './models/gear.glb', './js/difficulty.js', './js/tutorial.js', '../_kit/audio.js', './js/tour.js', './js/daily.js', './js/training.js',
  '../_kit/storage.js', '../_kit/campaign.js', '../_kit/progression.js', '../_kit/core.js',
  './models/bean.glb', './models/court-hard.glb', './models/court-clay.glb', './models/court-beach.glb', './models/court-neon.glb', './models/court-chalet.glb', './models/court-moon.glb',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'
];
const HEAVY = /\.(wasm|task|glb|tflite)(\?|$)/;
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.startsWith(PREFIX)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((r) => {
      const copy = r.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  if (HEAVY.test(e.request.url)) { // big and immutable: cache first, never re-download in the background
    e.respondWith(caches.open(CACHE).then((c) => c.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
      if (r.ok) c.put(e.request, r.clone());
      return r;
    }))));
    return;
  }
  // Stale-while-revalidate for the rest: instant from the cache, refreshed in the background.
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request).then((hit) => {
    const fresh = fetch(e.request).then((r) => {
      if (r.ok) c.put(e.request, r.clone());
      return r;
    }).catch(() => hit);
    return hit || fresh;
  })));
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
