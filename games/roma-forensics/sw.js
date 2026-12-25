// versioning:start
const __VERSIONED_APP_ID = "roma-forensics";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end

// Fuori Campo service worker. __BUILD_ID__ becomes the commit SHA at deploy (scripts/build-site.mjs).
// Every PWA of the portfolio shares one origin, so only this app's own caches are ever removed (see below).
// The ASSETS list is generated: node tools/sw-assets.mjs
const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './', './index.html', './styles.css', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/icon-180.png',
  './art/key.webp', '../_kit/a11y.css', '../_kit/meta-layer.js', '../_kit/storage.js',
  '../_kit/progression.js', '../miraggio-pass/js/bridge.js', './js/audio.js', './js/daily.js',
  './js/engine.js', './js/flat.js', './js/lab.js', './js/main.js',
  './js/notes.js', './js/save.js', './js/strings.js', './js/validate.js',
  './js/world.js', './js/cases/collana.js', './js/cases/cuma.js', './js/cases/index.js',
  './js/cases/lumini.js', './js/cases/rosa.js', '../_vendor/three.module.js', '../_vendor/three-addons/GLTFLoader.js',
  '../_vendor/three-addons/BufferGeometryUtils.js', './vendor/meshopt_decoder.module.js', './models/anims.glb', './models/c_alba.glb',
  './models/c_alberighi.glb', './models/c_banti.glb', './models/c_colter.glb', './models/c_dino.glb',
  './models/c_fiore.glb', './models/c_gino.glb', './models/c_harlan.glb', './models/c_iole.glb',
  './models/c_livia.glb', './models/c_livio.glb', './models/c_malvisi.glb', './models/c_monti.glb',
  './models/c_nello.glb', './models/c_primo.glb', './models/c_quaranta.glb', './models/c_remo.glb',
  './models/c_rovere.glb', './models/c_santina.glb', './models/c_santoro.glb', './models/c_vera.glb',
  './models/props.glb', './models/set_foro.glb', './models/set_sartoria.glb', './models/set_teatro3.glb',
  './models/set_western.glb', './models/set_foro_scena.webp', './models/set_foro_servizio.webp', './models/set_sartoria_scena.webp',
  './models/set_sartoria_servizio.webp', './models/set_teatro3_scena.webp', './models/set_teatro3_servizio.webp', './models/set_western_scena.webp',
  './models/set_western_servizio.webp', './art/photo-veneto.webp', './art/portraits/alba.webp', './art/portraits/alberighi.webp',
  './art/portraits/banti.webp', './art/portraits/colter.webp', './art/portraits/dino.webp', './art/portraits/fiore.webp',
  './art/portraits/gino.webp', './art/portraits/harlan.webp', './art/portraits/iole.webp', './art/portraits/livia.webp',
  './art/portraits/livio.webp', './art/portraits/malvisi.webp', './art/portraits/monti.webp', './art/portraits/nello.webp',
  './art/portraits/primo.webp', './art/portraits/quaranta.webp', './art/portraits/remo.webp', './art/portraits/rovere.webp',
  './art/portraits/santina.webp', './art/portraits/santoro.webp', './art/portraits/vera.webp', './art/posters/collana.webp',
  './art/posters/cuma.webp', './art/posters/lumini.webp', './art/posters/rosa.webp', './art/rush/collana/s12_0.webp',
  './art/rush/collana/s12_1.webp', './art/rush/collana/s12_2.webp', './art/rush/collana/s12_3.webp', './art/rush/collana/s12_4.webp',
  './art/rush/collana/s12_5.webp', './art/rush/collana/s14_0.webp', './art/rush/collana/s14_1.webp', './art/rush/collana/s14_2.webp',
  './art/rush/collana/s14_3.webp', './art/rush/collana/s14_4.webp', './art/rush/collana/s14_5.webp', './art/rush/cuma/t2_0.webp',
  './art/rush/cuma/t2_1.webp', './art/rush/cuma/t2_2.webp', './art/rush/cuma/t2_3.webp', './art/rush/cuma/t2_4.webp',
  './art/rush/cuma/t2_5.webp', './art/rush/cuma/t3_0.webp', './art/rush/cuma/t3_1.webp', './art/rush/cuma/t3_2.webp',
  './art/rush/cuma/t3_3.webp', './art/rush/cuma/t3_4.webp', './art/rush/cuma/t3_5.webp', './art/rush/lumini/k2_0.webp',
  './art/rush/lumini/k2_1.webp', './art/rush/lumini/k2_2.webp', './art/rush/lumini/k2_3.webp', './art/rush/lumini/k2_4.webp',
  './art/rush/lumini/k2_5.webp', './art/rush/lumini/k3_0.webp', './art/rush/lumini/k3_1.webp', './art/rush/lumini/k3_2.webp',
  './art/rush/lumini/k3_3.webp', './art/rush/lumini/k3_4.webp', './art/rush/lumini/k3_5.webp', './art/rush/rosa/r28_0.webp',
  './art/rush/rosa/r28_1.webp', './art/rush/rosa/r28_2.webp', './art/rush/rosa/r28_3.webp', './art/rush/rosa/r28_4.webp',
  './art/rush/rosa/r31_0.webp', './art/rush/rosa/r31_1.webp', './art/rush/rosa/r31_2.webp', './art/rush/rosa/r31_3.webp',
  './art/rush/rosa/r31_4.webp'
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
  // the photographs used without WebGL are not downloaded up front: they are kept the first time they are needed
  event.respondWith(caches.match(event.request).then((hit) => hit || fetch(event.request).then((r) => {
    if (r.ok && /\/roma-forensics\/art\/(stills|props)\//.test(event.request.url)) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(event.request, copy)); }
    return r;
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
