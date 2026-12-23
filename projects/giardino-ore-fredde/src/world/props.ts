import * as THREE from "three";
import { kitProp } from "./kit";

const mat = (color: number, roughness = 0.9, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: true });

const glowMat = (color: number, intensity = 1.5) =>
  new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.35,
    metalness: 0.05,
    flatShading: true
  });

const glassMat = (tint = 0xbfe6e0, opacity = 0.28) =>
  new THREE.MeshStandardMaterial({
    color: tint,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity,
    flatShading: true
  });

function box(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function cyl(
  parent: THREE.Object3D,
  rt: number,
  rb: number,
  h: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  seg = 12
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function sphere(
  parent: THREE.Object3D,
  r: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  sx = 1,
  sy = 1,
  sz = 1
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), material);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/* ------------------------------------------------------------- prop kit */

export function createGreenhouse(accent = 0xc96f4a): THREE.Group {
  const kit = kitProp("greenhouse", { accent });
  if (kit) return kit;
  const g = new THREE.Group();
  const wood = mat(0x5a3f2d);
  const iron = mat(0x2c3a36, 0.6, 0.35);
  const glass = glassMat(0xcfe6dc, 0.3);
  const wall = mat(0x7a4a38);
  box(g, 3.8, 0.7, 2.6, wall, 0, 0.35, 0);
  box(g, 3.6, 1.5, 2.4, glass, 0, 1.45, 0);
  for (const x of [-1.8, -0.6, 0.6, 1.8]) {
    for (const z of [-1.2, 1.2]) box(g, 0.09, 2.0, 0.09, iron, x, 1.35, z);
  }
  box(g, 0.09, 2.0, 0.09, iron, 0, 1.35, 1.2);
  for (const y of [0.72, 2.2]) {
    box(g, 3.8, 0.08, 0.08, iron, 0, y, 1.22);
    box(g, 3.8, 0.08, 0.08, iron, 0, y, -1.22);
    box(g, 0.08, 0.08, 2.5, iron, 1.82, y, 0);
    box(g, 0.08, 0.08, 2.5, iron, -1.82, y, 0);
  }
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 2.5), glassMat(0xd8eadf, 0.36));
  roofL.position.set(-0.9, 2.62, 0);
  roofL.rotation.z = 0.62;
  g.add(roofL);
  const roofR = roofL.clone();
  roofR.position.x = 0.9;
  roofR.rotation.z = -0.62;
  g.add(roofR);
  box(g, 3.8, 0.1, 0.12, iron, 0, 3.34, 0);
  box(g, 0.78, 1.35, 0.08, mat(0x3a2a20), -0.6, 1.35, 1.26);
  box(g, 0.62, 1.2, 0.05, glassMat(0xffd27a, 0.4), -0.6, 1.38, 1.3);
  // interni visibili oltre il vetro: bancone, vasi, lampada calda
  box(g, 2.2, 0.55, 0.6, wood, 0.5, 0.95, 0.2);
  for (const x of [-0.2, 0.4, 1.0, 1.4]) {
    cyl(g, 0.13, 0.1, 0.2, mat(0xb5663e), x, 1.32, 0.2);
    sphere(g, 0.11, mat(x === 0.4 ? 0xe3b23c : 0x7d9a63), x, 1.48, 0.2, 1, 0.8, 1);
  }
  sphere(g, 0.16, glowMat(0xffd27a, 2.2), 0.5, 2.5, 0, 1, 1, 1);
  cyl(g, 0.015, 0.015, 0.5, iron, 0.5, 2.8, 0);
  return g;
}

