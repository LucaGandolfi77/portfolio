// versioning:start
const __VERSIONED_APP_ID = "csi-fidenza";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["csi-fidenza-pwa-v2"];
const __VERSIONED_LEGACY_PREFIXES = ["csi-fidenza-pwa-"];
// versioning:end

// Voci di Nebbia — cache offline.
// Rete prima, cache come riserva: un aggiornamento del gioco non resta mai
// bloccato dietro una copia vecchia. Si cancellano solo le cache di QUESTO gioco
// (altre PWA condividono l'origine).
const CACHE = __VERSIONED_CACHE_NAME;
const ASSETS = [
  './index.html',
  './manifest.webmanifest',
  './css/game.css',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './js/main.js',
  './js/strings.js',
  './js/audio.js',
  './js/looks.js',
  './js/ui/dom.js',
  './js/ui/lab.js',
  './js/render/world.js',
  './vendor/meshopt_decoder.module.js',
  './js/engine/run.js',
  './js/engine/campaign.js',
  './js/engine/save.js',
  './js/cases/index.js',
  './js/cases/endings.js',
  './js/cases/case1-forma.js',
  './js/cases/case2-lettere.js',
  './js/cases/case3-fienile.js',
  './js/cases/case4-nebbia.js',
  './assets/models/people_team.glb',
  './assets/models/people_forma.glb',
  './assets/models/people_lettere.glb',
  './assets/models/people_fienile.glb',
  './assets/models/people_nebbia.glb',
  './assets/models/scene_latteria.glb',
  './assets/models/scene_piazza.glb',
  './assets/models/scene_corte.glb',
  './assets/models/scene_emilia.glb',
  '../../top_buttons.js',
  '../_kit/a11y.css',
  '../_kit/i18n.js',
  '../_kit/storage.js',
  '../_kit/progression.js',
  '../_kit/meta-layer.js',
  '../_vendor/three.module.js',
  '../_vendor/three-addons/GLTFLoader.js',
  '../_vendor/three-addons/BufferGeometryUtils.js',
  '../miraggio-pass/js/bridge.js'
];
self.addEventListener('install', (event) => {
  // un file mancante non deve impedire l'installazione
  event.waitUntil(caches.open(CACHE).then((c) => Promise.all(ASSETS.map((a) => c.add(a).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;
  event.respondWith(
    fetch(req).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return r;
    }).catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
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
