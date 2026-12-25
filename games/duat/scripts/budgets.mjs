/* Budgets for everything the game downloads: triangles per model, bytes per file, bytes in all.
 *   node games/duat/scripts/budgets.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const BUDGET = { creature: { tris: 7600, bytes: 110e3 }, clips: { bytes: 260e3 }, props: { bytes: 520e3, each: 4200 }, tex: 700e3, all: 4.2e6 };

export function inspect(file) {
  const data = fs.readFileSync(file);
  if (data.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file}: not a glb`);
  const gltf = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString('utf8'));
  const meshes = {};
  for (const n of gltf.nodes) if (n.mesh !== undefined) meshes[n.name || n.mesh] = gltf.meshes[n.mesh].primitives.reduce((s, p) => s + gltf.accessors[p.indices ?? p.attributes.POSITION].count / 3, 0);
  return { bytes: data.length, meshes, tris: Object.values(meshes).reduce((a, b) => a + b, 0), clips: (gltf.animations || []).map(a => a.name), joints: gltf.skins?.[0]?.joints.length || 0 };
}
export function check() {
  const dir = path.join(ROOT, 'assets/models'), problems = [], report = [];
  let all = 0;
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.glb')).sort()) {
    const i = inspect(path.join(dir, f)); all += i.bytes;
    const b = f.startsWith('a_') ? BUDGET.clips : f === 'props.glb' ? BUDGET.props : BUDGET.creature;
    if (i.bytes > b.bytes) problems.push(`${f}: ${i.bytes} bytes > ${b.bytes}`);
    if (b.tris && i.tris > b.tris) problems.push(`${f}: ${i.tris} triangles > ${b.tris}`);
    if (b.each) for (const [n, t] of Object.entries(i.meshes)) if (t > b.each) problems.push(`${n}: ${t} triangles > ${b.each}`);
    report.push(`${f.padEnd(24)} ${String(Math.round(i.bytes / 1024)).padStart(4)} KB ${String(i.tris).padStart(6)} tris${i.clips.length ? `  ${i.clips.length} clips` : ''}${i.joints ? `  ${i.joints} joints` : ''}`);
  }
  let tex = 0;
  for (const f of fs.readdirSync(path.join(ROOT, 'assets/tex'))) tex += fs.statSync(path.join(ROOT, 'assets/tex', f)).size;
  if (tex > BUDGET.tex) problems.push(`textures: ${tex} bytes > ${BUDGET.tex}`);
  if (all + tex > BUDGET.all) problems.push(`all art: ${all + tex} bytes > ${BUDGET.all}`);
  report.push(`models ${Math.round(all / 1024)} KB, textures ${Math.round(tex / 1024)} KB`);
  return { problems, report };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const r = check(); console.log(r.report.join('\n')); if (r.problems.length) { console.error(r.problems.join('\n')); process.exit(1); } }