export function createPearTree(): THREE.Group {
  const kit = kitProp("pearTree");
  if (kit) return kit;
  const g = new THREE.Group();
  const bark = mat(0x4a3828);
  const leaf = mat(0x667f4a);
  const leaf2 = mat(0x7d9457);
  const trunk = cyl(g, 0.24, 0.42, 2.4, bark, 0, 1.2, 0, 9);
  trunk.rotation.z = 0.08;
  const branches: Array<[number, number, number, number, number]> = [
    [0.9, 2.7, 0.2, 0.6, 0.3],
    [-0.8, 2.9, -0.2, -0.55, -0.5],
    [0.2, 3.2, -0.6, 0.15, -0.7],
    [-0.3, 3.4, 0.5, -0.2, 0.6]
  ];
  for (const [x, y, z, rz, rx] of branches) {
    const b = cyl(g, 0.09, 0.16, 1.7, bark, x * 0.6, y, z * 0.6, 7);
    b.rotation.z = rz;
    b.rotation.x = rx;
  }
  const blobs: Array<[number, number, number, number]> = [
    [0.9, 3.9, 0.2, 1.15], [-0.95, 4.0, -0.3, 1.05], [0.1, 4.4, -0.7, 1.0],
    [-0.3, 4.3, 0.8, 0.95], [0.5, 4.5, 0.1, 0.9], [-0.4, 4.6, -0.1, 0.85]
  ];
  blobs.forEach(([x, y, z, r], i) => sphere(g, r, i % 2 ? leaf : leaf2, x, y, z, 1, 0.8, 1));
  // assi del pero e casa degli uccelli
  box(g, 0.36, 0.34, 0.34, mat(0x8b6a4a), -0.85, 2.5, 0.5);
  const roof = cyl(g, 0.02, 0.38, 0.3, mat(0x6a4632), -0.85, 2.8, 0.5, 4);
  roof.rotation.y = Math.PI / 4;
  return g;
}

export function createFlowerBeds(): THREE.Group {
  const kit = kitProp("flowerBeds");
  if (kit) return kit;
  const g = new THREE.Group();
  const wood = mat(0x6a4a32);
  const soil = mat(0x3d2e22);
  const petalColors = [0xe86a6a, 0xf2c15e, 0xf4f0e4, 0xd98a5a, 0xb47aa0];
  const beds: Array<[number, number, number, number, number]> = [
    [-1.0, 0, 0, 2.2, 1.2], [1.3, 0, 0.5, 1.8, 1.2], [-0.2, 0, -1.6, 1.8, 1.0]
  ];
  beds.forEach(([x, y, z, w, d], bi) => {
    box(g, w, 0.22, d, wood, x, y + 0.14, z);
    box(g, w - 0.16, 0.06, d - 0.16, soil, x, y + 0.25, z);
    for (let k = 0; k < 7; k += 1) {
      const px = x + (k % 4 - 1.5) * (w / 4.6);
      const pz = z + (Math.floor(k / 4) - 0.5) * (d / 2.4);
      cyl(g, 0.02, 0.025, 0.24, mat(0x5c7a4a), px, y + 0.38, pz, 5);
      sphere(g, 0.085, mat(petalColors[(k + bi) % petalColors.length]), px, y + 0.52, pz, 1, 0.75, 1);
    }
  });
  return g;
}

export function createBeehives(): THREE.Group {
  const kit = kitProp("beehives");
  if (kit) return kit;
  const g = new THREE.Group();
  const boxC = mat(0xc9a46a);
  const roofC = mat(0x6a4632);
  const dark = mat(0x3a2c20);
  for (let i = 0; i < 3; i += 1) {
    const x = (i - 1) * 1.05;
    const z = i === 1 ? -0.25 : 0.15;
    box(g, 0.4, 0.25, 0.4, dark, x, 0.125, z);
    box(g, 0.62, 0.9, 0.55, boxC, x, 0.7, z);
    box(g, 0.7, 0.09, 0.62, roofC, x, 1.2, z);
    box(g, 0.2, 0.04, 0.12, dark, x, 0.32, z + 0.32);
    box(g, 0.55, 0.05, 0.05, mat(0xb5663e), x, 0.9, z + 0.3);
  }
  return g;
}

export function createBeeHotel(): THREE.Group {
  const kit = kitProp("beeHotel");
  if (kit) return kit;
  const g = new THREE.Group();
  const wood = mat(0x7a5a3a);
  const tube = mat(0xc9a46a);
  box(g, 0.14, 1.3, 0.14, mat(0x4a3828), 0, 0.65, 0);
  box(g, 1.0, 0.95, 0.22, wood, 0, 1.55, 0);
  box(g, 1.1, 0.1, 0.34, mat(0x5a3f2d), 0, 2.08, 0);
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 6; col += 1) {
      const m = cyl(g, 0.045, 0.045, 0.24, tube, -0.36 + col * 0.144, 1.25 + row * 0.17, 0.13, 6);
      m.rotation.x = Math.PI / 2;
    }
  }
  return g;
}

