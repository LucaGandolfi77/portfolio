import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// The service worker needs HTTPS on a phone: drop a certificate in .cert/ (see README) to enable it.
const cert = path.join(root, '.cert', 'cert.pem');
const key = path.join(root, '.cert', 'key.pem');
const https = fs.existsSync(cert) && fs.existsSync(key)
  ? { cert: fs.readFileSync(cert), key: fs.readFileSync(key) }
  : undefined;

export default defineConfig({
  root: path.join(root, 'src'),
  publicDir: path.join(root, 'public'),
  base: './',
  server: { host: true, port: 5188, https, fs: { allow: [path.join(root, '..')] } },
  preview: { host: true, port: 4188, https },
  build: {
    outDir: path.join(root, 'site'),
    emptyOutDir: true,
    target: ['es2022', 'safari15'],
    modulePreload: { polyfill: false },
    chunkSizeWarningLimit: 700,
    // Stable file names: the built site is committed, and the service worker versions it by content.
    rollupOptions: {
      output: {
        entryFileNames: 'assets/[name].js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name][extname]',
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three';
        },
      },
    },
  },
  plugins: [
    VitePWA({
      // Our own worker (versioned caches, as in the rest of the portfolio); the plugin injects the file list.
      strategies: 'injectManifest',
      srcDir: '.',
      filename: 'sw.js',
      injectRegister: false,
      manifest: false,
      injectManifest: {
        minify: false,
        sourcemap: false,
        globPatterns: ['**/*.{html,js,css,glb,wasm,png,json}'],
        // three.js also emits its default decoders; we ship the glTF one in draco/ instead.
        globIgnores: ['assets/draco*'],
        // File names are stable, so every entry carries a content hash.
        dontCacheBustURLsMatching: /$^/,
      },
    }),
  ],
});
