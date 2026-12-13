// Budget + contract check for models/*.glb: size, triangles, skeleton joints, clip names, morph targets.  node scripts/check-models.mjs
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const BUDGET = { petBytes: 1400 * 1024, petTris: 11000 };
export function readGLB(file) {
  const b = readFileSync(file); if (b.readUInt32LE(0) !== 0x46546c67) throw new Error('not a glb');
  const jl = b.readUInt32LE(12); return { size: b.length, json: JSON.parse(b.slice(20, 20 + jl).toString('utf8')) };
}
export function triangles(j) {
  let n = 0; for (const m of j.meshes || []) for (const p of m.primitives) n += (p.indices !== undefined ? j.accessors[p.indices].count : j.accessors[p.attributes.POSITION].count) / 3; return n;
}
export function checkPet(species) {
  const f = join(ROOT, 'models', species + '.glb'); if (!existsSync(f)) return null;
  const { size, json } = readGLB(f), errs = [];
  const clips = readFileSync(join(ROOT, 'blender', 'clips.json'), 'utf8'), want = Object.keys(JSON.parse(clips).species[species].clips);
  const have = (json.animations || []).map((a) => a.name);
  for (const c of want) if (!have.includes(c)) errs.push('missing clip ' + c);
  const joints = JSON.parse(clips).joints; const names = json.nodes.map((n) => n.name);
  for (const jn of joints) if (!names.includes(jn)) errs.push('missing bone ' + jn);
  const tn = (m) => (m.extras && m.extras.targetNames) || [];
  const body = json.meshes.find((m) => m.name.startsWith('Body')), face = json.meshes.find((m) => m.name.startsWith('Face'));
  if (!body || !face) errs.push('Body/Face meshes missing');
  else {
    for (const k of ['SnoutLong', 'SnoutShort', 'EarDrop', 'Chonk', 'Slim', 'Fluff', 'Tall', 'Short', 'Curl']) if (!tn(body).includes(k)) errs.push('Body morph ' + k);
    for (const k of ['Blink', 'Happy', 'Mouth']) if (!tn(face).includes(k)) errs.push('Face morph ' + k);
  }
  const tris = triangles(json);
  if (size > BUDGET.petBytes) errs.push(`size ${size} > ${BUDGET.petBytes}`);
  if (tris > BUDGET.petTris) errs.push(`tris ${tris} > ${BUDGET.petTris}`);
  return { species, size, tris, clips: have.length, errs };
}
export function checkItems() {
  const f = join(ROOT, 'models', 'items.glb'); if (!existsSync(f)) return null;
  const { size, json } = readGLB(f), errs = [], tris = triangles(json), names = json.nodes.map((n) => n.name);
  if (size > 520 * 1024) errs.push(`size ${size} > ${520 * 1024}`);
  if (tris > 22000) errs.push(`tris ${tris} > 14000`);
  for (const n of ['wear_hat_party', 'wear_hat_crown', 'prop_egg_basket', 'prop_chest', 'prop_pond_duck', 'prop_lily']) if (!names.includes(n)) errs.push('missing node ' + n);
  return { size, tris, nodes: names.length, errs };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const it = checkItems(); if (it) { console.log('items', it.size, 'bytes', it.tris, 'tris', it.nodes, 'nodes', it.errs.length ? it.errs : 'ok'); if (it.errs.length) process.exit(1); }
  let bad = 0;
  for (const s of ['dog', 'cat']) { const r = checkPet(s); if (!r) { console.log(s, 'no model'); continue; } console.log(s, r.size, 'bytes', r.tris, 'tris', r.clips, 'clips', r.errs.length ? 'FAIL ' + r.errs.join('; ') : 'ok'); bad += r.errs.length; }
  process.exit(bad ? 1 : 0);
}