export function createCompost(): THREE.Group {
  const kit = kitProp("compost");
  if (kit) return kit;
  const g = new THREE.Group();
  const wood = mat(0x6a4a32);
  for (const x of [-0.55, 0.55]) {
    for (const z of [-0.4, 0.4]) box(g, 0.1, 0.95, 0.1, wood, x, 0.475, z);
  }
  for (let i = 0; i < 5; i += 1) {
    box(g, 1.16, 0.12, 0.05, wood, 0, 0.22 + i * 0.16, 0.42);
    box(g, 1.16, 0.12, 0.05, wood, 0, 0.22 + i * 0.16, -0.42);
    box(g, 0.05, 0.12, 0.9, wood, 0.56, 0.22 + i * 0.16, 0);
    box(g, 0.05, 0.12, 0.9, wood, -0.56, 0.22 + i * 0.16, 0);
  }
  sphere(g, 0.42, mat(0x3a2c1e), 0, 0.5, 0, 1, 0.45, 0.8);
  return g;
}

export function createWheelbarrow(): THREE.Group {
  const kit = kitProp("wheelbarrow");
  if (kit) return kit;
  const g = new THREE.Group();
  const wood = mat(0x7a5a3a);
  const metal = mat(0x3d4448, 0.5, 0.4);
  const tray = box(g, 1.15, 0.42, 0.7, mat(0x8a6a3c), 0, 0.62, 0);
  tray.rotation.x = 0.08;
  box(g, 0.95, 0.08, 0.5, mat(0x4a3828), 0, 0.72, 0).rotation.x = 0.08;
  const wheel = cyl(g, 0.22, 0.22, 0.1, darkTyre(), 0.62, 0.24, 0, 12);
  wheel.rotation.x = Math.PI / 2;
  for (const z of [-0.26, 0.26]) {
    const arm = cyl(g, 0.035, 0.035, 1.35, metal, -0.2, 0.5, z, 6);
    arm.rotation.z = 1.25;
  }
  for (const z of [-0.28, 0.28]) cyl(g, 0.03, 0.03, 0.55, metal, 0.05, 0.28, z, 6);
  // piantine nel carriolo
  for (const [x, z, c] of [[-0.15, 0.1, 0x6f8f5a], [0.12, -0.12, 0x7d9a63], [0.24, 0.16, 0x5c7a4a]] as const) {
    sphere(g, 0.12, mat(c), x, 0.86, z, 1, 0.9, 1);
  }
  box(g, 0.55, 0.12, 0.4, wood, -0.1, 0.76, 0);
  return g;
}

function darkTyre(): THREE.MeshStandardMaterial {
  return mat(0x22262a, 0.8);
}

export function createSeedTable(accent = 0xc96f4a): THREE.Group {
  const kit = kitProp("seedTable", { accent });
  if (kit) return kit;
  const g = new THREE.Group();
  const wood = mat(0x6a4a32);
  const light = mat(0x9a744a);
  box(g, 2.0, 0.1, 0.9, light, 0, 0.9, 0);
  for (const x of [-0.85, 0.85]) {
    for (const z of [-0.35, 0.35]) box(g, 0.1, 0.88, 0.1, wood, x, 0.44, z);
  }
  box(g, 1.7, 0.06, 0.5, wood, 0, 0.45, 0);
  for (let i = 0; i < 4; i += 1) {
    box(g, 0.3, 0.2, 0.24, mat(0xb08a58), -0.55 + i * 0.37, 0.66, 0.05);
    box(g, 0.3, 0.04, 0.03, mat(0x3a2c20), -0.55 + i * 0.37, 0.7, 0.18);
  }
  // bustine di semi e vasetti sul piano
  for (let i = 0; i < 5; i += 1) {
    const pack = box(g, 0.26, 0.035, 0.34, mat(i % 2 ? 0xefe3c6 : 0xd9c7a8), -0.66 + i * 0.32, 0.97, -0.16);
    pack.rotation.y = (i - 2) * 0.14;
  }
  for (let i = 0; i < 3; i += 1) {
    cyl(g, 0.11, 0.085, 0.18, mat(0xb5663e), -0.42 + i * 0.4, 1.05, 0.22, 8);
    sphere(g, 0.1, mat(i === 1 ? 0xe3b23c : 0x7d9a63), -0.42 + i * 0.4, 1.19, 0.22, 1, 0.8, 1);
  }
  return g;
}

