#!/usr/bin/env node
/* Rewrites the precache list in sw.js from the files on disk.
 *   node games/duat/scripts/update-sw.mjs          (write)
 *   node games/duat/scripts/update-sw.mjs --check  (exit 1 if out of date) */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const walk = (dir, ext) => {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return [];
  return fs.readdirSync(abs, { withFileTypes: true }).flatMap(e => e.isDirectory()
    ? walk(path.join(dir, e.name), ext)
    : ext.some(x => e.name.endsWith(x)) ? [path.join(dir, e.name)] : []);
};

export function precacheList() {
  const files = ['index.html', 'styles.css', 'manifest.json',
    ...walk('icons', ['.png']), ...walk('src', ['.js']), ...walk('data', ['.json']),
    ...walk('vendor', ['.js']), ...walk('assets/models', ['.glb', '.json'])];
  return ['./', ...files.sort().map(f => './' + f.split(path.sep).join('/'))];
}

export function render(source, list) {
  const body = `const ASSETS = [\n${list.map(f => `  '${f}',`).join('\n')}\n];`;
  return source.replace(/\/\/ precache:start\n[\s\S]*?\/\/ precache:end/, `// precache:start\n${body}\n// precache:end`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = path.join(ROOT, 'sw.js');
  const src = fs.readFileSync(file, 'utf8');
  const next = render(src, precacheList());
  if (process.argv.includes('--check')) {
    if (next !== src) { console.error('sw.js precache list is out of date: run node games/duat/scripts/update-sw.mjs'); process.exit(1); }
  } else {
    fs.writeFileSync(file, next);
    console.log(`sw.js: ${precacheList().length} files precached`);
  }
}
