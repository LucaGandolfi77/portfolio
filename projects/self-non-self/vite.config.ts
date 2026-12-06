import { defineConfig } from 'vite';

// Relative base keeps the film portable: GitHub Pages sub-path, a custom
// domain, a local preview, or a plain static file server all work.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 900,
  },
  server: {
    host: true,
    port: 5174,
  },
  preview: {
    host: true,
    port: 4174,
  },
});