export function createSeedBox(): THREE.Group {
  const kit = kitProp("seedBox");
  if (kit) return kit;
  const g = new THREE.Group();
  const wood = mat(0x8a6a3c);
  box(g, 0.7, 0.34, 0.5, wood, 0, 0.17, 0);
  box(g, 0.62, 0.06, 0.42, mat(0x4a3828), 0, 0.36, 0);
  for (let i = 0; i < 3; i += 1) {
    box(g, 0.6, 0.07, 0.02, mat(0xd9c7a8), 0, 0.12 + i * 0.1, 0.26);
    sphere(g, 0.025, mat(0x3a2c20), 0, 0.12 + i * 0.1, 0.275);
  }
  for (let i = 0; i < 3; i += 1) {
    const pack = box(g, 0.18, 0.025, 0.26, mat(i % 2 ? 0xefe3c6 : 0xe3d2b0), -0.22 + i * 0.22, 0.4, 0);
    pack.rotation.y = (i - 1) * 0.25;
  }
  return g;
}

export function createBench(): THREE.Group {
  const kit = kitProp("bench");
  if (kit) return kit;
  const g = new THREE.Group();
  const wood = mat(0x7a5a3a);
  const iron = mat(0x2c3236, 0.6, 0.4);
  for (let i = 0; i < 4; i += 1) box(g, 1.8, 0.07, 0.12, wood, 0, 0.52, -0.2 + i * 0.15);
  for (let i = 0; i < 3; i += 1) box(g, 1.8, 0.1, 0.05, wood, 0, 0.76 + i * 0.14, 0.26);
  for (const x of [-0.78, 0.78]) {
    box(g, 0.07, 0.52, 0.46, iron, x, 0.26, 0);
    box(g, 0.07, 0.52, 0.06, iron, x, 0.76, 0.26);
  }
  // due tazze sulla panca
  for (const [x, c] of [[-0.42, 0xf2e7d0], [0.36, 0xd9825a]] as const) {
    cyl(g, 0.065, 0.05, 0.1, mat(c), x, 0.6, 0.02, 10);
    cyl(g, 0.052, 0.052, 0.008, mat(0x5a3f2d), x, 0.655, 0.02, 10);
  }
  return g;
}

export function createLantern(color = 0xf2c15e): THREE.Group {
  const kit = kitProp("lantern", { accent: color });
  if (kit) return kit;
  const g = new THREE.Group();
  const frame = mat(0x2c2c2c, 0.5, 0.5);
  cyl(g, 0.16, 0.2, 0.1, frame, 0, 0.05, 0, 10);
  box(g, 0.28, 0.34, 0.28, glowMat(color, 1.8), 0, 0.32, 0);
  for (const [x, z] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]] as const) {
    box(g, 0.03, 0.38, 0.03, frame, x, 0.32, z);
  }
  const roof = cyl(g, 0.03, 0.24, 0.22, mat(0x3a4640, 0.6, 0.4), 0, 0.6, 0, 8);
  roof.rotation.y = Math.PI / 8;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.015, 5, 12, Math.PI), frame);
  handle.position.y = 0.74;
  g.add(handle);
  return g;
}

export function createLanternPost(color = 0xf2c15e): THREE.Group {
  const kit = kitProp("lanternPost", { accent: color });
  if (kit) return kit;
  const g = new THREE.Group();
  const iron = mat(0x24292d, 0.6, 0.45);
  cyl(g, 0.06, 0.1, 2.9, iron, 0, 1.45, 0, 8);
  cyl(g, 0.16, 0.22, 0.16, mat(0x3a4440), 0, 0.08, 0, 8);
  box(g, 0.7, 0.06, 0.06, iron, 0.28, 2.82, 0);
  box(g, 0.06, 0.2, 0.3, iron, 0.58, 2.74, 0);
  const lantern = createLantern(color);
  lantern.position.set(0.58, 2.15, 0);
  g.add(lantern);
  return g;
}

