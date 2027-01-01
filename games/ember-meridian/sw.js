// versioning:start
const __VERSIONED_APP_ID = "ember-meridian";
const __VERSIONED_APP_VERSION = "0.8.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["darkorbit-reborn-"];
// versioning:end

const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './src/data.js',
  './src/i18n.js',
  './src/texts.js',
  './src/ai.js',
  './src/encounters.js',
  './src/bosses.js',
  './src/engine.js',
  './src/command.js',
  './src/story.js',
  './src/campaign.js',
  './src/mods.js',
  './src/music.js',
  './src/fx.js',
  './src/backdrop.js',
  './src/flat.js',
  './src/scenery.js',
  './src/shatter.js',
  './src/weapons.js',
  './src/actions.js',
  './src/icons.js',
  './src/renderer.js',
  './src/audio.js',
  './src/panels.js',
  './src/minimap.js',
  './src/ui.js',
  './src/windows.js',
  './src/test.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  '../../top_buttons.js',
  '../_kit/a11y.css',
  '../_vendor/three.module.js',
  '../_vendor/three-addons/GLTFLoader.js',
  '../_vendor/three-addons/SkeletonUtils.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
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

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((r) => {
          const copy = r.clone();
          caches.open(CACHE).then((c) => c.put(event.request, copy));
          return r;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then((hit) => hit || fetch(event.request).then((res) => {
      if (res && res.ok && event.request.url.startsWith(self.location.origin)) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(event.request, copy));
      }
      return res;
    }))
  );
});
