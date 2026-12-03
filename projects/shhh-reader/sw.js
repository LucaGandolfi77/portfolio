// versioning:start
const __VERSIONED_APP_ID = "shhh-reader";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
const __VERSIONED_LEGACY_NAMES = ["shhh-v3"];
const __VERSIONED_LEGACY_PREFIXES = ["shhh-"];
// versioning:end

// Cache cleanup: delete only older versions of THIS app's cache (same name
// stem, e.g. 'app-v1' -> 'app-v2'). Other PWAs share the origin
// (lucagandolfi77.github.io) and their caches must not be touched.
const CACHE = __VERSIONED_CACHE_NAME;
const SHELL = [
  '/', '/app/', '/app.html', '/styles.css', '/app.js',
  '/js/i18n.js', '/js/audio.js', '/js/reader.js', '/js/browser.js',
  '/manifest.webmanifest',
  '/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable-512.png', '/icons/icon-180.png',
]
const CDN = [
  'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11/build/pdf.min.js',
  'https://cdn.jsdelivr.net/npm/epubjs@0.3.93/dist/epub.min.js',
  'https://cdn.jsdelivr.net/npm/marked/marked.min.js',
]

self.addEventListener('install', e => {
  self.skipWaiting()
  e.waitUntil(
    caches.open(CACHE).then(async c => {
      await c.addAll(SHELL)
      for (const url of CDN) {
        try { await c.add(url) } catch {}
      }
    })
  )
})

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(ks =>
      Promise.all(ks.filter(k => k !== CACHE && k.replace(/-[^-]*$/, '') === CACHE.replace(/-[^-]*$/, '')).map(k => caches.delete(k)))
    )
  )
  self.clients.claim()
})

/* Push notifications for daily focus reminders */
self.addEventListener('push', e => {
  const data = e.data ? e.data.json() : { title: 'SHHH', body: 'Time to find silence and read! 📖' }
  e.waitUntil(
    self.registration.showNotification(data.title || 'SHHH', {
      body: data.body || 'Time to find silence and read! 📖',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: 'shhh-focus-reminder',
      renotify: true,
      actions: [{ action: 'open', title: 'Open SHHH' }]
    })
  )
})

self.addEventListener('notificationclick', e => {
  e.notification.close()
  if (e.action === 'open' || !e.action) {
    e.waitUntil(
      clients.openWindow('/app/')
    )
  }
})

/* Widget click: open the app when widget is tapped */
self.addEventListener('message', e => {
  if (e.data && (e.data.widget || e.data.action === 'open')) {
    e.waitUntil(clients.openWindow('/app/'))
  }
})

/* Share Target — handle shared files via POST */
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url)
  if (CDN.some(c => url.href.startsWith(c.split('?')[0]))) {
    e.respondWith(
      fetch(e.request).then(r => {
        if (r.ok) {
          const clone = r.clone()
          caches.open(CACHE).then(c => c.put(e.request, clone))
        }
        return r
      }).catch(() => caches.match(e.request))
    )
    return
  }
  /* Share Target POST handling */
  if (e.request.method === 'POST' && url.pathname.includes('share-target')) {
    e.respondWith(
      new Response(JSON.stringify({ status: 'received' }), { status: 200 })
    )
    return
  }
  e.respondWith(
    caches.match(e.request).then(r => r || fetch(e.request).then(r => {
      if (r.ok) {
        const clone = r.clone()
        caches.open(CACHE).then(c => c.put(e.request, clone))
      }
      return r
    }).catch(() => {
      if (e.request.mode === 'navigate') return caches.match('/app/')
      return new Response('', { status: 503, statusText: 'Offline' })
    }))
  )
})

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