export function createStoneWall(): THREE.Group {
  const kit = kitProp("stoneWall");
  if (kit) return kit;
  const g = new THREE.Group();
  const colors = [0x8a8474, 0x777264, 0x9a9280, 0x6e6a5e];
  for (let row = 0; row < 3; row += 1) {
    const count = 6 - row;
    for (let i = 0; i < count; i += 1) {
      const w = 0.55 + ((i + row) % 2) * 0.18;
      const x = (i - (count - 1) / 2) * 0.62;
      const b = box(g, w, 0.3, 0.42, mat(colors[(i + row) % colors.length]), x, 0.15 + row * 0.3, 0);
      b.rotation.y = ((i * 7 + row * 3) % 5 - 2) * 0.03;
    }
  }
  for (let i = 0; i < 5; i += 1) sphere(g, 0.16, mat(0x5f7a4a), -1.2 + i * 0.68, 0.98, 0.08, 1.3, 0.45, 0.9);
  return g;
}

export function createGardenArch(): THREE.Group {
  const kit = kitProp("gardenArch");
  if (kit) return kit;
  const g = new THREE.Group();
  const wood = mat(0x5a4030);
  const leafMat = mat(0x5f7f4a);
  for (const x of [-1.15, 1.15]) {
    box(g, 0.16, 2.6, 0.16, wood, x, 1.3, 0);
  }
  box(g, 2.7, 0.16, 0.2, wood, 0, 2.68, 0);
  for (const x of [-0.85, -0.5, 0.5, 0.85]) {
    box(g, 0.08, 0.5, 0.08, wood, x, 2.95, 0);
  }
  box(g, 1.05, 0.1, 0.12, wood, 0, 3.2, 0);
  for (let i = 0; i < 9; i += 1) {
    sphere(g, 0.14, i % 3 === 0 ? mat(0x7d9a63) : leafMat, -1.2 + i * 0.3, 2.5 + (i % 2) * 0.25, (i % 2 ? 1 : -1) * 0.1, 1.1, 0.8, 0.8);
  }
  // due lanterne appese
  for (const x of [-0.75, 0.75]) {
    const l = createLantern(0xffd27a);
    l.position.set(x, 2.02, 0);
    l.scale.setScalar(0.75);
    g.add(l);
  }
  return g;
}

export function createFunicularCar(accent = 0xc96f4a): THREE.Group {
  const kit = kitProp("funicularCar", { accent });
  if (kit) return kit;
  const g = new THREE.Group();
  const body = mat(accent);
  const cream = mat(0xefe3c6);
  const dark = mat(0x2a3036, 0.6, 0.3);
  box(g, 1.9, 1.15, 2.3, body, 0, 1.05, 0);
  box(g, 1.96, 0.18, 2.36, cream, 0, 1.72, 0);
  box(g, 1.98, 0.28, 2.38, dark, 0, 0.38, 0);
  for (const z of [-0.62, 0.1, 0.72]) {
    box(g, 1.94, 0.55, 0.42, glassMat(0xffe2a8, 0.45), 0, 1.25, z);
    box(g, 1.6, 0.07, 0.06, cream, 0, 1.25, z + 0.23);
  }
  box(g, 1.9, 0.07, 2.2, mat(0x6a4632), 0, 1.9, 0);
  const lamp = sphere(g, 0.1, glowMat(0xffd27a, 2), 0, 1.98, 1.05, 1, 1, 1);
  void lamp;
  for (const z of [-0.75, 0.75]) {
    for (const x of [-0.92, 0.92]) {
      const wheel = cyl(g, 0.22, 0.22, 0.1, dark, x, 0.22, z, 10);
      wheel.rotation.z = Math.PI / 2;
    }
  }
  return g;
}

export function createStation(): THREE.Group {
  const kit = kitProp("station");
  if (kit) return kit;
  const g = new THREE.Group();
  const stone = mat(0x8a8474);
  const wood = mat(0x5a4030);
  const dark = mat(0x2c3236, 0.6, 0.4);
  box(g, 3.6, 0.25, 2.2, stone, 0, 0.12, 0);
  box(g, 3.2, 0.06, 0.08, dark, 0, 0.3, 1.25);
  box(g, 3.2, 0.06, 0.08, dark, 0, 0.3, 0.85);
  for (const x of [-1.5, 1.5]) {
    box(g, 0.1, 2.2, 0.1, wood, x, 1.35, -0.7);
    box(g, 0.1, 2.0, 0.1, wood, x, 1.25, 0.5);
  }
  const roof = box(g, 3.6, 0.12, 2.1, mat(0x7a4634), 0, 2.5, -0.1);
  roof.rotation.x = -0.1;
  for (let i = 0; i < 5; i += 1) box(g, 0.08, 0.08, 1.9, wood, -1.4 + i * 0.7, 2.34, -0.1);
  // panca e lanterna
  box(g, 1.2, 0.08, 0.36, wood, -0.6, 0.55, -0.45);
  box(g, 0.08, 0.35, 0.3, dark, -1.05, 0.34, -0.45);
  box(g, 0.08, 0.35, 0.3, dark, -0.15, 0.34, -0.45);
  const l = createLantern(0xffd27a);
  l.position.set(1.1, 1.9, -0.5);
  l.scale.setScalar(0.8);
  g.add(l);
  return g;
}

