// versioning:start
const __VERSIONED_APP_ID = "p2p-walkie-talkie";
const __VERSIONED_APP_VERSION = "0.2.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["pf-walkie-shell-v1"];
const __VERSIONED_LEGACY_PREFIXES = ["pf-walkie-shell-"];
// versioning:end

const CACHE = __VERSIONED_CACHE_NAME;
const TURNTABLE = Array.from({ length: 24 }, (_, i) => `./assets/walkie/turntable/walkie-${String(i).padStart(2, '0')}.webp`);
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './icon.svg',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png',
  '../_shared/tokens.css', '../_shared/base.css', '../_shared/shell.css', '../_shared/shell.js',
  './css/app.css',
  './js/config.js', './js/i18n.js', './js/storage.js', './js/glass.js',
  './js/audio.js', './js/network.js', './js/ui.js', './js/stage.js', './js/main.js',
  './models3d/walkietalkie.glb',
  './assets/walkie/hero.webp', './assets/walkie/state-listening.webp',
  './assets/walkie/state-tx.webp', './assets/walkie/state-rx.webp',
  ...TURNTABLE,
  './vendor/peerjs.min.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.indexOf('pf-walkie-') === 0 && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  // PeerJS signaling, TURN and other origins are never intercepted.
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(r => {
      if (r && r.ok) {
        const c = r.clone();
        caches.open(CACHE).then(x => x.put(req, c));
      }
      return r;
    }).catch(async () => (await caches.match('./index.html')) || (await caches.match(req))));
    return;
  }
  // Network-first keeps HTML, JS and CSS in sync after a deploy; the
  // precached copy is only the offline fallback.
  e.respondWith(fetch(req).then(r => {
    if (r && r.ok) {
      const c = r.clone();
      caches.open(CACHE).then(x => x.put(req, c));
    }
    return r;
  }).catch(async () => (await caches.match(req)) || Response.error()));
});

// versioning:cleanup
self.addEventListener('activate', (event) => {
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
