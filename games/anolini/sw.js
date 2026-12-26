// versioning:start
const __VERSIONED_APP_ID = "anolini";
const __VERSIONED_APP_VERSION = "2.0.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["casa-anolini-v2"];
const __VERSIONED_LEGACY_PREFIXES = [];
// versioning:end
const cacheName = __VERSIONED_CACHE_NAME;
const files=['./','index.html','manifest.webmanifest','style.css','vendor/three.js','src/audio.js','src/dough.js','src/engine.js','src/kitchen.js','src/logic.js','src/main.js','src/steps.js','src/supper.js','src/text.js','models/supper.bin','models/table.bin','art/192.png','art/512.png','art/erbetta.webp','art/parma.webp','art/piacenza.webp'];
// Straight from the network, or a new version could store old files.
// No skipWaiting: an open page keeps the files of its own version until it is closed.
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files.map(file=>new Request(file,{cache:'reload'})))));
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
self.onfetch=e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
 e.respondWith(caches.open(cacheName).then(async cache=>
   await cache.match(e.request,{ignoreSearch:true}) || fetch(e.request)));
};
