// versioning:start
const __VERSIONED_APP_ID = "friends-tycoon";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["friends-tycoon-pwa-v2"];
const __VERSIONED_LEGACY_PREFIXES = ["friends-tycoon-pwa-"];
// versioning:end

const CACHE = __VERSIONED_CACHE_NAME;
const CHAR_IDS = ['dario','armandino','doris','tommy','ricca','luca','fede','ruben','coppe','franci','gando','pietro','tubo','marci'];
const ASSETS = [
  './index.html',
  '../_kit/a11y.css',
  '../_kit/storage.js',
  '../_kit/progression.js',
  '../_kit/meta-layer.js',
  '../_vendor/three.module.js',
  '../_vendor/three-addons/GLTFLoader.js',
  '../_vendor/three-addons/BufferGeometryUtils.js',
  '../miraggio-pass/js/bridge.js',
  './data/activities.js',
  './data/balance.js',
  './data/characters.js',
  './data/extras.js',
  './data/houses.js',
  './data/minigames.js',
  './data/missions.js',
  './data/randomevents.js',
  './data/scenes.js',
  './data/vehicles.js',
  './js/audio.js',
  './js/characters.js',
  './js/charscene.js',
  './js/economy.js',
  './js/idle.js',
  './js/main.js',
  './js/minigame.js',
  './js/render3d_three.js',
  './js/save.js',
  './js/sim.js',
  './js/state.js',
  './js/time.js',
  './js/ui.js',
  './style.css',
  './assets/models/divano.glb',
  './assets/models/divano_lux.glb',
  './assets/models/tavolo.glb',
  './assets/models/sedia.glb',
  './assets/models/tv.glb',
  './assets/models/tv_cinema.glb',
  './assets/models/cucina.glb',
  './assets/models/bagno.glb',
  './assets/models/pianta.glb',
  './assets/models/piscina.glb',
  './assets/models/dj.glb',
  './assets/models/bar.glb',
  './assets/models/scaffale.glb',
  './assets/models/lampada.glb',
  './assets/models/cassa.glb',
  './assets/models/barbecue.glb',
  './assets/models/car_parked.glb',
  './assets/models/pickup_coin.glb',
  './assets/models/pickup_gift.glb',
  './assets/models/pickup_coffee.glb',
  ...CHAR_IDS.map(id => `./assets/models/char_${id}.glb`),
  ...CHAR_IDS.map(id => `./assets/renders/char_${id}.png`),
  './assets/renders/house_stanza_studenti.png',
  './assets/renders/house_appartamento.png',
  './assets/renders/house_casa.png',
  './assets/renders/house_villa.png',
  './assets/renders/house_mega_villa.png',
  './assets/renders/car_macchina_scassata.png',
  './assets/renders/car_city_car.png',
  './assets/renders/car_berlina.png',
  './assets/renders/car_van.png',
  './assets/renders/car_suv.png',
  './assets/renders/car_cabrio.png',
  './assets/renders/car_sportiva.png',
  './assets/renders/car_limousine.png'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k.replace(/-[^-]*$/, '') === CACHE.replace(/-[^-]*$/, '')).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).then(r => {
      const copy = r.clone(); caches.open(CACHE).then(c => c.put(event.request, copy)); return r;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  event.respondWith(caches.match(event.request).then(hit => hit || fetch(event.request)));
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
