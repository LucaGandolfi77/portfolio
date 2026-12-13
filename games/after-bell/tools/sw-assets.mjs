/* Rewrites the ASSETS list of sw.js from the files on disk (scripts, data, models, portraits). Run after adding a file: node tools/sw-assets.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const list = (d, ext) => fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith(ext)).sort().map((f) => `./${d}/${f}`);
const head = ['./', './index.html', './styles.css', '../_kit/a11y.css', '../_kit/i18n.js', '../_kit/pwa.js', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'];
const vendor = ['../_vendor/three.module.js', '../_vendor/three-addons/GLTFLoader.js', '../_vendor/three-addons/SkeletonUtils.js', '../_vendor/three-addons/BufferGeometryUtils.js'];
const all = [...head, ...list('js', '.js').filter((f) => !f.endsWith('devtools.js')), ...list('js/data', '.js'), ...vendor, ...list('models', '.glb'), ...list('art/portraits', '.png')];
const rows = []; for (let i = 0; i < all.length; i += 4) rows.push('  ' + all.slice(i, i + 4).map((f) => `'${f}'`).join(', '));
const swPath = path.join(root, 'sw.js'); const sw = fs.readFileSync(swPath, 'utf8');
const out = sw.replace(/const ASSETS = \[[\s\S]*?\n\];/, `const ASSETS = [\n${rows.join(',\n')}\n];`);
fs.writeFileSync(swPath, out);
console.log(`ASSETS: ${all.length} files`);
