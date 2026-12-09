/* Reads a .glb without any library and checks it against size / triangle budgets and the hardpoint convention. */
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
    for (const child of node.children ?? []) { const s = count(child); triangles += s.triangles; draws += s.draws; }
    return { triangles, draws };
  };
  const roots = Object.fromEntries(gltf.scenes[0].nodes.map(i => [gltf.nodes[i].name, count(i)]));
  const triangles = Object.values(roots).reduce((n, r) => n + r.triangles, 0);
  const draws = Object.values(roots).reduce((n, r) => n + r.draws, 0);
  return { bytes: data.length, roots, triangles, draws, names: gltf.nodes.map(n => n.name) };
}

const ship = { bytes: 1000e3, triangles: 9000, draws: 18, names: ['mount_turret_1', 'propeller_left', 'propeller_right', 'chimney_1', 'figurehead_1'] };
export const BUDGETS = {
  'airships/skiff_corsair.glb': { ...ship, triangles: 13000, names: [...ship.names, 'mount_turret_2'] },
  'airships/cruiser_tesla.glb': { ...ship, triangles: 16000, names: [...ship.names, 'mount_turret_3', 'mount_tesla_1'] },
  'airships/dreadnought_sovereign.glb': { ...ship, triangles: 26000, names: [...ship.names, 'mount_turret_2', 'mount_gatling_1'] },
  'airships/frigate_gale.glb': { ...ship, triangles: 14000, names: [...ship.names, 'mount_turret_2', 'mount_turret_3'] },
  'airships/battlecruiser_tempest.glb': { ...ship, triangles: 22000, names: [...ship.names, 'mount_turret_4', 'mount_tesla_1'] },
  'airships/leviathan_colossus.glb': { ...ship, bytes: 1500e3, triangles: 40000, names: [...ship.names, 'mount_turret_6', 'mount_gatling_2'] },
  'airships/carrier_halcyon.glb': { ...ship, bytes: 1400e3, triangles: 38000, draws: 20, names: [...ship.names, 'mount_turret_4', 'mount_gatling_2'] },
  'airships/monitor_bastion.glb': { ...ship, triangles: 24000, names: [...ship.names, 'mount_turret_2', 'mount_gatling_2'] },
  'airships/destroyer_kestrel.glb': { ...ship, bytes: 500e3, triangles: 8000, draws: 14, names: [...ship.names, 'mount_turret_4'] },
  'airships/lcruiser_marlin.glb': { ...ship, bytes: 600e3, triangles: 11000, draws: 14, names: [...ship.names, 'mount_turret_4'] },
  'airships/hcruiser_warden.glb': { ...ship, bytes: 700e3, triangles: 14000, draws: 14, names: [...ship.names, 'mount_turret_3'] },
  'airships/battleship_monarch.glb': { ...ship, bytes: 800e3, triangles: 18000, draws: 14, names: [...ship.names, 'mount_turret_3'] },
  'turrets/turret_n1.glb': { bytes: 100e3, triangles: 900, draws: 8, names: ['barrels'] },
  'turrets/turret_n2.glb': { bytes: 100e3, triangles: 1400, draws: 8, names: ['barrels'] },
  'turrets/turret_n3.glb': { bytes: 100e3, triangles: 1800, draws: 8, names: ['barrels'] },
  'turrets/turret_n4.glb': { bytes: 100e3, triangles: 1800, draws: 8, names: ['barrels'] },
  'turrets/turret_flak.glb': { bytes: 100e3, triangles: 1300, draws: 8, names: ['barrels'] },
  'turrets/turret_twin.glb': { bytes: 100e3, triangles: 1700, draws: 8, names: ['barrels'] },
  'turrets/turret_quad.glb': { bytes: 140e3, triangles: 2800, draws: 8, names: ['barrels'] },
  'turrets/turret_triple.glb': { bytes: 120e3, triangles: 2200, draws: 8, names: ['barrels'] },
  'turrets/tesla_coil.glb': { bytes: 160e3, triangles: 2600, draws: 8, names: ['arc_tip'] },
  'turrets/gatling.glb': { bytes: 100e3, triangles: 700, draws: 8, names: ['barrels'] },
  'islands/island_a.glb': { bytes: 100e3, triangles: 1500, draws: 8, names: [] },
  'islands/island_b.glb': { bytes: 100e3, triangles: 1500, draws: 8, names: [] },
  'islands/island_c.glb': { bytes: 100e3, triangles: 1500, draws: 8, names: [] }
};

export function check(dir) {
  const problems = [], report = [];
  for (const [file, b] of Object.entries(BUDGETS)) {
    const url = new URL(file, dir);
    if (!fs.existsSync(url)) { problems.push(`${file}: missing`); continue; }
    const info = inspect(url);
    report.push(`${file.padEnd(40)} ${String(info.bytes).padStart(7)} B  ${String(info.triangles).padStart(5)} tris  ${info.draws} draws`);
    if (info.bytes > b.bytes) problems.push(`${file}: ${info.bytes} bytes > ${b.bytes}`);
    if (info.triangles > b.triangles) problems.push(`${file}: ${info.triangles} triangles > ${b.triangles}`);
    if (info.draws > b.draws) problems.push(`${file}: ${info.draws} draw calls > ${b.draws}`);
    for (const n of b.names) if (!info.names.includes(n)) problems.push(`${file}: missing node ${n}`);
  }
  return { problems, report };
}
