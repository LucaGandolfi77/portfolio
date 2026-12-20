// versioning:start
const __VERSIONED_APP_ID = "bouncer-blitz";
const __VERSIONED_APP_VERSION = "7.0.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = [];
const __VERSIONED_LEGACY_PREFIXES = ["bouncer-blitz-"];
// versioning:end

// Bouncer Blitz offline service worker (v6.0.0: Seamless realistic Blender characters + 3-tier adaptive Low/Medium/High graphics).
const PREFIX = 'bouncer-blitz-';
const CACHE = __VERSIONED_CACHE_NAME;

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './js/main.js',
  './js/config.js',
  './js/balance.js',
  './js/quality.js',
  './js/assets.js',
  './js/audio.js',
  './js/world.js',
  './js/pools.js',
  './js/entities.js',
  './js/input.js',
  './js/renderer.js',
  './js/renderer3d.js',
  './js/game.js',
  '../_vendor/three.module.js',
  '../_vendor/three-addons/GLTFLoader.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/icon.svg',
  './assets/player_bat.png',
  './assets/player_katana.png',
  './assets/player.png',
  './assets/bouncer_classic.png',
  './assets/bouncer_enforcer.png',
  './assets/bouncer_master.png',
  './assets/bouncer_vip.png',
  './assets/bouncer_tracksuit.png',
  './assets/bouncer_chef.png',
  './assets/bouncer_biker.png',
  './assets/bouncer_samurai.png',
  './assets/bouncer_titan.png',
  './assets/bouncer_boss.png',
  './assets/pickups.png',
  './assets/prop_bollard.png',
  './assets/prop_crate.png',
  './assets/prop_barrel.png',
  './assets/prop_table.png',
  './assets/prop_planter.png',
  './assets/prop_velvet_h.png',
  './assets/prop_velvet_v.png',
  './assets/prop_van_h.png',
  './assets/prop_van_v.png',
  './models/player.glb',
  './models/bouncer_classic.glb',
  './models/bouncer_enforcer.glb',
  './models/bouncer_master.glb',
  './models/bouncer_vip.glb',
  './models/bouncer_tracksuit.glb',
  './models/bouncer_chef.glb',
  './models/bouncer_biker.glb',
  './models/bouncer_samurai.glb',
  './models/bouncer_titan.glb',
  './models/bouncer_boss.glb',
  './models/prop_bollard.glb',
  './models/prop_crate.glb',
  './models/prop_barrel.glb',
  './models/prop_table.glb',
  './models/prop_planter.glb',
  './models/prop_velvet.glb',
  './models/prop_van.glb',
  './models/pickup_medkit.glb',
  './models/pickup_overdrive.glb',
  './models/pickup_piercing.glb',
  './models/pickup_speed.glb',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => {
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return new Response('Offline', { status: 503, statusText: 'Offline' });
        });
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
