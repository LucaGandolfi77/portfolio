import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'borgo-offline-assets',
      apply: 'build',
      writeBundle(options, bundle) {
        if (!options.dir) return;
        const worker = join(options.dir, 'sw.js');
        const files = [
          ...Object.keys(bundle).filter(file => file.endsWith('.js') || file.endsWith('.css')),
          ...readdirSync(join(options.dir, 'models'))
            .filter(file => file.endsWith('.glb'))
            .map(file => 'models/' + file)
        ];
        const source = readFileSync(worker, 'utf8');
        if (!source.includes('const BUNDLE = [];')) throw Error('Missing Borgo worker asset marker');
        writeFileSync(
          worker,
          source.replace('const BUNDLE = [];', 'const BUNDLE = ' + JSON.stringify(files) + ';')
        );
      }
    }
  ],
  server: { host: true, port: 5174 },
  preview: { host: true, port: 4174 },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: { three: ['three'] }
      }
    }
  }
});
