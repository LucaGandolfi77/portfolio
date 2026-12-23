/* Rewrites the ASSETS list of sw.js from the files on disk (scripts, cases, models, pictures).
   Run after adding a file: node tools/sw-assets.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const list = (d, ext) => fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith(ext)).sort().map((f) => `./${d}/${f}`);
const head = ['./', './index.html', './styles.css', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/icon-180.png', './art/key.webp',
  '../_kit/a11y.css', '../_kit/meta-layer.js', '../_kit/storage.js', '../_kit/progression.js', '../miraggio-pass/js/bridge.js'];
const vendor = ['../_vendor/three.module.js', '../_vendor/three-addons/GLTFLoader.js', '../_vendor/three-addons/BufferGeometryUtils.js'];
const all = [...head, ...list('js', '.js'), ...list('js/cases', '.js'), ...vendor, './vendor/meshopt_decoder.module.js', ...list('models', '.glb'), ...list('models', '.webp'), ...list('art', '.webp').filter((f) => f !== './art/key.webp'), ...list('art/portraits', '.webp'), ...list('art/posters', '.webp'), ...fs.readdirSync(path.join(root, 'art/rush')).filter((d) => !d.startsWith('.')).sort().flatMap((d) => list(`art/rush/${d}`, '.webp'))];
const rows = []; for (let i = 0; i < all.length; i += 4) rows.push('  ' + all.slice(i, i + 4).map((f) => `'${f}'`).join(', '));
const swPath = path.join(root, 'sw.js'); const sw = fs.readFileSync(swPath, 'utf8');
fs.writeFileSync(swPath, sw.replace(/const ASSETS = \[[\s\S]*?\n\];/, `const ASSETS = [\n${rows.join(',\n')}\n];`));
console.log(`ASSETS: ${all.length} files`);
