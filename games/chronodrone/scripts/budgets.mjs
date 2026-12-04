/* Reads a .glb without any library and checks it against the P2 budgets. */
import fs from 'node:fs';

export function inspect(file) {
  const data = fs.readFileSync(file);
  if (data.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file}: not a glb`);
  const gltf = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString('utf8'));
  const count = index => {
    const node = gltf.nodes[index];
    let triangles = 0, draws = 0;
    for (const p of node.mesh === undefined ? [] : gltf.meshes[node.mesh].primitives) {
      triangles += gltf.accessors[p.indices ?? p.attributes.POSITION].count / 3;
      draws++;
    }
    for (const child of node.children ?? []) {
      const sub = count(child);
      triangles += sub.triangles;
      draws += sub.draws;
    }
    return { triangles, draws };
  };
  const roots = Object.fromEntries(gltf.scenes[0].nodes.map(i => [gltf.nodes[i].name, count(i)]));
  return { bytes: data.length, roots, names: gltf.nodes.map(n => n.name) };
}

export const BUDGETS = {
  'drones.glb': { bytes: 900e3, node: name => name.endsWith('_lod1') ? 600 : 3000 },
  'props.glb': { bytes: 500e3, node: () => 2000 },
  'hangar.glb': { bytes: 2.5e6, node: () => 60000, total: 80000, draws: 24 },
  ...Object.fromEntries(['giza', 'colosseum', 'fjord', 'kyoto', 'workshop', 'steam', 'jade', 'neon', 'shard', 'abyss', 'selene', 'paper', 'dino', 'fracture'].map(id => [`world_${id}.glb`, { bytes: 2.5e6, node: () => 40000, total: 80000, draws: 24 }]))
};

export function check(dir) {
  const problems = [], report = [];
  for (const [file, budget] of Object.entries(BUDGETS)) {
    const info = inspect(new URL(file, dir));
    const total = Object.values(info.roots).reduce((n, r) => n + r.triangles, 0);
    const draws = Object.values(info.roots).reduce((n, r) => n + r.draws, 0);
    if (info.bytes > budget.bytes) problems.push(`${file}: ${info.bytes} bytes > ${budget.bytes}`);
    if (budget.total && total > budget.total) problems.push(`${file}: ${total} triangles > ${budget.total}`);
    if (budget.draws && draws > budget.draws) problems.push(`${file}: ${draws} draw calls > ${budget.draws}`);
    for (const [name, r] of Object.entries(info.roots)) {
      if (r.triangles > budget.node(name)) problems.push(`${file}/${name}: ${r.triangles} triangles > ${budget.node(name)}`);
    }
    report.push(`${file}: ${(info.bytes / 1024).toFixed(0)} kB, ${total} triangles, ${draws} draw calls`);
  }
  return { problems, report };
}
