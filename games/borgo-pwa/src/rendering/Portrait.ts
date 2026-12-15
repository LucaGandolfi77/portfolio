import * as THREE from 'three';
import { GeoBatch } from '../world/batch';
import { complexions, hairColors, eyeColors, fabricColors, type Portrait } from '../game/appearance';
import { hairModel } from './HairModels';
import { applyLegacyPortrait } from './LegacyPortrait';

const material = new THREE.MeshLambertMaterial({ vertexColors: true });
const skins = [0xd8a77d, 0x3f5670, 0xf1e8d4, 0x3a3028, 0x3f2a1b];
const rgb = (n: number) => new THREE.Color(n);
type Surface = { forearm: boolean; attr: THREE.BufferAttribute; original: Float32Array; slots: Int8Array; factors: Float32Array };
const surfaces = new WeakMap<THREE.Object3D, Surface[]>();
const originals = new WeakMap<THREE.Object3D, { scale: THREE.Vector3; signature: string }>();

function getSurfaces(group: THREE.Object3D): Surface[] {
  const cached = surfaces.get(group);
  if (cached) return cached;
  const refs = skins.map(rgb);
  const result: Surface[] = [];
  group.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    const attr = o.geometry.getAttribute('color') as THREE.BufferAttribute | undefined;
    if (!attr) return;
    const original = Float32Array.from(attr.array);
    const slots = new Int8Array(attr.count).fill(-1);
    const factors = new Float32Array(attr.count);
    for (let i = 0; i < attr.count; i++) {
      const r = original[3*i], g = original[3*i+1], b = original[3*i+2];
      let best = Infinity, slot = -1, factor = 1;
      refs.forEach((c, j) => {
        const f = (r*c.r + g*c.g + b*c.b) / Math.max(0.00001, c.r*c.r+c.g*c.g+c.b*c.b);
        const error = (r-c.r*f)**2 + (g-c.g*f)**2 + (b-c.b*f)**2;
        if (error < best) { best = error; slot = j; factor = f; }
      });
      if (best < 0.000001 && factor > 0.65 && factor < 1.25) { slots[i] = slot; factors[i] = factor; }
    }
    let parent: THREE.Object3D | null = o.parent;
    let forearm = false;
    while (parent && parent !== group) {
      if (parent.name.startsWith('modular_forearm_')) forearm = true;
      parent = parent.parent;
    }
    result.push({ forearm, attr, original, slots, factors });
  });
  surfaces.set(group, result);
  return result;
}

function removePart(parent: THREE.Object3D, name: string) {
  let old = parent.getObjectByName(name);
  while (old && old !== parent) {
    old.removeFromParent();
    old.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    old = parent.getObjectByName(name);
  }
}

