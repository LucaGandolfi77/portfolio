/* Reads each .glb without any library and checks it against the triangle and size budgets. */
import fs from 'node:fs';

export function inspect(file) {
  const data = fs.readFileSync(file);
  if (data.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file}: not a glb`);
  const gltf = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString('utf8'));
  const tris = n => (n.mesh === undefined ? 0 : gltf.meshes[n.mesh].primitives.reduce((t, p) => t + gltf.accessors[p.indices ?? p.attributes.POSITION].count / 3, 0))
    + (n.children ?? []).reduce((t, c) => t + tris(gltf.nodes[c]), 0);
  const roots = Object.fromEntries(gltf.scenes[0].nodes.map(i => [gltf.nodes[i].name, tris(gltf.nodes[i])]));
  return { bytes: data.length, roots, animations: (gltf.animations ?? []).map(a => a.name) };
}

const CLIPS = ['attack', 'hit', 'idle', 'run', 'ult'];
/* per-root triangle limits: enemies are drawn hundreds of times, so they stay small */
export const BUDGETS = {
  'enemies.glb': { bytes: 700e3, root: name => (name.endsWith('brute') ? 2000 : 1100) },
  'abilities.glb': { bytes: 1.1e6, root: () => 3500 },
  'moba.glb': { bytes: 700e3, root: name => (name.startsWith('keep') ? 4000 : name.startsWith('tower') ? 2000 : 1300) },
  'story.glb': { bytes: 600e3, root: () => 2600 },
  'ship.glb': { bytes: 250e3, root: () => 2000 },
  'bosses.glb': { bytes: 500e3, root: () => 5000 },
  ...Object.fromEntries(['fogbone', 'ember', 'frostmast', 'fortress'].map(id => [`${id}.glb`, { bytes: 300e3, root: () => 1200 }])),
  'shoals.glb': { bytes: 400e3, root: () => 1200 },
  'gear.glb': { bytes: 150e3, root: () => 600 },
  ...Object.fromEntries(['marla', 'kenji', 'pip', 'bruno', 'ines', 'otto', 'rhea', 'sable'].map(id => [`crew_${id}.glb`, { bytes: 400e3, root: () => 6500, clips: CLIPS }])),
};

export function check(dir) {
  const problems = [], report = [];
  for (const [file, b] of Object.entries(BUDGETS)) {
    const info = inspect(new URL(file, dir));
    if (info.bytes > b.bytes) problems.push(`${file}: ${info.bytes} bytes > ${b.bytes}`);
    for (const [name, t] of Object.entries(info.roots)) if (t > b.root(name)) problems.push(`${file}/${name}: ${t} triangles > ${b.root(name)}`);
    for (const c of b.clips ?? []) if (!info.animations.includes(c)) problems.push(`${file}: missing clip ${c}`);
    report.push(`${file.padEnd(16)} ${String(Math.round(info.bytes / 1024)).padStart(4)} KB  ${Object.entries(info.roots).map(([n, t]) => `${n}:${t}`).join(' ')}`);
  }
  return { problems, report };
}
