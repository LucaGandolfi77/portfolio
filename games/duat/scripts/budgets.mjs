/* Reads each .glb without any library and checks it against the triangle and size budgets in
   assets/models/manifest.json (tris per model; 300 KB per file). */
import fs from 'node:fs';

export function inspect(file) {
  const data = fs.readFileSync(file);
  if (data.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file}: not a glb`);
  const gltf = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString('utf8'));
  let tris = 0;
  const names = [];
  const walk = i => {
    const n = gltf.nodes[i];
    if (n.name) names.push(n.name);
    if (n.mesh !== undefined) for (const p of gltf.meshes[n.mesh].primitives) tris += gltf.accessors[p.indices ?? p.attributes.POSITION].count / 3;
    for (const c of n.children ?? []) walk(c);
  };
  for (const i of gltf.scenes[0].nodes) walk(i);
  const materials = (gltf.materials ?? []).map(m => m.name);
  return { bytes: data.length, tris, names, materials };
}

export const MAX_BYTES = 300e3;
export const KNOWN_MATERIALS = ['stone', 'gold', 'glaze', 'cloth', 'glow'];

export function check(rootUrl) {
  const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', rootUrl), 'utf8'));
  const problems = [], report = [];
  let total = 0;
  for (const [id, m] of Object.entries(manifest.models)) {
    const file = new URL(m.path, rootUrl);
    if (!fs.existsSync(file)) { problems.push(`${id}: missing ${m.path}`); continue; }
    const info = inspect(file);
    total += info.bytes;
    if (info.bytes > MAX_BYTES) problems.push(`${id}: ${info.bytes} bytes > ${MAX_BYTES}`);
    if (info.tris > m.tris) problems.push(`${id}: ${info.tris} triangles > ${m.tris}`);
    for (const mat of info.materials) if (!KNOWN_MATERIALS.includes(mat)) problems.push(`${id}: unknown material ${mat}`);
    report.push(`${id.padEnd(22)} ${String(Math.round(info.bytes / 1024)).padStart(4)} KB ${String(info.tris).padStart(6)} tris  [${info.materials.join(',')}]`);
  }
  report.push(`total ${Math.round(total / 1024)} KB`);
  return { problems, report };
}
