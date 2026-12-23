/* Rewrites the ASSETS list of sw.js from the files on disk (scripts, models, art, icons, vendor).
   Run after adding or removing a file: node tools/sw-assets.mjs   (--check exits 1 if sw.js is stale) */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const walk = (d, ext) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(`${d}/${e.name}`, ext) : e.name.endsWith(ext) ? [`./${d}/${e.name}`] : []).sort();
const head = ['./', './index.html', './manifest.webmanifest', './icon.svg', './css/app.css',
  '../_shared/tokens.css', '../_shared/base.css', '../_shared/shell.css', '../_shared/shell.js'];
const vendor = ['./vendor/meshopt_decoder.mjs', '../../games/_vendor/three.module.js',
  '../../games/_vendor/three-addons/GLTFLoader.js', '../../games/_vendor/three-addons/SkeletonUtils.js', '../../games/_vendor/three-addons/BufferGeometryUtils.js'];
const all = [...head, ...walk('js', '.js'), ...vendor, ...walk('models', '.glb'), ...walk('art', '.webp'), ...walk('icons', '.png')];
for (const f of all) if (!fs.existsSync(path.join(root, f === './' ? 'index.html' : f))) { console.error('missing', f); process.exit(1); }
const rows = []; for (let i = 0; i < all.length; i += 4) rows.push('  ' + all.slice(i, i + 4).map((f) => `'${f}'`).join(', '));
const swPath = path.join(root, 'sw.js'); const sw = fs.readFileSync(swPath, 'utf8');
const next = sw.replace(/const ASSETS = \[[\s\S]*?\n\];/, `const ASSETS = [\n${rows.join(',\n')}\n];`);
if (process.argv.includes('--check')) { if (next !== sw) { console.error('sw.js ASSETS is stale: run node tools/sw-assets.mjs'); process.exit(1); } console.log('sw.js ASSETS up to date'); }
else { fs.writeFileSync(swPath, next); console.log(`ASSETS: ${all.length} files`); }