export function applyPortrait(group: THREE.Object3D, portrait: Portrait) {
  const head = group.getObjectByName('modular_head');
  const body = group.getObjectByName('modular_body');
  if (!head || !body) { applyLegacyPortrait(group, portrait); return; }
  const { appearance: a } = portrait;
  const signature = JSON.stringify(portrait);
  let base = originals.get(group);
  if (!base) {
    base = { scale: group.scale.clone(), signature: '' };
    originals.set(group, base);
  }
  if (base.signature === signature) return;
  const targets = [
    rgb(complexions[a.skin]), rgb(a.bottom === 'skirt' ? complexions[a.skin] : fabricColors[a.bottomColor]),
    rgb(fabricColors[a.topColor]), rgb(fabricColors[a.shoeColor]), rgb(fabricColors[a.shoeColor]).multiplyScalar(0.65)
  ];
  for (const { forearm, attr, slots, factors } of getSurfaces(group)) {
    for (let i = 0; i < attr.count; i++) {
      const slot = slots[i];
      if (slot < 0) continue;
      const c = forearm && slot === 2 && (a.top === 'tee' || (a.season === 'summer' && a.top !== 'knit')) ? targets[0] : targets[slot], f = factors[i];
      attr.setXYZ(i, c.r*f, c.g*f, c.b*f);
    }
    attr.needsUpdate = true;
  }
  group.scale.copy(base.scale);
  group.scale.y *= 0.91 + a.height * 0.045;
  const width = 0.88 + a.build * 0.06;
  body.scale.set(width, 1, 0.95 + a.build * 0.025);
  const shape = { oval: [1,1,1], round: [1.12,0.93,1], angular: [1.08,0.98,0.93], long: [0.92,1.12,1] }[a.face];
  head.scale.set(1.13*shape[0]/width, 1.13*shape[1], 1.13*shape[2]);
  removePart(head, 'personal');
  removePart(head, 'style-hair');
  removePart(body, 'style-clothes');
  for (const side of [-1,1]) {
    const shoulder = group.getObjectByName('modular_shoulder_' + side);
    if (shoulder) removePart(shoulder, 'style-sleeve');
    const shin = group.getObjectByName('modular_shin_' + side);
    if (shin) removePart(shin, 'style-shoe');
  }
  const b = new GeoBatch(), hair = hairColors[a.hair], skin = complexions[a.skin];
  function oval(batch: GeoBatch, x: number, y: number, z: number, w: number, h: number, d: number, c: number) {
    batch.add(new THREE.SphereGeometry(1, 12, 8), c, batch.matrix(x,y,z,0,0,0,w,h,d));
  }
  for (const s of [-1,1]) {
    oval(b, s*0.061, 0.05, 0.156, 0.036, 0.023, 0.018, 0xf4efe6);
    oval(b, s*0.060, 0.05, 0.173, 0.016, 0.019, 0.008, eyeColors[a.eyes]);
    oval(b, s*0.060, 0.05, 0.180, 0.007, 0.011, 0.004, 0x292321);
    const thick = a.brow === 'thick' ? 0.024 : a.brow === 'thin' ? 0.008 : 0.015;
    b.box(0.068, thick, 0.014, s*0.065, 0.088, 0.162, hair, 0, 0, s*(a.brow === 'arched' ? 0.25 : -0.1));
    if (a.freckles) for (let i=0;i<5;i++)
      oval(b, s*(0.035+i*0.019), -0.012+Math.sin(i*2)*0.012, 0.159-i*0.003, 0.006,0.005,0.004,0x985e3e);
    if (a.wrinkles) for (let i=0;i<a.wrinkles;i++) {
      b.box(0.04,0.003,0.005,s*0.098,0.025-i*0.012,0.159,0xa77660,0,0,-s*0.2);
      b.box(0.067,0.003,0.005,s*0.039,0.115+i*0.018,0.147-i*0.009,0xa77660);
    }
  }
  const nose = {small:[0.022,0.035],medium:[0.029,0.047],wide:[0.044,0.045],prominent:[0.03,0.069]}[a.nose];
  oval(b,0,0.005,0.164,nose[0],0.046,nose[1],skin);
  oval(b,0,-0.063,0.154,0.039,0.009,0.012,0x995944);
  if (a.beardStyle !== 'none') {
    if (a.beardStyle === 'full') oval(b,0,-0.091,0.067,0.126,0.077,0.113,hair);
    if (a.beardStyle === 'stubble') for (let i=0;i<32;i++) {
      const x = ((i*17)%31/31-0.5)*0.22, y = -0.07-(i%7)*0.009;
      oval(b,x,y,0.152-Math.abs(x)*0.13,0.006,0.006,0.005,hair);
    }
    if (a.beardStyle === 'moustache' || a.beardStyle === 'full' || a.beardStyle === 'goatee')
      oval(b,0,-0.043,0.168,0.061,0.016,0.017,hair);
    if (a.beardStyle === 'goatee') oval(b,0,-0.095,0.137,0.05,0.045,0.043,hair);
  }
  const modeledHair = hairModel(a.cut, hair, material);
  if (a.cut !== 'shaved' && !modeledHair) {
    b.add(new THREE.SphereGeometry(0.177,16,10,0,Math.PI*2,0,Math.PI*0.54),hair,
      b.matrix(0,0.047,-0.012,-0.32,0,0,1.04,1.08,1.06));
    if (a.cut === 'curly' || a.cut === 'waves') for (let i=0;i<15;i++) {
      const q = i*Math.PI*2/15;
      oval(b,0.14*Math.sin(q),0.17+0.026*Math.sin(3*q),0.14*Math.cos(q)-0.02,
        a.cut === 'curly' ? 0.066 : 0.075,0.072,0.065,hair);
    }
    if (a.cut === 'long' || a.cut === 'bob' || a.cut === 'braid') {
      const length = a.cut === 'bob' ? 0.19 : 0.30;
      oval(b,0,0.015,-0.125,0.17,length,0.095,hair);
      for (const s of [-1,1]) oval(b,s*0.15,0.015,0,0.05,length*0.8,0.10,hair);
    }
    if (a.cut === 'bun') oval(b,0,0.19,-0.17,0.11,0.105,0.11,hair);
    if (a.cut === 'braid') for (let i=0;i<5;i++)
      oval(b,Math.sin(i*2)*0.024,-0.10-i*0.049,-0.19,0.053-i*0.005,0.058,0.055,hair);
  }
  if (a.glasses) {
    for (const s of [-1,1]) {
      b.add(new THREE.TorusGeometry(0.051,0.006,5,18),0x302a2b,b.matrix(s*0.071,0.05,0.201));
      b.box(0.013,0.012,0.18,s*0.158,0.05,0.11,0x513228,0,-s*0.34);
    }
    b.box(0.04,0.01,0.01,0,0.05,0.202,0x513228);
  }
  const face = b.build(material);
  if (face) { face.name = 'personal'; head.add(face); }
  if (modeledHair) { modeledHair.name = 'style-hair'; head.add(modeledHair); }

  const clothes = new GeoBatch();
  const layer = fabricColors[a.layerColor], accent = fabricColors[a.accessoryColor];
  if (a.top === 'shirt') {
    clothes.box(0.025,0.39,0.018,0,1.31,0.168,0xd1c2a8);
    for (let i=0;i<4;i++) clothes.sphere(0.013,0,1.15+i*0.09,0.183,0x695b46,0);
    for (const s of [-1,1]) clothes.box(0.085,0.075,0.025,s*0.058,1.54,0.153,0xf1e8d4,0,0,s*0.5);
  } else if (a.top === 'knit') {
    for (let i=-3;i<=3;i++) clothes.box(0.012,0.37,0.014,i*0.05,1.31,0.166,fabricColors[a.topColor]);
  }
  const hasLayer = a.layer !== 'none' || a.season === 'winter' || a.season === 'autumn' || a.season === 'spring';
  if (hasLayer) {
    const length = a.layer === 'coat' || a.season === 'winter' ? 0.67 : 0.45;
    clothes.add(new THREE.CylinderGeometry(0.265,0.215,length,10), layer,
      clothes.matrix(0,1.55-length/2,0,0,0,0,1,1,0.68));
    // Front panels reveal the shirt between the lapels.
    clothes.box(0.095,length*0.88,0.025,0,1.54-length/2,0.178,fabricColors[a.topColor]);
    for (const s of [-1,1]) clothes.box(0.055,0.18,0.025,s*0.063,1.48,0.185,layer,0,0,s*0.3);
  }
  for (const side of [-1, 1]) {
    const shoulder = group.getObjectByName('modular_shoulder_' + side);
    const forearm = group.getObjectByName('modular_forearm_' + side);
    if (hasLayer && shoulder && forearm) {
      for (const [joint, length, radius] of [[shoulder, 0.30, 0.083], [forearm, 0.26, 0.071]] as const) {
        const sleeve = new GeoBatch();
        sleeve.cylinder(radius, radius*0.9, length, 9, 0, -length/2, 0, layer);
        const mesh = sleeve.build(material);
        if (mesh) { mesh.name = 'style-sleeve'; joint.add(mesh); }
      }
    }
    const shin = group.getObjectByName('modular_shin_' + side);
    if (shin) {
      const shoe = new GeoBatch();
      if (a.shoes === 'boots') {
        shoe.cylinder(0.096,0.09,0.18,10,0,-0.27,0,fabricColors[a.shoeColor]);
        shoe.cylinder(0.101,0.101,0.035,10,0,-0.19,0,fabricColors[a.shoeColor]);
      } else if (a.shoes === 'sneakers') {
        for (let i=0;i<3;i++) shoe.box(0.105,0.012,0.018,0,-0.326-i*0.008,0.085+i*0.035,0xe9dfca);
      } else {
        shoe.box(0.12,0.025,0.045,0,-0.328,0.115,fabricColors[a.shoeColor]);
      }
      const mesh = shoe.build(material);
      if (mesh) { mesh.name = 'style-shoe'; shin.add(mesh); }
    }
  }
  if (a.bottom === 'skirt') {
    clothes.add(new THREE.CylinderGeometry(0.205,0.345,0.46,12), fabricColors[a.bottomColor],
      clothes.matrix(0,0.79,0,0,0,0,1,1,0.8));
  }
  if (a.scarf || a.season === 'winter') {
    clothes.cylinder(0.11,0.13,0.10,10,0,1.61,0,accent);
    clothes.box(0.072,0.26,0.022,0.055,1.47,0.18,accent,0,0,-0.12);
  }
  if (a.watch) {
    // The wrist accessory follows the animated forearm.
    const wrist = group.getObjectByName('modular_shoulder_-1')?.children.find(c => c instanceof THREE.Group);
    if (wrist) {
      const w = new GeoBatch();
      w.cylinder(0.059,0.059,0.035,10,0,-0.25,0,accent);
      w.box(0.055,0.04,0.023,0,-0.25,0.056,0xd2ad5c);
      const m = w.build(material); if (m) { m.name = 'style-sleeve'; wrist.add(m); }
    }
  }
  const clothing = clothes.build(material);
  if (clothing) { clothing.name = 'style-clothes'; body.add(clothing); }
  base.signature = signature;
}
