const cacheName='casa-anolini-v2';
const files=['./','index.html','manifest.webmanifest','style.css','game.js','art/192.png','art/512.png',
 ...'board portrait horizontal roller dough eggs filling pin sheet anolino pot soup'.split(' ').map(name=>'art/'+name+'.webp')];
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files)).then(()=>self.skipWaiting()));
self.onactivate=e=>e.waitUntil((async()=>{
 for(const key of await caches.keys()) if(key.startsWith('casa-anolini-') && key!==cacheName) await caches.delete(key);
 await self.clients.claim();
})());
self.onfetch=e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
 e.respondWith(caches.open(cacheName).then(async cache=>
   await cache.match(e.request,{ignoreSearch:true}) || fetch(e.request)));
};