export function createNoticeboard(): THREE.Group {
  const kit = kitProp("noticeboard");
  if (kit) return kit;
  const g = new THREE.Group();
  const wood = mat(0x5a4030);
  const dark = mat(0x3a2a20);
  for (const x of [-0.5, 0.5]) box(g, 0.1, 1.8, 0.1, wood, x, 0.9, 0);
  box(g, 1.2, 0.9, 0.1, wood, 0, 1.35, 0);
  box(g, 1.4, 0.1, 0.4, dark, 0, 1.86, 0);
  for (let i = 0; i < 4; i += 1) {
    const paper = box(g, 0.24, 0.3, 0.02, mat(i % 2 ? 0xefe3c6 : 0xd9c7a8), -0.36 + (i % 2) * 0.42, 1.5 - Math.floor(i / 2) * 0.36, 0.06);
    paper.rotation.z = (i - 1.5) * 0.05;
  }
  return g;
}

export function createSignpost(): THREE.Group {
  const kit = kitProp("signpost");
  if (kit) return kit;
  const g = new THREE.Group();
  const wood = mat(0x6a4a32);
  const light = mat(0x9a744a);
  cyl(g, 0.07, 0.09, 2.1, wood, 0, 1.05, 0, 8);
  const a = box(g, 0.95, 0.22, 0.06, light, 0.34, 1.72, 0.06);
  a.rotation.z = 0.06;
  const b = box(g, 0.85, 0.2, 0.06, light, -0.3, 1.38, -0.06);
  b.rotation.z = -0.08;
  box(g, 0.5, 0.34, 0.06, wood, 0, 2.08, 0);
  return g;
}

export function createCrates(): THREE.Group {
  const kit = kitProp("crates");
  if (kit) return kit;
  const g = new THREE.Group();
  const wood = mat(0x8a6a3c);
  const dark = mat(0x5a3f2d);
  box(g, 0.8, 0.6, 0.7, wood, 0, 0.3, 0);
  box(g, 0.84, 0.08, 0.74, dark, 0, 0.62, 0);
  const top = box(g, 0.66, 0.5, 0.58, wood, 0.15, 0.93, 0.08);
  top.rotation.y = 0.28;
  for (const [x, z] of [[-0.38, -0.34], [0.38, -0.34], [-0.38, 0.34], [0.38, 0.34]] as const) {
    box(g, 0.08, 0.62, 0.08, dark, x, 0.31, z);
  }
  const crate3 = box(g, 0.55, 0.4, 0.5, mat(0x7a5a3a), -0.72, 0.2, 0.42);
  crate3.rotation.y = -0.4;
  return g;
}

export function createWateringCan(): THREE.Group {
  const kit = kitProp("wateringCan");
  if (kit) return kit;
  const g = new THREE.Group();
  const metal = mat(0x56707a, 0.45, 0.6);
  cyl(g, 0.2, 0.24, 0.4, metal, 0, 0.22, 0, 12);
  const spout = cyl(g, 0.03, 0.05, 0.55, metal, 0.34, 0.3, 0, 8);
  spout.rotation.z = -0.9;
  cyl(g, 0.09, 0.03, 0.1, metal, 0.56, 0.45, 0, 8).rotation.z = -0.9;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 5, 12, Math.PI), metal);
  handle.position.set(-0.2, 0.42, 0);
  handle.rotation.z = -0.3;
  g.add(handle);
  return g;
}

export function createRocks(): THREE.Group {
  const kit = kitProp("rocks");
  if (kit) return kit;
  const g = new THREE.Group();
  const colors = [0x7a776a, 0x67655b, 0x8a8578];
  for (let i = 0; i < 4; i += 1) {
    const r = sphere(g, 0.26 + (i % 2) * 0.14, mat(colors[i % 3]), (i - 1.5) * 0.36, 0.16, (i % 2 - 0.5) * 0.38, 1, 0.7, 0.9);
    r.rotation.y = i * 0.8;
  }
  return g;
}

