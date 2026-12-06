#!/usr/bin/env node
/* Writes the service worker's precache list from the files on disk.
 *   node games/maison-zero/scripts/precache.mjs          rewrite sw.js
 *   node games/maison-zero/scripts/precache.mjs --check  exit 1 if sw.js is stale */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const walk = dir => fs.readdirSync(path.join(DIR, dir), { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);

export function precacheList() {
  const files = ['index.html', 'styles.css', 'manifest.webmanifest',
    ...['src', 'vendor', 'icons', 'assets'].flatMap(d => fs.existsSync(path.join(DIR, d)) ? walk(d) : [])]
    .filter(f => !/(^|\/)\./.test(f) && !/\.(md|blend|blend1)$/.test(f))
    .map(f => `./${f.split(path.sep).join('/')}`)
    .sort();
  return ['./', ...files];
}

export function render(source, list = precacheList()) {
  const body = `const ASSETS = [\n${list.map(f => `  '${f}'`).join(',\n')}\n];`;
  return source.replace(/\/\/ precache:start\n[\s\S]*?\/\/ precache:end/, `// precache:start\n${body}\n// precache:end`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const sw = path.join(DIR, 'sw.js');
  const src = fs.readFileSync(sw, 'utf8');
  const next = render(src);
  if (process.argv.includes('--check')) {
    if (next !== src) { console.error('sw.js precache list is stale: run node games/maison-zero/scripts/precache.mjs'); process.exit(1); }
  } else {
    fs.writeFileSync(sw, next);
    console.log(`sw.js: ${precacheList().length} files precached`);
  }
}
