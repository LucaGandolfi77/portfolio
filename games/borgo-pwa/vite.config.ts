import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vite';
import { STREAMED_MODELS } from './src/data/streamedModels';
import { OPTIONAL_MODELS } from './src/data/optionalModels';

export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'borgo-offline-assets',
      apply: 'build',
      writeBundle(options, bundle) {
        if (!options.dir) return;
        const worker = join(options.dir, 'sw.js');
        // Cache the boot graph immediately. Optional dynamic imports are cached
        // on first use and can also be explicitly prepared offline.
        const chunks = Object.values(bundle).filter(item => item.type === 'chunk');
        const byName = new Map(chunks.map(chunk => [chunk.fileName, chunk]));
        const initial = new Set<string>();
        const visit = (name: string) => {
          if (initial.has(name)) return;
          const chunk = byName.get(name);
          if (!chunk) return;
          initial.add(name);
          const css = (chunk as typeof chunk & { viteMetadata?: { importedCss: Set<string> } }).viteMetadata?.importedCss;
          css?.forEach(file => initial.add(file));
          chunk.imports.forEach(visit);
        };
        chunks.filter(chunk => chunk.isEntry || chunk.moduleIds.some(id => id.replaceAll('\\', '/').endsWith('/src/app/app.ts')))
          .forEach(chunk => visit(chunk.fileName));
        const code = Object.keys(bundle).filter(file => /\.(js|css)$/.test(file));
        const lazy = code.filter(file => !initial.has(file));
        const files = [
          ...code.filter(file => initial.has(file)),
          ...readdirSync(join(options.dir, 'models'))
            .filter(file => file.endsWith('.glb') && !(STREAMED_MODELS as readonly string[]).includes(file) && !(OPTIONAL_MODELS as readonly string[]).includes(file))
            .map(file => 'models/' + file)
        ];
        const source = readFileSync(worker, 'utf8');
        if (!source.includes('const BUNDLE = [];')) throw Error('Missing Borgo worker asset marker');
        writeFileSync(
          worker,
          source.replace('const BUNDLE = [];', 'const BUNDLE = ' + JSON.stringify(files) + ';')
            .replace('const LAZY_ASSETS = [];', 'const LAZY_ASSETS = ' + JSON.stringify(lazy) + ';')
            .replace('const STREAM_MODELS = [];', 'const STREAM_MODELS = ' + JSON.stringify([...STREAMED_MODELS, ...OPTIONAL_MODELS].map(file=>'models/'+file)) + ';')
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
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three';
          if (id.endsWith('/src/data/fidenza.json')) return 'city-data';
        }
      }
    }
  }
});
