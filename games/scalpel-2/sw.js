// versioning:start
const __VERSIONED_APP_ID = "scalpel-2";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["scalpel2-v2"];
const __VERSIONED_LEGACY_PREFIXES = ["scalpel2-"];
// versioning:end

// Scalpel-2 service worker.
// Strategy: network-first for code/HTML so a deployed fix reaches returning
// players immediately; cache-first for immutable generated art. Only caches
// belonging to this app are touched (the origin hosts many independent PWAs).
var CACHE_NAME = __VERSIONED_CACHE_NAME;
var CACHE_PREFIX = 'scalpel2-';

var CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './css/main.css',
  './css/menu.css',
  './css/surgery.css',
  './css/effects.css',
  './js/save.js',
  './js/data/instruments.js',
  './js/data/patients.js',
  './js/data/chapters.js',
  './js/data/procedures.js',
  './js/data/organs.js',
  './js/data/difficulty.js',
  './js/data/sounds.js',
  './js/engine/state.js',
  './js/engine/renderer.js',
  './js/engine/assets.js',
  './js/engine/scene.js',
  './js/engine/input.js',
  './js/engine/audio.js',
  './js/engine/timer.js',
  './js/engine/particles.js',
  './js/gameplay/steps.js',
  './js/gameplay/scoring.js',
  './js/gameplay/complications.js',
  './js/gameplay/powerups.js',
  './js/gameplay/progression.js',
  './js/ui/overlay.js',
  './js/ui/hud.js',
  './js/ui/dialogue.js',
  './js/ui/menu.js',
  './js/ui/toast.js',
  './js/modes/story.js',
  './js/modes/sandbox.js',
  './js/modes/daily.js',
  './js/modes/speed.js',
  './js/modes/bossrush.js',
  './js/modes/endless.js',
  './js/modes/veterinary.js',
  './js/modes/anatomy.js',
  './js/modes/tutorial.js',
  './js/modes/zombie.js',
  './js/modes/alien.js',
  './js/modes/pandemic.js',
  './js/app.js',
  './assets/generated/bg/menu.webp',
  './assets/generated/bg/field.webp',
  './assets/generated/organs/appendix.webp',
  './assets/generated/organs/esophagus.webp',
  './assets/generated/organs/heart.webp',
  './assets/generated/organs/brain.webp',
  './assets/generated/organs/alien_lungs.webp',
  './assets/generated/organs/bones.webp',
  './assets/generated/organs/airway.webp',
  './assets/generated/organs/bloodstream.webp',
  './assets/generated/organs/uterus.webp',
  './assets/generated/organs/hip.webp',
  './assets/generated/organs/chest.webp',
  './assets/generated/organs/knee.webp',
  './assets/generated/organs/kidney.webp',
  './assets/generated/organs/gallbladder.webp',
  './assets/generated/instruments/scalpel.webp',
  './assets/generated/instruments/sutures.webp',
  './assets/generated/instruments/endoscope.webp',
  './assets/generated/instruments/forceps.webp',
  './assets/generated/instruments/defib.webp',
  './assets/generated/instruments/clamps.webp',
  './assets/generated/instruments/laser.webp',
  './assets/generated/instruments/retractor.webp',
  './assets/generated/instruments/bonesaw.webp',
  './assets/generated/instruments/castapp.webp',
  './assets/generated/instruments/epiinject.webp',
  './assets/generated/instruments/antihist.webp',
  './assets/generated/instruments/ultrasound.webp',
  './assets/generated/instruments/hyperbaric.webp',
  './assets/generated/instruments/fetalmon.webp',
  './assets/generated/instruments/csection.webp'
];

self.addEventListener('install', function(event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      return Promise.all(CORE.map(function(url) {
        return cache.add(url).catch(function() {
          console.warn('[SW] Optional asset missing:', url);
        });
      }));
    }).then(function() {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(names) {
      var hadV1 = names.indexOf('scalpel2-v1') !== -1;
      return Promise.all(names.filter(function(name) {
        return name.indexOf(CACHE_PREFIX) === 0 && name !== CACHE_NAME;
      }).map(function(name) {
        return caches.delete(name);
      })).then(function() {
        return hadV1;
      });
    }).then(function(hadV1) {
      return self.clients.claim().then(function() {
        if (!hadV1) return;
        return self.clients.matchAll({ type: 'window' }).then(function(clients) {
          clients.forEach(function(client) {
            try {
              /* The v1 worker served broken JS from cache. Force one reload
                 so returning players get the fixed bundle immediately. */
              if (client.navigate) client.navigate(client.url);
            } catch (err) { /* client may be gone */ }
          });
        });
      });
    })
  );
});

self.addEventListener('fetch', function(event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  var isArt = request.destination === 'image' || url.pathname.indexOf('/assets/generated/') !== -1;
  var isDocument = request.mode === 'navigate';

  if (isArt) {
    event.respondWith(
      caches.match(request).then(function(cached) {
        return cached || fetch(request).then(function(response) {
          if (response && response.ok) {
            var copy = response.clone();
            caches.open(CACHE_NAME).then(function(cache) { cache.put(request, copy); });
          }
          return response;
        }).catch(function() {
          return caches.match('./index.html');
        });
      })
    );
    return;
  }

  if (isDocument) {
    event.respondWith(
      fetch(request).then(function(response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function(cache) { cache.put(request, copy); });
        }
        return response;
      }).catch(function() {
        return caches.match(request).then(function(cached) {
          return cached || caches.match('./index.html');
        });
      })
    );
    return;
  }

  event.respondWith(
    fetch(request).then(function(response) {
      if (response && response.ok) {
        var copy = response.clone();
        caches.open(CACHE_NAME).then(function(cache) { cache.put(request, copy); });
      }
      return response;
    }).catch(function() {
      return caches.match(request);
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
