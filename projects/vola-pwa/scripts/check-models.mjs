// Budget + contract check for models/*.glb (size, triangles, node names, no textures).   node scripts/check-models.mjs
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const BUDGET = {
  'bird.glb': { bytes: 120 * 1024, tris: 3200, nodes: ['Bird', 'Body', 'WingL', 'WingR', 'Tail'] },
  'props.glb': {
    bytes: 260 * 1024, tris: 6500,
    nodes: ['pine', 'tree_round', 'tree_autumn', 'bush', 'rock_a', 'rock_b', 'rock_c', 'cloud_a', 'cloud_b', 'cloud_c', 'ring',
      'windmill', 'windmill_blades', 'lighthouse', 'hut', 'balloon', 'sailboat'],
  },
};
export const TOTAL_BYTES = 360 * 1024;

export function readGLB(file) {
  const b = readFileSync(file);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error('not a glb: ' + file);
  const jl = b.readUInt32LE(12);
  return { size: b.length, json: JSON.parse(b.subarray(20, 20 + jl).toString('utf8')) };
}
export function triangles(j) {
  let n = 0;
  for (const m of j.meshes || []) for (const p of m.primitives) n += (p.indices !== undefined ? j.accessors[p.indices].count : j.accessors[p.attributes.POSITION].count) / 3;
  return Math.round(n);
}
export function check(name, spec = BUDGET[name]) {
  const f = join(ROOT, 'models', name), errs = [];
  if (!existsSync(f)) return { name, errs: ['missing file'] };
  const { size, json } = readGLB(f), tris = triangles(json), names = (json.nodes || []).map((n) => n.name);
  if (size > spec.bytes) errs.push(`size ${size} > ${spec.bytes}`);
  if (tris > spec.tris) errs.push(`tris ${tris} > ${spec.tris}`);
  for (const n of spec.nodes) if (!names.includes(n)) errs.push('missing node ' + n);
  if (json.images && json.images.length) errs.push('textures found (vertex colours only)');
  for (const m of json.meshes || []) for (const p of m.primitives) if (!('COLOR_0' in p.attributes)) errs.push(`mesh ${m.name} has no COLOR_0`);
  return { name, size, tris, nodes: names.length, errs };
}
export function checkAll() { return Object.keys(BUDGET).map((n) => check(n)); }

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const rs = checkAll(); let bad = 0, total = 0;
  for (const r of rs) { total += r.size || 0; console.log(`${r.errs.length ? 'FAIL' : 'ok  '} ${r.name}  ${r.size ?? '-'} bytes  ${r.tris ?? '-'} tris  ${r.errs.join('; ')}`); bad += r.errs.length; }
  if (total > TOTAL_BYTES) { console.log(`FAIL total ${total} > ${TOTAL_BYTES}`); bad++; }
  console.log(`total ${total} bytes`);
  process.exit(bad ? 1 : 0);
}
