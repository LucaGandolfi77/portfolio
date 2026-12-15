import * as THREE from 'three';
import { GeoBatch } from '../world/batch';
import { complexions, hairColors, type Portrait } from '../game/appearance';
import wardrobe from '../content/outfits.json';
import { dress } from '../world/home';

// Record indices once, before a new colour can mask the original swatch.
const skinBase = 0xd8a77d;
const hairBase = wardrobe.player.hair;
const accents = new THREE.MeshLambertMaterial({ vertexColors: true });
const recolor = new WeakMap<THREE.Object3D, (skin: number, hair: number) => void>();

function tint(hex: number, factor: number) {
  const rgb = new THREE.Color(hex).convertLinearToSRGB().multiplyScalar(factor);
  return new THREE.Color(rgb.getHex(THREE.LinearSRGBColorSpace));
}

function surface(group: THREE.Object3D) {
  const actions: ((palette: THREE.Color[]) => void)[] = [];
  const factors = [1, 1.065, 1.13, 1.05, 1.11];
  const palette = (skin: number, hair: number) => [
    new THREE.Color(skin),
    tint(skin, 0.84),
    tint(skin, 0.94),
    ...factors.map((f) => tint(hair, f)),
    new THREE.Color(hair).multiplyScalar(0.9)
  ];
  const source = palette(skinBase, hairBase);
  const v = new THREE.Color();
  group.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh)) return;
    const attr = mesh.geometry.getAttribute('color');
    if (!attr) return;
    const indices: number[] = [];
    for (let i = 0; i < attr.count; i++) {
      v.fromBufferAttribute(attr, i);
      const n = source.findIndex(
        (c) => Math.abs(v.r - c.r) + Math.abs(v.g - c.g) + Math.abs(v.b - c.b) < 0.00004
      );
      if (n !== -1) indices.push(i, n);
    }
    if (!indices.length) return;
    actions.push((colors) => {
      for (let j = 0; j < indices.length; j += 2) {
        const c = colors[indices[j + 1]];
        attr.setXYZ(indices[j], c.r, c.g, c.b);
      }
      attr.needsUpdate = true;
    });
  });
  return (skin: number, hair: number) => {
    const colors = palette(skin, hair);
    for (const apply of actions) apply(colors);
  };
}

export function applyLegacyPortrait(group: THREE.Object3D, { appearance: a, outfit }: Portrait) {
  const head = group.getObjectByName('player_head')!;
  const old = head.getObjectByName('personal') as THREE.Mesh | undefined;
  if (old) {
    head.remove(old);
    old.geometry.dispose();
  }
  dress(group, outfit);
  if (!recolor.has(group)) recolor.set(group, surface(group));
  const hair = hairColors[a.hair];
  recolor.get(group)!(complexions[a.skin], hair);
  const b = new GeoBatch();
  function oval(x: number, y: number, z: number, w: number, h: number, d: number, c = hair) {
    b.add(new THREE.SphereGeometry(1, 12, 8), c, b.matrix(x, y, z, 0, 0, 0, w, h, d));
  }
  if (a.cut === 'bun') {
    oval(0, 0.214, -0.168, 0.126, 0.112, 0.12);
    oval(0, 0.172, -0.153, 0.117, 0.037, 0.111, 0xb14832);
  }
  if (a.cut === 'bob') {
    oval(0, 0.012, -0.11, 0.212, 0.211, 0.14);
    for (const side of [-1, 1]) oval(side * 0.166, 0.029, 0.012, 0.061, 0.195, 0.118);
  }
  if (a.cut === 'waves') {
    for (let i = 0; i < 13; i++) {
      const angle = (i * Math.PI * 2) / 13;
      oval(
        0.14 * Math.sin(angle),
        0.161 + 0.028 * Math.sin(3 * angle),
        0.145 * Math.cos(angle),
        0.078,
        0.088,
        0.074
      );
    }
    oval(0, 0.21, 0, 0.175, 0.094, 0.167);
  }
  if (a.beard) {
    oval(0, -0.093, 0.059, 0.139, 0.084, 0.119, tint(hair, 1.12).getHex());
    oval(0, -0.059, 0.179, 0.046, 0.009, 0.008, 0xe59377);
  }
  if (a.glasses) {
    for (const s of [-1, 1]) {
      b.add(new THREE.TorusGeometry(0.053, 0.006, 5, 20), 0x302a2b, b.matrix(s * 0.071, 0.036, 0.201));
      b.box(0.013, 0.012, 0.197, s * 0.158, 0.042, 0.105, 0x70412a, 0, -s * 0.34);
    }
    b.box(0.04, 0.011, 0.011, 0, 0.043, 0.202, 0x513228);
  }
  const mesh = b.build(accents);
  if (mesh) {
    mesh.name = 'personal';
    head.add(mesh);
  }
}