export function createGrassTufts(): THREE.Group {
  const kit = kitProp("grassTufts");
  if (kit) return kit;
  const g = new THREE.Group();
  const colors = [0x6f8a55, 0x7d9a63, 0x5c7a4a];
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * Math.PI * 2 + i;
    const r = 0.4 + (i % 4) * 0.25;
    const c = cyl(g, 0.01, 0.05, 0.34 + (i % 3) * 0.08, mat(colors[i % 3]), Math.cos(a) * r, 0.18, Math.sin(a) * r, 4);
    c.rotation.z = Math.cos(a) * 0.25;
    c.rotation.x = Math.sin(a) * 0.25;
  }
  return g;
}

export function createFerns(): THREE.Group {
  const kit = kitProp("ferns");
  if (kit) return kit;
  const g = new THREE.Group();
  const leaf = mat(0x517a4f);
  const leaf2 = mat(0x69925c);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.62), i % 2 ? leaf : leaf2);
    frond.position.set(Math.cos(a) * 0.26, 0.28 + (i % 2) * 0.06, Math.sin(a) * 0.26);
    frond.rotation.y = -a + Math.PI / 2;
    frond.rotation.x = -0.55;
    frond.castShadow = true;
    g.add(frond);
  }
  return g;
}

export function createIvyPatch(): THREE.Group {
  const kit = kitProp("ivyPatch");
  if (kit) return kit;
  const g = new THREE.Group();
  const colors = [0x4f7447, 0x618a55, 0x3f633c];
  for (let i = 0; i < 16; i += 1) {
    const x = (i % 4) * 0.28 - 0.42;
    const y = Math.floor(i / 4) * 0.26 + 0.12;
    sphere(g, 0.15 + (i % 3) * 0.03, mat(colors[i % 3]), x + (i % 2) * 0.08, y, (i % 3 - 1) * 0.06, 1.1, 0.8, 0.5);
  }
  return g;
}

export function createBirdhouse(): THREE.Group {
  const kit = kitProp("birdhouse");
  if (kit) return kit;
  const g = new THREE.Group();
  cyl(g, 0.055, 0.07, 1.9, mat(0x5a4030), 0, 0.95, 0, 8);
  box(g, 0.42, 0.42, 0.44, mat(0x9a744a), 0, 1.95, 0);
  const roof = cyl(g, 0.02, 0.46, 0.36, mat(0x6a4632), 0, 2.28, 0, 4);
  roof.rotation.y = Math.PI / 4;
  cyl(g, 0.06, 0.06, 0.05, mat(0x1c1a18), 0, 1.98, 0.23, 8).rotation.x = Math.PI / 2;
  cyl(g, 0.012, 0.012, 0.2, mat(0x5a4030), 0, 1.84, 0.3, 5).rotation.x = Math.PI / 2;
  return g;
}

export function createRainBarrel(): THREE.Group {
  const kit = kitProp("rainBarrel");
  if (kit) return kit;
  const g = new THREE.Group();
  const wood = mat(0x6a4a32);
  const iron = mat(0x2c3236, 0.5, 0.4);
  cyl(g, 0.42, 0.48, 1.15, wood, 0, 0.575, 0, 14);
  for (const y of [0.25, 0.62, 0.98]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.025, 5, 18), iron);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = y;
    g.add(hoop);
  }
  cyl(g, 0.4, 0.4, 0.04, mat(0x3a5560, 0.15, 0.1), 0, 1.14, 0, 14);
  box(g, 0.08, 0.5, 0.08, wood, 0.38, 1.38, 0);
  box(g, 0.7, 0.06, 0.08, wood, 0.22, 1.6, 0).rotation.z = 0.35;
  return g;
}

export function createFence(): THREE.Group {
  const kit = kitProp("fence");
  if (kit) return kit;
  const g = new THREE.Group();
  const wood = mat(0x7a5a3a);
  for (let i = 0; i < 6; i += 1) {
    const x = (i - 2.5) * 0.42;
    box(g, 0.09, 0.95 + (i % 2) * 0.08, 0.09, wood, x, 0.48, 0);
    const top = cyl(g, 0.0, 0.07, 0.14, wood, x, 1.02 + (i % 2) * 0.08, 0, 4);
    top.rotation.y = Math.PI / 4;
  }
  box(g, 2.3, 0.08, 0.05, wood, 0, 0.72, 0.04);
  box(g, 2.3, 0.08, 0.05, wood, 0, 0.36, 0.04);
  return g;
}

