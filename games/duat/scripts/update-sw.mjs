#!/usr/bin/env node
/* Rewrites the precache list in sw.js from the files on disk.
 *   node games/duat/scripts/update-sw.mjs          (write)
 *   node games/duat/scripts/update-sw.mjs --check  (exit 1 if out of date) */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildZones } from '../src/world/index.js';
import { castOf, RIGS } from '../src/game/cast.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const walk = (dir, ext) => {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return [];
  return fs.readdirSync(abs, { withFileTypes: true }).flatMap(e => e.isDirectory()
    ? walk(path.join(dir, e.name), ext)
    : ext.some(x => e.name.endsWith(x)) ? [path.join(dir, e.name)] : []);
};

/* what the first evening needs (region 1) is downloaded on install; the other regions follow quietly
   while you play, or at once when you reach them */
export function lists() {
  const { zones } = buildZones(), foes = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world.json'), 'utf8')).enemies;
  const first = new Set(['hero', 'behemoth', 'jackal', ...Object.values(zones).filter(z => z.region === 1).flatMap(z => castOf(z, foes))]);
  const rigs = new Set([...first].map(n => RIGS[n] || 'human'));
  const now = [], later = [];
  for (const f of [...walk('assets', ['.glb', '.webp'])]) {
    const m = /\/([ca])_(\w+)\.glb$/.exec(f);
    (!m || (m[1] === 'c' ? first : rigs).has(m[2]) ? now : later).push(f);
  }
  const files = ['index.html', 'styles.css', 'manifest.json', ...walk('icons', ['.png']), ...walk('src', ['.js']), ...walk('data', ['.json']), ...walk('vendor', ['.js']), ...now];
  const url = f => './' + f.split(path.sep).join('/');
  return { now: ['./', ...files.sort().map(url)], later: later.sort().map(url) };
}
export const bytes = list => list.reduce((n, f) => n + (f === './' ? 0 : fs.statSync(path.join(ROOT, f)).size), 0);

export function render(source, { now, later }) {
  const arr = (n, l) => `const ${n} = [\n${l.map(f => `  '${f}',`).join('\n')}\n];`;
  return source.replace(/\/\/ precache:start\n[\s\S]*?\/\/ precache:end/, `// precache:start\n${arr('ASSETS', now)}\n${arr('LATER', later)}\n// precache:end`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = path.join(ROOT, 'sw.js');
  const src = fs.readFileSync(file, 'utf8');
  const L = lists();
  const next = render(src, L);
  if (process.argv.includes('--check')) {
    if (next !== src) { console.error('sw.js precache list is out of date: run node games/duat/scripts/update-sw.mjs'); process.exit(1); }
  } else {
    fs.writeFileSync(file, next);
    console.log(`sw.js: ${L.now.length} files at once (${(bytes(L.now) / 1048576).toFixed(2)} MB), ${L.later.length} later (${(bytes(L.later) / 1048576).toFixed(2)} MB)`);
  }
}
