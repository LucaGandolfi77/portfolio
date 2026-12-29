// versioning:start
const __VERSIONED_APP_ID = "warship";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["warship-pwa-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["warship-pwa-"];
// versioning:end

/* Service Worker — Warship Battle */
const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = ['./', './index.html', './manifest.webmanifest', './style.css', './main.js', './battle.js', './sea.js', '../_kit/audio.js', './view.js',
  '../_vendor/three.module.js', '../_vendor/three-addons/GLTFLoader.js',
  '../_vendor/three-addons/BufferGeometryUtils.js', '../weight-guesser/fonts/oswald.woff2',
  '../../assets/favicon.svg', '../../assets/icon-192.png', '../../assets/icon-512.png', '../../assets/icon-512-maskable.png',
  ...['lampo','titan','orion','rocket','raider','fortress','flagship','normal','fast','heavy','sniper','beacon','reef'].map(id => './models/' + id + '.glb')];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('warship-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(CACHE).then(async c => await c.match(e.request) || fetch(e.request)));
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
