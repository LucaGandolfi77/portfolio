// Two touches after `vite build`:
// 1. write site/sw.js from the readable source, so the portfolio's versioning block survives
//    untouched (the bundler would inline it, and scripts/versioning/check-pwa-caches.js reads it);
// 2. delete the decoder copies three.js emits that the game never loads.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = path.join(root, 'site');
const built = fs.readFileSync(path.join(site, 'sw.js'), 'utf8');
const found = /\[\{"revision".*?\}\]/s.exec(built);
if (!found) throw new Error('precache list not found in the built service worker');
const files = JSON.parse(found[0]).sort((a, b) => a.url.localeCompare(b.url));
for (const f of files) {
  if (!fs.existsSync(path.join(site, f.url))) throw new Error(`precached file is missing: ${f.url}`);
}
const source = fs.readFileSync(path.join(root, 'src', 'sw.js'), 'utf8');
const marker = 'self.__WB_MANIFEST';
if (!source.includes(marker)) throw new Error('src/sw.js lost its precache marker');
const list = `[\n${files.map((f) => `  ${JSON.stringify(f)},`).join('\n')}\n]`;
fs.writeFileSync(path.join(site, 'sw.js'), source.replace(marker, () => list));

for (const name of fs.readdirSync(path.join(site, 'assets'))) {
  if (name.startsWith('draco')) fs.rmSync(path.join(site, 'assets', name));
}
console.log(`sw.js ready: ${files.length} files precached`);
