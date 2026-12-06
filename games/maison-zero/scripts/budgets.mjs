/* Reads .glb files without any library, checks them against the phone budgets and the anchor
 * contract. Also the single place that says which Blender files the manifest lists. */
import fs from 'node:fs';
import path from 'node:path';

export const MANIFEST = {
  v: 1,
  mannequins: { classic: { src: 'models/mannequins/mannequin_classic.glb' } },
  garments: {
    opera: { src: 'models/garments/coat_opera.glb', anchor: 'anchor_outerwear' },
    platform: { src: 'models/garments/boot_platform.glb', anchor: 'anchor_footwear' },
    hat: { src: 'models/garments/hat_wide.glb', anchor: 'anchor_head' },
    collar: { src: 'models/garments/collar_brass.glb', anchor: 'anchor_torso' }
  },
  textures: {
    boucle: { normal: 'textures/boucle_n.png' },
    twill: { normal: 'textures/twill_n.png' },
    basket: { normal: 'textures/basket_n.png' }
  }
};

export const BUDGETS = { mannequin: { bytes: 250e3, triangles: 8000 }, garment: { bytes: 200e3, triangles: 5000 }, texture: { bytes: 300e3 } };
export const REQUIRED_NODES = ['anchor_head', 'anchor_torso', 'anchor_outerwear', 'anchor_legs', 'anchor_footwear',
  'pivot_leg_L', 'pivot_leg_R', 'pivot_arm_L', 'pivot_arm_R'];

export function inspect(file) {
  const data = fs.readFileSync(file);
  if (data.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file}: not a glb`);
  const gltf = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString('utf8'));
  let triangles = 0;
  for (const mesh of gltf.meshes || []) for (const p of mesh.primitives) triangles += gltf.accessors[p.indices ?? p.attributes.POSITION].count / 3;
  const uses = new Map();
  for (const n of gltf.nodes || []) if (n.mesh !== undefined) uses.set(n.mesh, (uses.get(n.mesh) || 0) + 1);
  return {
    bytes: data.length, triangles, names: (gltf.nodes || []).map(n => n.name),
    materials: (gltf.materials || []).map(m => m.name), hasUV: (gltf.meshes || []).every(m => m.primitives.every(p => 'TEXCOORD_0' in p.attributes))
  };
}

export function check(assetsDir) {
  const problems = [], report = [];
  for (const [kind, list] of [['mannequin', MANIFEST.mannequins], ['garment', MANIFEST.garments]]) {
    for (const [id, e] of Object.entries(list)) {
      const file = path.join(assetsDir, e.src);
      if (!fs.existsSync(file)) { problems.push(`${id}: missing ${e.src}`); continue; }
      const info = inspect(file);
      const b = BUDGETS[kind];
      report.push(`${kind} ${id}: ${Math.round(info.bytes / 1024)} kB, ${Math.round(info.triangles)} triangles, materials ${info.materials.join('/')}`);
      if (info.bytes > b.bytes) problems.push(`${id}: ${info.bytes} bytes > ${b.bytes}`);
      if (info.triangles > b.triangles) problems.push(`${id}: ${info.triangles} triangles > ${b.triangles}`);
      if (kind === 'mannequin') for (const n of REQUIRED_NODES) if (!info.names.includes(n)) problems.push(`${id}: missing node ${n}`);
    }
  }
  for (const [kind, e] of Object.entries(MANIFEST.textures)) {
    const file = path.join(assetsDir, e.normal);
    if (!fs.existsSync(file)) { problems.push(`texture ${kind}: missing`); continue; }
    const bytes = fs.statSync(file).size;
    report.push(`texture ${kind}: ${Math.round(bytes / 1024)} kB`);
    if (bytes > BUDGETS.texture.bytes) problems.push(`texture ${kind}: ${bytes} bytes`);
  }
  return { problems, report };
}
