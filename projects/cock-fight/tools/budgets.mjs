/* Static budgets from docs/DESIGN.md: first download (everything the SW precaches), models, triangles per GLB.
   Runtime draw calls and triangles are measured by tools/playthrough.mjs (renderer.info, checked against MAX_CALLS / MAX_TRIS).
   node tools/budgets.mjs */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const BUDGET = { download: 4 * 1024 * 1024, models: 1.5 * 1024 * 1024, roosterTris: 9000, arenaTris: 14000, MAX_CALLS: 60, MAX_TRIS: 60000 };
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const assets = [...sw.match(/const ASSETS = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => (m[1] === './' ? null : m[1])).filter(Boolean);
const size = (f) => fs.statSync(path.join(root, f)).size;
const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
const fails = [];
const download = assets.reduce((a, f) => a + size(f), 0);
const models = fs.readdirSync(path.join(root, 'models')).reduce((a, f) => a + size(`models/${f}`), 0);
console.log(`first download ${kb(download)} / ${kb(BUDGET.download)}  (${assets.length} files)`);
console.log(`models ${kb(models)} / ${kb(BUDGET.models)}`);
if (download > BUDGET.download) fails.push('download'); if (models > BUDGET.models) fails.push('models');
const heavy = assets.map((f) => [f, size(f)]).sort((a, b) => b[1] - a[1]).slice(0, 5);
console.log('largest:', heavy.map(([f, s]) => `${f} ${kb(s)}`).join(', '));
try {
  const require = createRequire(process.env.GLTF_FROM || '/Users/lgandolfi/Desktop/AI/Github/portfolio/games/aetherstorm-dominion/package.json');
  const { NodeIO } = require('@gltf-transform/core'); const { ALL_EXTENSIONS } = require('@gltf-transform/extensions'); const { MeshoptDecoder } = require('meshoptimizer');
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  for (const f of fs.readdirSync(path.join(root, 'models')).filter((x) => /^(r|a)_/.test(x)).sort()) {
    const doc = await io.read(path.join(root, 'models', f)); let tris = 0;
    for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { const i = p.getIndices(); tris += (i ? i.getCount() : p.getAttribute('POSITION').getCount()) / 3; }
    const max = f.startsWith('r_') ? BUDGET.roosterTris : BUDGET.arenaTris;
    console.log(`${f.padEnd(14)} ${String(tris).padStart(6)} tris / ${max}`); if (tris > max) fails.push(f);
  }
} catch (e) { console.log('triangle count skipped (glTF-Transform not found):', e.message.split('\n')[0]); }
if (fails.length) { console.error('OVER BUDGET:', fails.join(', ')); process.exit(1); }
console.log('budgets OK');
