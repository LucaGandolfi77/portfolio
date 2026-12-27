import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const APP_VERSION = process.env.npm_package_version || '1.6.0';

function walk(dir: string, files: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

/**
 * Genera dist/sw.js a fine build: precache della shell (HTML/JS/CSS/icone/stilli/
 * sottotitoli) e cache runtime per modelli GLB e immagini della galleria, così
 * il film resta disponibile offline dopo la prima visione.
 */
function lunaServiceWorker(): Plugin {
  return {
    name: 'inventario-luna-service-worker',
    apply: 'build',
    enforce: 'post',
    closeBundle() {
      const outDir = resolve(import.meta.dirname, 'dist');
      if (!existsSync(outDir)) return;
      const all = walk(outDir)
        .map((file) => relative(outDir, file).split(sep).join('/'))
        .sort();
      const shell = all.filter(
        (file) =>
          file !== 'sw.js' &&
          !file.startsWith('assets/models/') &&
          !file.startsWith('stills/') &&
          !file.endsWith('.map'),
      );
      const hash = createHash('sha1');
      hash.update(APP_VERSION);
      for (const file of shell) {
        const stat = statSync(join(outDir, file));
        hash.update(`${file}:${stat.size}`);
      }
      const buildId = hash.digest('hex').slice(0, 10);
      const version = `${APP_VERSION}-${buildId}`;
      const serviceWorker = `/* Generato da vite.config.ts — non modificare a mano. */
const VERSION = ${JSON.stringify(version)};
const CACHE = ${JSON.stringify(`l-inventario-della-luna-${version}`)};
const BASE = new URL('./', self.location.href).href;
const SHELL = ${JSON.stringify(shell)}.map((path) => new URL(path, BASE).href);
const INDEX = new URL('index.html', BASE).href;
// module scripts are requested with an Origin header; a cached "Vary: Origin"
// response would not match them, and offline the page would have no code
const MATCH = { ignoreSearch: true, ignoreVary: true };

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('l-inventario-della-luna-') && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// The page lists the models and stills it fetched before this worker took
// control (first visit): store them too, so an offline reload still finds them.
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'cache-runtime' || !Array.isArray(data.urls)) return;
  const urls = data.urls.filter((href) => {
    try {
      const url = new URL(href);
      const rel = decodeURIComponent(url.pathname.slice(new URL(BASE).pathname.length));
      return url.origin === self.location.origin && (rel.startsWith('assets/models/') || rel.startsWith('stills/'));
    } catch {
      return false;
    }
  });
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(
        urls.map((href) =>
          cache.match(href, MATCH).then((hit) =>
            hit ? undefined : fetch(href).then((response) => (response.ok ? cache.put(href, response) : undefined)).catch(() => undefined),
          ),
        ),
      ),
    ),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(BASE)) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      caches.match(INDEX, MATCH).then(
        (cached) =>
          cached ||
          fetch(request)
            .then((response) => {
              if (response.ok) {
                const copy = response.clone();
                void caches.open(CACHE).then((cache) => cache.put(INDEX, copy));
              }
              return response;
            })
            .catch(() => caches.match(INDEX, MATCH)),
      ),
    );
    return;
  }

  const relativePath = decodeURIComponent(url.pathname.slice(new URL(BASE).pathname.length));
  const runtime = relativePath.startsWith('assets/models/') || relativePath.startsWith('stills/');
  if (runtime) {
    event.respondWith(
      caches.match(request, MATCH).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              void caches.open(CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
    return;
  }

  event.respondWith(
    caches.match(request, MATCH).then((cached) => cached || fetch(request)),
  );
});
`;
      writeFileSync(join(outDir, 'sw.js'), serviceWorker, 'utf8');
      console.log(`PWA service worker: ${shell.length} file in precache (${version})`);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [lunaServiceWorker()],
  server: {
    port: 5173,
    strictPort: true,
    open: false,
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
  },
});
