import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import basicSsl from '@vitejs/plugin-basic-ssl';

const useHttps = process.env.VITE_HTTPS === 'true';
const APP_VERSION = process.env.npm_package_version || '0.1.0';

export default defineConfig({
  base: './',
  plugins: [
    ...(useHttps ? [basicSsl()] : []),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: [
        'icons/icon-192.svg',
        'icons/icon-512.svg',
        'models/**/*.glb',
        'textures/**/*.{webp,ktx2,png}',
        'draco/**/*'
      ],
      manifest: {
        name: 'ALPINE SHRED: Slopestyle & Freeride',
        short_name: 'ALPINE SHRED',
        description:
          'Mobile-first 60 FPS 3D downhill skiing and snowboarding trick PWA with dynamic snow carving, big air, and rail grinds.',
        theme_color: '#0c2340',
        background_color: '#0c2340',
        display: 'fullscreen',
        orientation: 'landscape',
        scope: './',
        start_url: './',
        categories: ['games', 'sports', 'entertainment'],
        icons: [
          {
            src: 'icons/icon-192.svg',
            sizes: '192x192',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          },
          {
            src: 'icons/icon-512.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        cacheId: `alpine-shred-pwa-${APP_VERSION}`,
        globPatterns: ['**/*.{js,css,html,svg,png,webp,ktx2,glb,wasm}'],
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /\.(?:glb|gltf|ktx2|webp|wasm)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'alpine-3d-assets-v1',
              expiration: {
                maxEntries: 64,
                maxAgeSeconds: 60 * 60 * 24 * 30
              }
            }
          }
        ]
      },
      devOptions: {
        enabled: true,
        type: 'module'
      }
    })
  ],
  server: {
    host: true,
    port: 5174,
    strictPort: false
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three']
        }
      }
    }
  }
});