/* ------------------------------------------------------ scenografia */

export function createSkyDome(top: number, bottom: number): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(92, 24, 16);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(top) },
      uBottom: { value: new THREE.Color(bottom) }
    },
    vertexShader: `varying vec3 vWorld; void main(){ vec4 world = modelMatrix * vec4(position, 1.0); vWorld = world.xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uTop; uniform vec3 uBottom; varying vec3 vWorld; void main(){ float h = clamp(normalize(vWorld).y * 0.75 + 0.35, 0.0, 1.0); vec3 c = mix(uBottom, uTop, smoothstep(0.0, 0.8, h)); gl_FragColor = vec4(c, 1.0); }`
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = 4;
  mesh.renderOrder = -1;
  return mesh;
}

/** Mare di nebbia in valle e colline lontane. */
export function createValleyFog(color: number, hillColor: number): THREE.Group {
  const group = new THREE.Group();
  const sea = new THREE.Mesh(
    new THREE.CircleGeometry(70, 40),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72, depthWrite: false })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -3.2;
  group.add(sea);
  const puffs: Array<[number, number, number, number]> = [
    [-8, -2.7, -7, 4.2], [7, -2.6, -6, 3.8], [-7, -2.5, 5, 3.4], [9, -2.8, 4, 4.4],
    [0, -2.9, -11, 5.5], [-14, -3.0, 0, 5.0], [15, -3.0, -2, 5.6], [0, -3.1, 12, 5.0]
  ];
  for (const [x, y, z, r] of puffs) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(r, 12, 8),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.34, depthWrite: false })
    );
    puff.position.set(x, y, z);
    puff.scale.y = 0.28;
    group.add(puff);
  }
  // colline lontane che emergono dalla nebbia
  const far = mat(hillColor, 1);
  for (const [x, z, s, h] of [[-30, -34, 1.3, 9], [8, -42, 1.6, 12], [34, -30, 1.2, 8], [-38, -8, 1.1, 7]] as const) {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(9 * s, h, 9), far);
    hill.position.set(x, -3 + h / 2, z);
    hill.rotation.y = x * 0.1;
    group.add(hill);
  }
  return group;
}

/** Luce del paese in valle: puntini caldi nella nebbia. */
export function createDistantLights(): THREE.Group {
  const group = new THREE.Group();
  for (let index = 0; index < 34; index += 1) {
    const light = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 5, 4),
      glowMat(index % 3 ? 0xffd27a : 0xffb066, 1.9)
    );
    const a = (index / 34) * Math.PI * 2;
    const radius = 19 + (index % 4) * 2.4;
    light.position.set(Math.cos(a) * radius, -5.4 + Math.sin(index * 2.1) * 1.1, Math.sin(a) * radius * 0.82 - 4);
    group.add(light);
  }
  return group;
}

/** Lastre di pietra del sentiero: cancello → serra, pero, funicolare. */
export function createPathStones(): THREE.Group {
  const group = new THREE.Group();
  const colors = [0x9a9484, 0x8a8474, 0xa6a08e];
  const pts: Array<[number, number]> = [
    [0, 5.4], [-0.3, 4.7], [0.2, 4.0], [-0.4, 3.2], [0.1, 2.4], [-0.6, 1.6], [-1.2, 0.8],
    [-1.4, -0.2], [-1.8, -1.0], [0.6, 2.8], [1.2, 2.0], [1.6, 1.2], [1.9, 0.4],
    [2.4, 3.4], [3.2, 4.0], [3.9, 4.4], [-2.2, 2.4], [-2.4, 2.9], [0.9, 4.8], [0.2, 6.2]
  ];
  pts.forEach(([x, z], i) => {
    const slab = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36 + (i % 3) * 0.08, 0.38 + (i % 3) * 0.08, 0.05, 7),
      mat(colors[i % 3], 0.95)
    );
    slab.position.set(x + Math.sin(i * 2.1) * 0.12, 0.035, z);
    slab.rotation.y = i * 0.7;
    slab.receiveShadow = true;
    group.add(slab);
  });
  return group;
}
