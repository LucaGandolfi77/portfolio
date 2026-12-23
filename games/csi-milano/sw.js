// versioning:start
const __VERSIONED_APP_ID = "csi-milano";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["csi-milano-pwa-v2"];
const __VERSIONED_LEGACY_PREFIXES = ["csi-milano-pwa-"];
// versioning:end

// Nebbia e Reperti service worker. __BUILD_ID__ becomes the commit SHA at deploy (scripts/build-site.mjs).
// Every PWA of the portfolio shares one origin, so only this app's own caches are ever removed (see below).
// The ASSETS list is generated: node tools/sw-assets.mjs
const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './', './index.html', './styles.css', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './art/title.webp',
  '../_kit/a11y.css', '../_kit/meta-layer.js', '../_kit/storage.js', '../_kit/progression.js',
  '../miraggio-pass/js/bridge.js', './js/audio.js', './js/engine.js', './js/lab-ui.js',
  './js/labs.js', './js/main.js', './js/save.js', './js/scene2d.js',
  './js/scene3d.js', './js/strings.js', './js/validator.js', './js/cases/brera.js',
  './js/cases/epilogue.js', './js/cases/index.js', './js/cases/isola.js', './js/cases/ripa.js',
  './js/cases/studi.js', '../_vendor/three.module.js', '../_vendor/three-addons/GLTFLoader.js', '../_vendor/three-addons/BufferGeometryUtils.js',
  './models/c_basile.glb', './models/c_bassi.glb', './models/c_brivio.glb', './models/c_bruno.glb',
  './models/c_colombo.glb', './models/c_dario.glb', './models/c_elisa.glb', './models/c_gemma.glb',
  './models/c_greta.glb', './models/c_ilenia.glb', './models/c_livia.glb', './models/c_lucia.glb',
  './models/c_matteo.glb', './models/c_ottavio.glb', './models/c_sangalli.glb', './models/c_sergio.glb',
  './models/c_sormani.glb', './models/c_valtorta.glb', './models/c_ziliani.glb', './models/scene_brera.glb',
  './models/scene_isola.glb', './models/scene_ripa.glb', './models/scene_studi.glb', './art/portraits/c_basile.webp',
  './art/portraits/c_bassi.webp', './art/portraits/c_brivio.webp', './art/portraits/c_bruno.webp', './art/portraits/c_colombo.webp',
  './art/portraits/c_dario.webp', './art/portraits/c_elisa.webp', './art/portraits/c_gemma.webp', './art/portraits/c_greta.webp',
  './art/portraits/c_ilenia.webp', './art/portraits/c_livia.webp', './art/portraits/c_lucia.webp', './art/portraits/c_matteo.webp',
  './art/portraits/c_ottavio.webp', './art/portraits/c_sangalli.webp', './art/portraits/c_sergio.webp', './art/portraits/c_sormani.webp',
  './art/portraits/c_valtorta.webp', './art/portraits/c_ziliani.webp'
];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).then((r) => {
      const copy = r.clone(); caches.open(CACHE).then((c) => c.put(event.request, copy)); return r;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  event.respondWith(caches.match(event.request).then((hit) => hit || fetch(event.request)));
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
