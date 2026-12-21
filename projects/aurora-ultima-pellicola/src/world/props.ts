import * as THREE from "three";
import { kitProp } from "./kit";

/**
 * Prop procedurali di AURORA — L'ultima pellicola.
 *
 * Ogni factory prova prima il nodo corrispondente del kit Blender
 * (public/models/kit-aurora.glb, vedi blender/build_kit.py) e, se il kit non
 * è disponibile, costruisce lo stesso oggetto con geometrie low-poly. Origine
 * a terra al centro dell'ingombro, fronte verso +z (davanti alla camera).
 */

const M = (color: number, rough = 0.85, metal = 0.0, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, flatShading: true, ...extra });

const GLOW = (color: number, intensity = 1.6, base = color) =>
  new THREE.MeshStandardMaterial({
    color: base,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.35,
    metalness: 0.05,
    flatShading: true
  });

const VELVET = (color: number) =>
  new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.95,
    metalness: 0,
    flatShading: true,
    sheen: 1,
    sheenRoughness: 0.62,
    sheenColor: new THREE.Color(0xffc9a3)
  });

function add(
  group: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

const box = (
  group: THREE.Group,
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0
) => add(group, new THREE.BoxGeometry(w, h, d), material, x, y, z, rx, ry, rz);

const cyl = (
  group: THREE.Group,
  rTop: number,
  rBottom: number,
  height: number,
  seg: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0
) => add(group, new THREE.CylinderGeometry(rTop, rBottom, height, seg), material, x, y, z, rx, ry, rz);

function tubeBetween(
  group: THREE.Group,
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  material: THREE.Material,
  seg = 6
): THREE.Mesh {
  const dir = b.clone().sub(a);
  const length = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, seg), material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function tagged(group: THREE.Group, ...names: string[]): THREE.Group {
  group.userData.propName = names[0];
  return group;
}

/* ------------------------------------------------------------ piazza */

export function createCinemaFacade(accent = 0xf2a65a): THREE.Group {
  const kit = kitProp("cinemaFacade", { accent, wall: 0xd8c29b });
  if (kit) return kit;

  const group = tagged(new THREE.Group(), "cinemaFacade");
  const wall = M(0xd8c29b, 0.95);
  const trim = M(0xc2a77d, 0.9);
  const roof = M(0x6b2f2c, 0.82);
  const dark = M(0x231922, 0.8);
  const wood = M(0x4a2c22, 0.82);
  const brass = M(0xc9964a, 0.45, 0.45);
  const warm = GLOW(accent, 1.8);
  const posterMat = [M(0x7a2f36, 0.9), M(0xe4d2ae, 0.9), M(0x3c506a, 0.9)];

  box(group, 13.0, 0.7, 2.8, M(0x8f8678, 0.95), 0, 0.35, 0);
  box(group, 12.6, 6.1, 2.4, wall, 0, 3.6, 0);
  box(group, 13.1, 0.22, 2.7, trim, 0, 4.15, 0);
  box(group, 13.3, 0.4, 2.9, roof, 0, 6.85, 0);
  box(group, 13.1, 0.16, 2.7, trim, 0, 6.56, 0);
  // Frontone centrale con cornice.
  box(group, 6.4, 0.55, 0.5, trim, 0, 7.32, 0.9);
  box(group, 5.2, 0.5, 0.44, wall, 0, 7.78, 0.9);
  box(group, 6.8, 0.2, 0.62, roof, 0, 8.1, 0.9);
  // Paraste laterali e zoccolo.
  for (const sx of [-1, 1]) {
    box(group, 0.44, 6.1, 0.32, trim, sx * 6.15, 3.6, 1.22);
    box(group, 0.6, 0.55, 0.5, M(0x8f8678, 0.95), sx * 6.15, 0.28, 1.32);
  }
  // Ingresso: tre porte, gradini, maniglie.
  box(group, 5.4, 0.24, 1.3, M(0x8f8678, 0.95), 0, 0.12, 1.75);
  box(group, 5.0, 0.16, 0.9, M(0xa39a8a, 0.95), 0, 0.3, 1.55);
  for (const dx of [-1.35, 0, 1.35]) {
    box(group, 1.1, 2.55, 0.14, wood, dx, 1.68, 1.24);
    box(group, 0.86, 0.95, 0.05, M(0x5c382a, 0.8), dx, 2.35, 1.33);
    box(group, 0.86, 1.05, 0.05, M(0x5c382a, 0.8), dx, 1.05, 1.33);
    add(group, new THREE.SphereGeometry(0.06, 8, 6), brass, dx + 0.36, 1.45, 1.38);
  }
  // Sportello del proiettore (bacheca) sopra il centro.
  box(group, 1.9, 1.5, 0.12, dark, 0, 6.0, 1.22);
  box(group, 2.1, 0.14, 0.22, trim, 0, 6.83, 1.26);
  box(group, 2.1, 0.14, 0.22, trim, 0, 5.17, 1.26);
  // Pensilina del marquee con lampadine.
  box(group, 8.4, 0.42, 1.7, M(0x2c1d24, 0.75), 0, 5.08, 1.85);
  box(group, 8.6, 0.16, 1.84, brass, 0, 5.34, 1.85);
  for (let i = 0; i < 11; i += 1) {
    add(group, new THREE.SphereGeometry(0.07, 8, 6), warm, -4.0 + i * 0.8, 4.84, 2.62);
  }
  // Locandine ai lati.
  for (const [i, sx] of [[0, 4.6], [1, -4.6]] as const) {
    box(group, 1.45, 2.0, 0.12, M(0x2a1c1a, 0.8), sx, 2.4, 1.25);
    box(group, 1.22, 1.74, 0.05, posterMat[i], sx, 2.4, 1.33);
    box(group, 0.66, 0.2, 0.03, brass, sx, 2.86, 1.37);
    box(group, 0.44, 0.08, 0.03, brass, sx, 2.54, 1.37);
  }
  // Applique calde accanto alle porte.
  for (const sx of [-1, 1]) {
    box(group, 0.14, 0.34, 0.16, brass, sx * 2.65, 3.1, 1.28);
    box(group, 0.1, 0.2, 0.1, warm, sx * 2.65, 3.1, 1.4);
  }
  return group;
}

function letters(root: THREE.Group, word: string, material: THREE.Material, letterHeight = 0.72, gap = 1.08): void {
  const thickness = 0.09;
  const depth = 0.08;
  const z = 0.2;
  const half = letterHeight / 2;
  const bar = (parent: THREE.Group, w: number, h: number, x: number, y: number, rz = 0) =>
    add(parent, new THREE.BoxGeometry(w, h, depth), material, x, y, z, 0, 0, rz);

  word.split("").forEach((char, index) => {
    const letter = new THREE.Group();
    letter.name = `letter-${index}-${char}`;
    letter.position.x = (index - (word.length - 1) / 2) * gap;
    switch (char) {
      case "A":
        bar(letter, thickness, letterHeight * 1.05, -0.2, 0, -0.32);
        bar(letter, thickness, letterHeight * 1.05, 0.2, 0, 0.32);
        bar(letter, 0.5, thickness, 0, -0.1, 0);
        break;
      case "U":
        bar(letter, thickness, letterHeight, -0.25, 0);
        bar(letter, thickness, letterHeight, 0.25, 0);
        bar(letter, 0.56, thickness * 1.4, 0, -half + 0.05);
        break;
      case "R":
        bar(letter, thickness, letterHeight, -0.26, 0);
        bar(letter, 0.46, thickness, -0.05, half - 0.04);
        bar(letter, 0.46, thickness, -0.05, 0.02);
        bar(letter, thickness, letterHeight * 0.5, 0.19, half * 0.52);
        bar(letter, thickness, letterHeight * 0.56, 0.16, -half * 0.42, 0.36);
        break;
      case "O":
        bar(letter, 0.56, thickness, 0, half - 0.05);
        bar(letter, 0.56, thickness, 0, -half + 0.05);
        bar(letter, thickness, letterHeight, -0.26, 0);
        bar(letter, thickness, letterHeight, 0.26, 0);
        break;
      case "I":
        bar(letter, thickness, letterHeight, 0, 0);
        break;
      default:
        bar(letter, 0.4, thickness, 0, 0);
    }
    root.add(letter);
  });
}

export function createMarqueeSign(accent = 0xf2a65a): THREE.Group {
  const kit = kitProp("marqueeSign", { accent, neon: accent });
  if (kit) {
    const word = "AURORA";
    for (let index = 0; index < word.length; index += 1) {
      const letter = kitProp(`letter-${index}-${word[index]}`, { neon: accent });
      if (letter) kit.add(letter);
    }
    return kit;
  }

  const group = tagged(new THREE.Group(), "marqueeSign");
  const dark = M(0x2a1c26, 0.75);
  const brass = M(0xc9964a, 0.45, 0.45);
  const neon = GLOW(accent, 2.1, 0xfff1d0);
  box(group, 7.4, 1.12, 0.26, dark, 0, 0, 0);
  box(group, 7.7, 0.12, 0.38, brass, 0, 0.62, 0);
  box(group, 7.7, 0.12, 0.38, brass, 0, -0.62, 0);
  box(group, 0.14, 1.24, 0.38, brass, -3.78, 0, 0);
  box(group, 0.14, 1.24, 0.38, brass, 3.78, 0, 0);
  const bulbs = GLOW(0xffd9a0, 1.6);
  for (let i = 0; i < 14; i += 1) {
    add(group, new THREE.SphereGeometry(0.055, 7, 5), bulbs, -3.4 + i * 0.523, 0.62, 0.2);
    add(group, new THREE.SphereGeometry(0.055, 7, 5), bulbs, -3.4 + i * 0.523, -0.62, 0.2);
  }
  letters(group, "AURORA", neon, 0.7, 1.06);
  return group;
}

export function createTicketBooth(accent = 0xf2a65a): THREE.Group {
  const kit = kitProp("ticketBooth", { accent, wall: 0xdfcda8, roof: 0x6b2f2c });
  if (kit) return kit;

  const group = tagged(new THREE.Group(), "ticketBooth");
  const wall = M(0xdfcda8, 0.92);
  const wood = M(0x5a2a2c, 0.85);
  const roof = M(0x6b2f2c, 0.8);
  const brass = M(0xc9964a, 0.45, 0.45);
  const dark = M(0x1c1520, 0.8);
  const warm = GLOW(0xffc878, 1.2);
  box(group, 2.3, 0.24, 2.1, M(0x8f8678, 0.95), 0, 0.12, 0);
  box(group, 1.9, 1.0, 1.7, wood, 0, 0.74, 0);
  box(group, 1.9, 1.42, 1.7, wall, 0, 1.95, 0);
  box(group, 2.12, 0.18, 1.92, M(0xd8c7a3, 0.9), 0, 2.56, 0);
  // Tetto a padiglione.
  const roofMesh = add(group, new THREE.ConeGeometry(1.62, 0.9, 4), roof, 0, 3.1, 0, 0, Math.PI / 4, 0);
  roofMesh.scale.set(1.06, 1, 0.98);
  add(group, new THREE.SphereGeometry(0.1, 8, 6), brass, 0, 3.62, 0);
  // Finestra con vetro caldo, sportello e griglia.
  box(group, 1.42, 0.92, 0.12, dark, 0, 2.0, 0.84);
  box(group, 1.24, 0.76, 0.05, warm, 0, 2.0, 0.9);
  box(group, 1.6, 0.12, 0.42, wood, 0, 1.44, 0.98);
  for (let i = 0; i < 3; i += 1) {
    box(group, 0.04, 0.8, 0.04, brass, -0.36 + i * 0.36, 2.0, 0.95);
  }
  box(group, 1.3, 0.4, 0.05, M(0x7a3a34, 0.85), 0, 0.78, 0.87);
  // Insegna BIGLIETTI.
  box(group, 1.5, 0.34, 0.08, M(0x2a1c20, 0.8), 0, 2.86, 0.96);
  box(group, 1.28, 0.1, 0.04, GLOW(accent, 1.6), 0, 2.86, 1.0);
  box(group, 0.86, 0.08, 0.04, GLOW(accent, 1.6), -0.1, 2.74, 1.0);
  // Fiancata laterale e lanternina.
  box(group, 0.12, 0.2, 0.12, GLOW(0xffc878, 1.6), 1.02, 2.2, 0.3);
  box(group, 0.16, 0.08, 0.16, brass, 1.02, 2.34, 0.3);
  return group;
}

export function createStreetLamp(accent = 0xf2b45e): THREE.Group {
  const kit = kitProp("streetLamp", { accent, neon: accent });
  if (kit) return kit;

  const group = tagged(new THREE.Group(), "streetLamp");
  const iron = M(0x22262e, 0.6, 0.35);
  const stone = M(0x8a8578, 0.95);
  const brass = M(0xb98a45, 0.45, 0.45);
  const light = GLOW(accent, 2.0, 0xffe2ac);
  box(group, 0.52, 0.28, 0.52, stone, 0, 0.14, 0);
  cyl(group, 0.07, 0.12, 3.5, 6, iron, 0, 2.0, 0);
  cyl(group, 0.14, 0.14, 0.16, 6, brass, 0, 3.62, 0);
  // Braccio ricurvo.
  tubeBetween(group, new THREE.Vector3(0, 3.5, 0), new THREE.Vector3(0.34, 3.95, 0), 0.045, iron, 5);
  tubeBetween(group, new THREE.Vector3(0.34, 3.95, 0), new THREE.Vector3(0.34, 4.06, 0), 0.045, iron, 5);
  cyl(group, 0.1, 0.26, 0.16, 6, brass, 0.34, 4.34, 0);
  add(group, new THREE.SphereGeometry(0.24, 8, 6), light, 0.34, 4.1, 0);
  cyl(group, 0.02, 0.02, 0.14, 5, iron, 0.34, 4.46, 0);
  return group;
}

export function createFountain(accent = 0xf2a65a): THREE.Group {
  const kit = kitProp("fountain", { accent, stone: 0x9a9385 });
  if (kit) return kit;

  const group = tagged(new THREE.Group(), "fountain");
  const stone = M(0x9a9385, 0.95);
  const stoneDark = M(0x766f63, 0.95);
  const water = M(0x4a6a8a, 0.15, 0.35);
  const brass = M(0xb98a45, 0.45, 0.5);
  cyl(group, 2.1, 2.2, 0.35, 12, stoneDark, 0, 0.18, 0);
  const basin = add(group, new THREE.TorusGeometry(2.0, 0.2, 6, 16), stone, 0, 0.56, 0, Math.PI / 2, 0, 0);
  basin.receiveShadow = true;
  box(group, 3.9, 0.3, 3.9, stoneDark, 0, 0.16, 0);
  cyl(group, 1.78, 1.78, 0.1, 16, water, 0, 0.52, 0);
  cyl(group, 0.3, 0.44, 1.1, 8, stone, 0, 1.0, 0);
  cyl(group, 0.78, 0.58, 0.22, 10, stone, 0, 1.56, 0);
  cyl(group, 0.58, 0.58, 0.07, 12, water, 0, 1.69, 0);
  cyl(group, 0.1, 0.14, 0.5, 7, brass, 0, 1.94, 0);
  add(group, new THREE.SphereGeometry(0.16, 8, 6), brass, 0, 2.2, 0);
  const jet = add(
    group,
    new THREE.CylinderGeometry(0.02, 0.1, 1.1, 6, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xcfe4f4, transparent: true, opacity: 0.35 }),
    0,
    2.0,
    0
  );
  jet.userData.beam = true;
  return group;
}

export function createBicycle(accent = 0x7fb8d9): THREE.Group {
  const kit = kitProp("bicycle", { accent, cloth: 0x3f5f7f });
  if (kit) return kit;

  const group = tagged(new THREE.Group(), "bicycle");
  const frame = M(0x2f4a63, 0.55, 0.3);
  const tire = M(0x1c1a1a, 0.8);
  const chrome = M(0xb9bfc4, 0.3, 0.7);
  const leather = M(0x5a3a28, 0.85);
  const crate = M(0x8a6a48, 0.9);
  const wheel = (x: number) => {
    const w = add(group, new THREE.TorusGeometry(0.34, 0.04, 6, 16), tire, x, 0.38, 0);
    add(group, new THREE.TorusGeometry(0.29, 0.015, 5, 14), chrome, x, 0.38, 0);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      tubeBetween(
        group,
        new THREE.Vector3(x, 0.38, 0),
        new THREE.Vector3(x + Math.cos(a) * 0.29, 0.38 + Math.sin(a) * 0.29, 0),
        0.008,
        chrome,
        4
      );
    }
    return w;
  };
  wheel(-0.56);
  wheel(0.56);
  const p = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
  tubeBetween(group, p(-0.56, 0.38), p(-0.12, 0.72), 0.028, frame);
  tubeBetween(group, p(-0.12, 0.72), p(0.36, 0.78), 0.03, frame);
  tubeBetween(group, p(-0.12, 0.72), p(0.02, 0.36), 0.028, frame);
  tubeBetween(group, p(0.02, 0.36), p(0.36, 0.78), 0.028, frame);
  tubeBetween(group, p(0.36, 0.78), p(0.56, 0.38), 0.026, frame);
  tubeBetween(group, p(0.02, 0.36), p(-0.56, 0.38), 0.024, frame);
  tubeBetween(group, p(0.36, 0.78), p(0.42, 1.02), 0.026, chrome);
  tubeBetween(group, p(0.26, 1.02), p(0.54, 1.04), 0.022, chrome);
  tubeBetween(group, p(-0.12, 0.72), p(-0.14, 0.92), 0.022, chrome);
  box(group, 0.3, 0.07, 0.16, leather, -0.14, 0.95, 0);
  box(group, 0.5, 0.05, 0.28, chrome, -0.56, 0.82, 0);
  box(group, 0.46, 0.3, 0.34, crate, -0.56, 1.0, 0);
  box(group, 0.08, 0.04, 0.1, GLOW(0xffd9a0, 1.2), 0.57, 0.86, 0.1);
  return group;
}

export function createPosterBoard(accent = 0xf2a65a): THREE.Group {
  const kit = kitProp("posterBoard", { accent, wall: 0xd8c7a3 });
  if (kit) return kit;

  const group = tagged(new THREE.Group(), "posterBoard");
  const wood = M(0x3a2a22, 0.85);
  const glass = M(0x2f4a5a, 0.2, 0.2, { transparent: true, opacity: 0.35 });
  const cream = M(0xe4d2ae, 0.9);
  const red = M(0x8a2f36, 0.9);
  const blue = M(0x2f4660, 0.9);
  const gold = M(0xc9964a, 0.45, 0.45);
  for (const sx of [-1.1, 1.1]) box(group, 0.14, 2.7, 0.14, wood, sx, 1.35, 0);
  box(group, 2.7, 2.1, 0.16, wood, 0, 1.72, 0);
  box(group, 2.44, 1.84, 0.05, cream, 0, 1.72, 0.1);
  // Quattro locandine.
  box(group, 0.52, 0.74, 0.04, red, -0.86, 2.18, 0.15);
  box(group, 0.52, 0.74, 0.04, blue, -0.28, 2.18, 0.15);
  box(group, 0.52, 0.74, 0.04, cream, 0.3, 2.18, 0.15);
  box(group, 0.52, 0.74, 0.04, red, 0.88, 2.18, 0.15);
  for (const x of [-0.86, -0.28, 0.3, 0.88]) {
    box(group, 0.34, 0.07, 0.02, gold, x, 2.44, 0.18);
    box(group, 0.24, 0.05, 0.02, gold, x, 2.26, 0.18);
  }
  // Avviso del Comune in basso.
  box(group, 1.9, 0.42, 0.04, M(0xf1e6cc, 0.9), 0, 1.16, 0.15);
  box(group, 1.5, 0.06, 0.02, M(0x9a2f2c, 0.8), 0, 1.24, 0.18);
  box(group, 1.3, 0.05, 0.02, M(0x4a4440, 0.9), 0, 1.1, 0.18);
  box(group, 2.46, 1.86, 0.02, glass, 0, 1.72, 0.2);
  return group;
}

export function createBench(): THREE.Group {
  const kit = kitProp("bench", { accent: 0xf2a65a, wall: 0x8a6a48 });
  if (kit) return kit;

  const group = tagged(new THREE.Group(), "bench");
  const wood = M(0x8a6a48, 0.9);
  const iron = M(0x22262e, 0.6, 0.3);
  box(group, 2.36, 0.1, 0.58, wood, 0, 0.48, 0);
  box(group, 2.24, 0.09, 0.2, wood, 0, 0.2, 0);
  box(group, 2.24, 0.09, 0.2, wood, 0, 0.32, 0);
  for (const y of [0.66, 0.82, 0.98]) {
    box(group, 2.3, 0.11, 0.07, wood, 0, y, -0.32 - (y - 0.66) * 0.14, -0.12, 0, 0);
  }
  for (const sx of [-1.08, 1.08]) {
    box(group, 0.08, 1.02, 0.08, iron, sx, 0.54, 0.26);
    box(group, 0.08, 1.02, 0.08, iron, sx, 0.54, -0.34);
    box(group, 0.9, 0.07, 0.08, iron, sx, 0.88, 0.2);
  }
  return group;
}

export function createPlaneTree(): THREE.Group {
  const kit = kitProp("planeTree", { foliage: 0x5f7a52, wall: 0x6a5540 });
  if (kit) return kit;

  const group = tagged(new THREE.Group(), "planeTree");
  const trunk = M(0x6a5540, 0.95);
  const leafA = M(0x5f7a52, 0.92);
  const leafB = M(0x4c6645, 0.92);
  const leafC = M(0x738c5c, 0.92);
  cyl(group, 0.24, 0.36, 3.3, 7, trunk, 0, 1.65, 0);
  tubeBetween(group, new THREE.Vector3(0, 2.9, 0), new THREE.Vector3(-0.9, 4.2, 0.3), 0.14, trunk, 6);
  tubeBetween(group, new THREE.Vector3(0, 3.0, 0), new THREE.Vector3(1.0, 4.3, -0.2), 0.13, trunk, 6);
  tubeBetween(group, new THREE.Vector3(0, 3.2, 0), new THREE.Vector3(0.1, 4.6, 0.7), 0.12, trunk, 6);
  const blobs: Array<[number, number, number, number, THREE.Material]> = [
    [0, 5.0, 0, 1.7, leafA],
    [-1.3, 4.6, 0.4, 1.2, leafB],
    [1.25, 4.7, -0.2, 1.3, leafC],
    [0.3, 4.4, 1.1, 1.1, leafB],
    [-0.3, 4.3, -1.0, 1.15, leafA],
    [0.5, 5.7, 0.2, 1.0, leafC]
  ];
  for (const [x, y, z, r, m] of blobs) {
    add(group, new THREE.DodecahedronGeometry(r, 0), m, x, y, z, 0.3, x + z, 0.2);
  }
  return group;
}

export function createChurchTower(): THREE.Group {
  const kit = kitProp("churchTower", { wall: 0xcdbb98, roof: 0x5a3430 });
  if (kit) return kit;

  const group = tagged(new THREE.Group(), "churchTower");
  const wall = M(0xcdbb98, 0.95);
  const trim = M(0xb39f7c, 0.92);
  const roof = M(0x5a3430, 0.85);
  const dark = M(0x1f1a22, 0.85);
  const bronze = M(0xb98a45, 0.5, 0.4);
  box(group, 3.6, 3.2, 3.6, trim, 0, 1.6, 0);
  box(group, 2.9, 9.8, 2.9, wall, 0, 7.9, 0);
  for (const y of [4.2, 6.4, 8.6, 11.2]) box(group, 3.16, 0.2, 3.16, trim, 0, y, 0);
  for (const [x, z, ry] of [[0, 1.46, 0], [0, -1.46, 0], [1.46, 0, Math.PI / 2], [-1.46, 0, Math.PI / 2]] as const) {
    box(group, 1.0, 1.9, 0.12, dark, x, 12.2, z, 0, ry, 0);
    box(group, 0.28, 0.5, 0.16, bronze, x * 1.04, 12.0, z * 1.04, 0, ry, 0);
  }
  box(group, 3.4, 0.36, 3.4, trim, 0, 13.3, 0);
  const spire = add(group, new THREE.ConeGeometry(2.35, 4.4, 4), roof, 0, 15.7, 0, 0, Math.PI / 4, 0);
  spire.castShadow = true;
  box(group, 0.08, 1.2, 0.08, bronze, 0, 18.4, 0);
  box(group, 0.55, 0.08, 0.08, bronze, 0, 18.55, 0);
  // Orologio illuminato.
  const clock = add(group, new THREE.CylinderGeometry(0.46, 0.46, 0.08, 14), GLOW(0xf6dc9e, 0.5), 0, 10.2, 1.5, Math.PI / 2, 0, 0);
  clock.name = "tower-clock";
  return group;
}

export function createDistantHouses(): THREE.Group {
  const kit = kitProp("distantHouses", { wall: 0x7a6a62, roof: 0x4a2a2c });
  if (kit) return kit;

  const group = tagged(new THREE.Group(), "distantHouses");
  const walls = [M(0x8a7668, 0.95), M(0x7a6c62, 0.95), M(0x94806e, 0.95)];
  const roofs = [M(0x5a302e, 0.9), M(0x4a2c2c, 0.9)];
  const window = GLOW(0xf2b45e, 1.1);
  const specs: Array<[number, number, number, number]> = [
    [-10.4, 4.4, 3.1, 2.6],
    [-6.4, 3.6, 2.6, 3.2],
    [-2.9, 5.0, 3.4, 2.8],
    [0.9, 3.4, 3.0, 2.2],
    [4.6, 4.6, 3.3, 2.8],
    [8.6, 3.8, 3.2, 2.5],
    [11.8, 4.0, 2.4, 2.4]
  ];
  specs.forEach(([x, w, h, d], index) => {
    const wallMat = walls[index % walls.length];
    const roofMat = roofs[index % roofs.length];
    box(group, w, h, d, wallMat, x, h / 2, 0);
    add(group, new THREE.ConeGeometry(Math.max(w, d) * 0.72, 1.5, 4), roofMat, x, h + 0.75, 0, 0, Math.PI / 4, 0);
    for (let wx = -1; wx <= 1; wx += 2) {
      for (let wy = 0; wy < 2; wy += 1) {
        if ((index + wy + Math.abs(wx)) % 3 === 0) continue;
        box(group, 0.34, 0.5, 0.08, window, x + wx * (w * 0.24), 1.3 + wy * 1.15 + h * 0.12, d / 2 + 0.02);
      }
    }
  });
  return group;
}

/* ------------------------------------------------------------ cabina */

export function createProjector(accent = 0xf2b45e): THREE.Group {
  const kit = kitProp("projector", { accent, brass: 0xd2a05a, neon: accent });
  if (kit) return kit;

  const group = tagged(new THREE.Group(), "projector");
  const body = M(0x3a2620, 0.72);
  const body2 = M(0x2a2328, 0.6, 0.25);
  const brass = M(0xc9964a, 0.4, 0.55);
  const dark = M(0x1a1c22, 0.6, 0.3);
  const glass = GLOW(0xffd58a, 2.0, 0xfff0cc);
  const film = M(0x5a3a2a, 0.8);

  box(group, 1.34, 0.2, 1.1, dark, 0, 0.1, 0);
  for (const [sx, sz] of [[-0.5, 0.4], [0.5, 0.4], [-0.5, -0.4], [0.5, -0.4]] as const) {
    cyl(group, 0.07, 0.09, 0.18, 6, brass, sx, 0.09, sz);
  }
  box(group, 1.22, 0.86, 0.96, body, 0, 0.63, 0);
  box(group, 1.06, 0.5, 0.08, body2, 0, 0.66, 0.49);
  box(group, 0.2, 0.08, 0.03, brass, 0, 0.7, 0.54);
  // Corpo superiore.
  box(group, 1.18, 0.46, 0.86, body2, 0, 1.3, 0);
  box(group, 1.24, 0.08, 0.92, brass, 0, 1.56, 0);
  // Lanterna (lamp house) dietro, con caminetto di sfogo.
  box(group, 0.78, 0.74, 0.52, brass, 0, 1.36, -0.42);
  for (let i = 0; i < 4; i += 1) box(group, 0.06, 0.5, 0.05, dark, -0.24 + i * 0.16, 1.36, -0.69);
  cyl(group, 0.1, 0.12, 0.42, 8, dark, 0.26, 1.9, -0.42);
  add(group, new THREE.CylinderGeometry(0.14, 0.1, 0.12, 8), brass, 0.26, 2.14, -0.42);
  // Obiettivo verso +z.
  cyl(group, 0.15, 0.2, 0.48, 10, dark, 0, 1.32, 0.66, Math.PI / 2, 0, 0);
  cyl(group, 0.19, 0.19, 0.08, 10, brass, 0, 1.32, 0.62, Math.PI / 2, 0, 0);
  cyl(group, 0.12, 0.12, 0.04, 10, glass, 0, 1.32, 0.92, Math.PI / 2, 0, 0);
  // Manovella laterale.
  add(group, new THREE.TorusGeometry(0.2, 0.03, 6, 14), brass, 0.68, 1.05, 0.2, 0, Math.PI / 2, 0);
  box(group, 0.06, 0.06, 0.2, brass, 0.68, 1.05, 0.2);
  // Due bobine in alto.
  for (const [x, y, r] of [[-0.36, 2.02, 0.42], [0.38, 1.98, 0.38]] as const) {
    cyl(group, 0.42 * (r / 0.42), 0.42 * (r / 0.42), 0.05, 16, dark, x, y - 0.04, 0);
    cyl(group, r * 0.74, r * 0.74, 0.07, 14, film, x, y - 0.04, 0);
    cyl(group, 0.11, 0.11, 0.1, 8, brass, x, y - 0.04, 0);
    add(group, new THREE.TorusGeometry(r, 0.025, 5, 16), brass, x, y - 0.04, 0, Math.PI / 2, 0, 0);
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2;
      box(group, r * 0.62, 0.03, 0.05, dark, x + Math.cos(a) * r * 0.38, y - 0.04, Math.sin(a) * r * 0.38, 0, -a, 0);
    }
    box(group, 0.05, 0.36, 0.05, dark, x, y - 0.28, 0);
  }
  box(group, 0.62, 0.035, 0.08, film, 0.08, 1.73, 0.05);
  return group;
}

export function createReelCabinet(accent = 0xf2b45e): THREE.Group {
  const kit = kitProp("reelCabinet", { accent, wall: 0x3a2a22 });
  if (kit) return kit;

  const group = tagged(new THREE.Group(), "reelCabinet");
  const wood = M(0x3a2a22, 0.85);
  const woodLight = M(0x54392c, 0.85);
  const dark = M(0x17141a, 0.85);
  const tin = M(0x8a8f96, 0.45, 0.5);
  const brass = M(0xc9964a, 0.45, 0.5);
  const red = M(0x9a3a34, 0.8);
  const film = M(0x4a3528, 0.85);
  box(group, 3.0, 2.6, 0.14, wood, 0, 1.3, -0.4);
  box(group, 0.12, 2.6, 0.86, wood, -1.44, 1.3, 0);
  box(group, 0.12, 2.6, 0.86, wood, 1.44, 1.3, 0);
  box(group, 3.0, 0.14, 0.9, woodLight, 0, 2.62, 0);
  box(group, 3.0, 0.24, 0.9, wood, 0, 0.12, 0);
  for (const y of [0.66, 1.14, 1.62, 2.1]) {
    box(group, 2.8, 0.07, 0.84, woodLight, 0, y, 0);
  }
  // Bobine e scatole di latta sulle mensole.
  const shelves = [0.36, 0.86, 1.34, 1.82, 2.34];
  shelves.forEach((y, row) => {
    const count = 7;
    for (let i = 0; i < count; i += 1) {
      const x = -1.2 + i * 0.4;
      if ((i + row) % 4 === 0) {
        box(group, 0.3, 0.26, 0.5, i === 2 && row === 4 ? red : tin, x, y + 0.13, 0.02);
      } else if ((i + row) % 3 === 0) {
        box(group, 0.26, 0.32, 0.26, red, x, y + 0.16, 0.04);
      } else {
        cyl(group, 0.16, 0.16, 0.18, 10, film, x, y + 0.2, 0.02, Math.PI / 2, 0, 0);
        add(group, new THREE.TorusGeometry(0.17, 0.025, 5, 12), i % 2 ? tin : brass, x, y + 0.2, 0.11);
      }
    }
  });
  // Maniglie e cartellino.
  for (const sx of [-1, 1]) add(group, new THREE.SphereGeometry(0.055, 8, 6), brass, sx * 0.74, 1.4, 0.46);
  box(group, 0.42, 0.14, 0.03, red, -0.85, 2.36, 0.46);
  box(group, 0.5, 0.2, 0.06, dark, 0.3, 0.3, 0.44);
  return group;
}

export function createFilmReel(accent = 0xf2b45e, film = 0x8a5a3a): THREE.Group {
  const kit = kitProp("filmReel", { accent, cloth2: film });
  if (kit) return kit;

  const group = tagged(new THREE.Group(), "filmReel");
  const flange = M(0x6a7078, 0.4, 0.55);
  const brass = M(0xc9964a, 0.4, 0.55);
  const filmMat = M(film, 0.75);
  cyl(group, 0.42, 0.42, 0.025, 18, flange, 0, 0.04, 0);
  cyl(group, 0.33, 0.33, 0.055, 16, filmMat, 0, 0.08, 0);
  cyl(group, 0.1, 0.1, 0.11, 10, brass, 0, 0.09, 0);
  cyl(group, 0.42, 0.42, 0.025, 18, flange, 0, 0.14, 0);
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    box(group, 0.14, 0.02, 0.1, M(0x2a2622, 0.9), Math.cos(a) * 0.24, 0.16, Math.sin(a) * 0.24, 0, -a, 0);
  }
  box(group, 0.5, 0.012, 0.07, filmMat, 0.36, 0.03, 0.1, 0, 0.35, 0);
  if (accent) {
    box(group, 0.16, 0.026, 0.05, M(accent, 0.7), -0.24, 0.162, 0.22, 0, 0.5, 0);
  }
  return group;
}

export function createBoothWindow(accent = 0xf2b45e): THREE.Group {
  const kit = kitProp("boothWindow", { accent, brass: 0xc9964a });
  if (kit) return kit;

  const group = tagged(new THREE.Group(), "boothWindow");
  const frame = M(0x2a1c16, 0.85);
  const brass = M(0xc9964a, 0.45, 0.5);
  const glass = GLOW(0xffc978, 1.15, 0xfff0cc);
  box(group, 1.7, 0.14, 0.16, frame, 0, 0.68, 0);
  box(group, 1.7, 0.14, 0.16, frame, 0, -0.68, 0);
  box(group, 0.14, 1.5, 0.16, frame, -0.78, 0, 0);
  box(group, 0.14, 1.5, 0.16, frame, 0.78, 0, 0);
  box(group, 1.42, 1.22, 0.06, glass, 0, 0, 0.01);
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const) {
    box(group, 0.14, 0.14, 0.18, brass, sx * 0.78, sy * 0.68, 0.02);
  }
  box(group, 0.05, 1.22, 0.05, frame, 0, 0, 0.04);
  return group;
}

export function createDeskLamp(accent = 0xf2b45e): THREE.Group {
  const kit = kitProp("deskLamp", { accent, wall: 0x4a3228, neon: accent });
  if (kit) return kit;

  const group = tagged(new THREE.Group(), "deskLamp");
  const wood = M(0x4a3228, 0.85);
  const woodDark = M(0x2e201a, 0.85);
  const brass = M(0xc9964a, 0.45, 0.5);
  const paper = M(0xeadfc8, 0.9);
  const shade = M(0x3d4f3a, 0.7);
  const glow = GLOW(0xffd082, 1.7, 0xfff0c8);
  box(group, 2.1, 0.08, 1.0, wood, 0, 0.8, 0);
  box(group, 1.86, 0.2, 0.84, woodDark, 0, 0.68, 0);
  box(group, 0.6, 0.16, 0.04, wood, 0, 0.68, 0.44);
  add(group, new THREE.SphereGeometry(0.045, 8, 6), brass, 0, 0.68, 0.47);
  for (const [sx, sz] of [[-0.92, 0.4], [0.92, 0.4], [-0.92, -0.4], [0.92, -0.4]] as const) {
    box(group, 0.1, 0.72, 0.1, woodDark, sx, 0.36, sz);
  }
  // Lampada da tavolo.
  cyl(group, 0.2, 0.24, 0.07, 10, brass, -0.62, 0.88, -0.1);
  cyl(group, 0.035, 0.045, 0.5, 6, brass, -0.62, 1.14, -0.1);
  tubeBetween(group, new THREE.Vector3(-0.62, 1.36, -0.1), new THREE.Vector3(-0.46, 1.54, 0.06), 0.03, brass, 5);
  shade.side = THREE.DoubleSide;
  add(group, new THREE.ConeGeometry(0.28, 0.24, 10, 1, true), shade, -0.42, 1.48, 0.1, 0.35, 0, -0.25);
  add(group, new THREE.SphereGeometry(0.075, 8, 6), glow, -0.4, 1.39, 0.1);
  // Cornice fotografata.
  box(group, 0.44, 0.56, 0.05, woodDark, 0.34, 1.14, -0.02, -0.14, 0, 0);
  box(group, 0.34, 0.44, 0.02, paper, 0.34, 1.15, 0.02, -0.14, 0, 0);
  box(group, 0.16, 0.2, 0.01, M(0x8a6a4a, 0.9), 0.34, 1.17, 0.04, -0.14, 0, 0);
  cycFrameStand(group, woodDark);
  // Boccetta delle gocce e fogli.
  cyl(group, 0.05, 0.06, 0.16, 7, M(0x7f9e8a, 0.35, 0.1), 0.78, 0.92, -0.18);
  cyl(group, 0.035, 0.035, 0.07, 7, M(0x2a2420, 0.8), 0.78, 1.035, -0.18);
  box(group, 0.44, 0.015, 0.32, paper, 0.1, 0.85, 0.2, 0, 0.25, 0);
  box(group, 0.35, 0.012, 0.26, paper, -0.22, 0.86, 0.26, 0, -0.2, 0);
  return group;
}

function cycFrameStand(group: THREE.Group, material: THREE.Material): void {
  box(group, 0.06, 0.04, 0.22, material, 0.34, 0.86, -0.1);
}

export function createScreenFrame(accent = 0xb83a34, screenColor = 0xf4ead2): THREE.Group {
  const kit = kitProp("screenFrame", { accent, velvet: accent, screen_glow: screenColor });
  if (kit) return kit;

  const group = tagged(new THREE.Group(), "screenFrame");
  const frame = M(0x2a1c1c, 0.85);
  const velvet = VELVET(accent);
  const velvetDark = VELVET(0x6e1f28);
  const gold = M(0xc9964a, 0.45, 0.5);
  const screen = GLOW(screenColor, 0.45, screenColor);
  // Schermo.
  box(group, 9.6, 5.4, 0.12, frame, 0, 4.05, -0.2);
  const canvas = box(group, 9.24, 5.04, 0.06, screen, 0, 4.05, -0.12);
  canvas.name = "screen-canvas";
  canvas.userData.screen = true;
  box(group, 9.7, 0.18, 0.26, gold, 0, 6.82, -0.1);
  box(group, 9.7, 0.18, 0.26, gold, 0, 1.28, -0.1);
  // Sipario laterale a pieghe.
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 5; i += 1) {
      const z = 0.22 + (i % 2) * 0.06;
      box(group, 0.42, 6.1, 0.34, i % 2 ? velvetDark : velvet, sx * (4.78 + i * 0.42), 3.92, z);
    }
    box(group, 0.86, 6.2, 0.4, velvet, sx * 5.85, 3.92, 0.24);
    box(group, 0.22, 6.3, 0.08, gold, sx * 4.68, 3.95, 0.52);
  }
  // Mantovana superiore con festoni.
  box(group, 11.9, 0.78, 0.46, velvet, 0, 6.98, 0.2);
  for (let i = 0; i < 8; i += 1) {
    const x = -5.2 + i * 1.49;
    add(group, new THREE.SphereGeometry(0.36, 10, 6), velvetDark, x, 6.5, 0.34).scale.set(1.6, 0.72, 0.5);
  }
  box(group, 12.0, 0.16, 0.56, gold, 0, 7.36, 0.22);
  box(group, 12.0, 0.12, 0.56, gold, 0, 6.6, 0.46);
  return group;
}

export function createPiano(): THREE.Group {
  const kit = kitProp("piano", { wall: 0x3a241c, accent: 0xd8c7a3, brass: 0xc9964a });
  if (kit) return kit;

  const group = tagged(new THREE.Group(), "piano");
  const wood = M(0x3a241c, 0.78);
  const woodLight = M(0x5a3826, 0.82);
  const dark = M(0x151318, 0.8);
  const ivory = M(0xe9dfc8, 0.6);
  const brass = M(0xc9964a, 0.4, 0.55);
  const paper = M(0xf1e7d0, 0.9);
  const glow = GLOW(0xffcf86, 1.3);
  box(group, 1.9, 0.98, 0.66, wood, 0, 0.52, -0.12);
  box(group, 1.86, 0.54, 0.38, woodLight, 0, 1.26, -0.28);
  box(group, 2.0, 0.1, 0.78, wood, 0, 1.55, -0.18);
  // Tastiera.
  box(group, 1.76, 0.12, 0.42, wood, 0, 0.9, 0.34);
  for (let i = 0; i < 18; i += 1) {
    box(group, 0.08, 0.035, 0.28, ivory, -0.68 + i * 0.08, 0.975, 0.42);
  }
  for (let i = 0; i < 12; i += 1) {
    if (i % 7 === 2 || i % 7 === 6) continue;
    box(group, 0.05, 0.04, 0.17, dark, -0.64 + i * 0.12, 1.0, 0.37);
  }
  box(group, 1.8, 0.08, 0.14, wood, 0, 0.87, 0.56);
  // Leggio con spartito.
  box(group, 0.9, 0.42, 0.04, wood, 0, 1.32, 0.0, -0.22, 0, 0);
  box(group, 0.62, 0.28, 0.02, paper, 0, 1.34, 0.04, -0.22, 0, 0);
  // Candelieri e lucine.
  for (const sx of [-1, 1]) {
    box(group, 0.08, 0.34, 0.06, brass, sx * 0.78, 1.68, -0.08);
    add(group, new THREE.SphereGeometry(0.07, 8, 6), glow, sx * 0.78, 1.9, -0.08);
  }
  // Pedaliere e pedali.
  box(group, 0.72, 0.1, 0.22, brass, 0, 0.12, 0.32);
  for (const x of [-0.16, 0, 0.16]) box(group, 0.09, 0.04, 0.2, brass, x, 0.09, 0.46);
  // Panchetto.
  box(group, 0.76, 0.09, 0.42, woodLight, 0, 0.56, 0.92);
  for (const [sx, sz] of [[-0.3, 0.82], [0.3, 0.82], [-0.3, 1.02], [0.3, 1.02]] as const) {
    box(group, 0.07, 0.54, 0.07, wood, sx, 0.29, sz);
  }
  return group;
}

export function createSeatRow(velvetColor = 0xb83a34): THREE.Group {
  const kit = kitProp("seatRow", { velvet: velvetColor, wall: 0x4a2e22, accent: 0xc9964a });
  if (kit) return kit;

  const group = tagged(new THREE.Group(), "seatRow");
  const velvet = VELVET(velvetColor);
  const velvetDark = VELVET(0x8f2a2c);
  const frame = M(0x3a241c, 0.85);
  const brass = M(0xc9964a, 0.45, 0.5);
  for (const x of [-0.8, 0, 0.8]) {
    box(group, 0.62, 0.16, 0.6, velvet, x, 0.56, 0.06);
    box(group, 0.62, 0.16, 0.56, velvetDark, x, 0.47, 0.08);
    box(group, 0.62, 0.74, 0.16, velvet, x, 0.96, -0.3, -0.12, 0, 0);
    box(group, 0.54, 0.5, 0.06, velvetDark, x, 1.0, -0.39, -0.12, 0, 0);
  }
  box(group, 2.42, 0.34, 0.72, frame, 0, 0.24, -0.02);
  box(group, 2.46, 0.1, 0.86, frame, 0, 0.08, 0);
  for (const x of [-1.2, -0.4, 0.4, 1.2]) {
    box(group, 0.09, 0.62, 0.62, frame, x, 0.68, 0);
    box(group, 0.13, 0.07, 0.72, frame, x, 0.99, 0);
    add(group, new THREE.SphereGeometry(0.035, 6, 5), brass, x, 0.88, 0.34);
  }
  return group;
}

/* ------------------------------------------------------------ sala e dettagli */

export function createWallClock(): THREE.Group {
  const kit = kitProp("wallClock", { accent: 0xf2b45e, brass: 0xc9964a });
  if (kit) return kit;

  const group = tagged(new THREE.Group(), "wallClock");
  const frame = M(0x3a241c, 0.8);
  const brass = M(0xc9964a, 0.4, 0.55);
  const face = GLOW(0xf4e6c8, 0.35, 0xf4e6c8);
  const dark = M(0x1a1618, 0.8);
  add(group, new THREE.TorusGeometry(0.44, 0.06, 7, 20), frame, 0, 0, 0);
  add(group, new THREE.TorusGeometry(0.36, 0.02, 5, 20), brass, 0, 0, 0.04);
  add(group, new THREE.CylinderGeometry(0.39, 0.39, 0.06, 20), face, 0, 0, 0, Math.PI / 2, 0, 0);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    box(group, i % 3 === 0 ? 0.035 : 0.02, i % 3 === 0 ? 0.1 : 0.06, 0.02, dark, Math.sin(a) * 0.31, Math.cos(a) * 0.31, 0.05, 0, 0, -a);
  }
  box(group, 0.035, 0.2, 0.025, dark, 0.05, 0.09, 0.07, 0, 0, -0.5);
  box(group, 0.028, 0.29, 0.025, dark, 0.02, 0.13, 0.075, 0, 0, -0.15);
  add(group, new THREE.SphereGeometry(0.045, 8, 6), brass, 0, 0, 0.09);
  return group;
}

export function createCrate(): THREE.Group {
  const kit = kitProp("crate", { wall: 0x8a6a48, roof: 0x5a3e28 });
  if (kit) return kit;

  const group = tagged(new THREE.Group(), "crate");
  const wood = M(0x8a6a48, 0.9);
  const woodDark = M(0x5a3e28, 0.9);
  const metal = M(0x4a4f56, 0.5, 0.4);
  const tin = M(0x8a8f96, 0.45, 0.5);
  box(group, 0.92, 0.6, 0.62, wood, 0, 0.32, 0);
  for (const y of [0.06, 0.32, 0.58]) {
    box(group, 0.96, 0.07, 0.66, woodDark, 0, y, 0);
  }
  for (const sx of [-0.42, 0.42]) {
    for (const sz of [-0.27, 0.27]) {
      box(group, 0.08, 0.62, 0.08, metal, sx, 0.32, sz);
    }
  }
  box(group, 0.6, 0.06, 0.4, woodDark, 0, 0.65, 0, 0, 0.2, 0);
  cyl(group, 0.2, 0.2, 0.1, 12, tin, 0.14, 0.7, 0.05);
  return group;
}

/* ------------------------------------------------------------ atmosfera */

/** Pioggia in punti: gocce che cadono e ricominciano, su tutta la scena. */
export class Rain {
  readonly points: THREE.Points;
  private readonly positions: Float32Array;
  private readonly speeds: Float32Array;
  private readonly areaX = 22;
  private readonly areaZ = 18;
  private readonly top = 11;

  constructor(count = 900) {
    const geometry = new THREE.BufferGeometry();
    this.positions = new Float32Array(count * 3);
    this.speeds = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      this.positions[i * 3] = (Math.random() - 0.5) * this.areaX;
      this.positions[i * 3 + 1] = Math.random() * this.top;
      this.positions[i * 3 + 2] = (Math.random() - 0.5) * this.areaZ;
      this.speeds[i] = 14 + Math.random() * 10;
    }
    geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    const material = new THREE.PointsMaterial({
      color: 0xbcd4ee,
      size: 0.075,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      sizeAttenuation: true
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
  }

  update(dt: number): void {
    const count = this.speeds.length;
    for (let i = 0; i < count; i += 1) {
      this.positions[i * 3 + 1] -= this.speeds[i] * dt;
      this.positions[i * 3] -= dt * 2.4;
      if (this.positions[i * 3 + 1] < 0) {
        this.positions[i * 3 + 1] = this.top;
        this.positions[i * 3] = (Math.random() - 0.5) * this.areaX;
        this.positions[i * 3 + 2] = (Math.random() - 0.5) * this.areaZ;
      }
    }
    (this.points.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
  }

  dispose(): void {
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}

/** Polvere sospesa nel fascio di luce del proiettore. */
export class DustMotes {
  readonly points: THREE.Points;
  private readonly positions: Float32Array;
  private readonly phases: Float32Array;
  private readonly height: number;

  constructor(count = 140, width = 7, height = 4.4, depth = 7) {
    this.height = height;
    const geometry = new THREE.BufferGeometry();
    this.positions = new Float32Array(count * 3);
    this.phases = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      this.positions[i * 3] = (Math.random() - 0.5) * width;
      this.positions[i * 3 + 1] = Math.random() * height;
      this.positions[i * 3 + 2] = -Math.random() * depth;
      this.phases[i] = Math.random() * Math.PI * 2;
    }
    geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    const material = new THREE.PointsMaterial({
      color: 0xffd9a0,
      size: 0.06,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
  }

  update(time: number): void {
    const count = this.phases.length;
    for (let i = 0; i < count; i += 1) {
      const p = this.phases[i];
      this.positions[i * 3] += Math.sin(time * 0.35 + p) * 0.0016;
      this.positions[i * 3 + 1] += Math.cos(time * 0.28 + p * 1.3) * 0.0014 + 0.0006;
      if (this.positions[i * 3 + 1] > this.height) this.positions[i * 3 + 1] = 0.2;
    }
    (this.points.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
  }

  dispose(): void {
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}

/** Fumo che sale dalla lampada o dalla presa annerita. */
export class Smoke {
  readonly points: THREE.Points;
  private readonly positions: Float32Array;
  private readonly phases: Float32Array;
  constructor(count = 90, width = 1.6, baseX = 0, baseZ = 0) {
    const geometry = new THREE.BufferGeometry();
    this.positions = new Float32Array(count * 3);
    this.phases = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      this.positions[i * 3] = (Math.random() - 0.5) * width;
      this.positions[i * 3 + 1] = Math.random() * 4.2;
      this.positions[i * 3 + 2] = (Math.random() - 0.5) * width;
      this.phases[i] = Math.random() * Math.PI * 2;
    }
    geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    const material = new THREE.PointsMaterial({
      color: 0xb9a696,
      size: 0.26,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      sizeAttenuation: true
    });
    this.points = new THREE.Points(geometry, material);
    this.points.position.set(baseX, 1.6, baseZ);
    this.points.frustumCulled = false;
  }

  update(dt: number, time: number): void {
    const count = this.phases.length;
    for (let i = 0; i < count; i += 1) {
      const p = this.phases[i];
      this.positions[i * 3] += Math.sin(time * 0.8 + p) * dt * 0.16;
      this.positions[i * 3 + 1] += dt * (0.45 + (i % 5) * 0.05);
      this.positions[i * 3 + 2] += Math.cos(time * 0.6 + p) * dt * 0.12;
      if (this.positions[i * 3 + 1] > 4.6) {
        this.positions[i * 3] = (Math.random() - 0.5) * 1.2;
        this.positions[i * 3 + 1] = 0;
        this.positions[i * 3 + 2] = (Math.random() - 0.5) * 1.2;
      }
    }
    (this.points.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
  }

  dispose(): void {
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}

/** Cono di luce del proiettore: piccolo all'obiettivo, largo sullo schermo (-z). */
export function createProjectorBeam(color = 0xffd08a, length = 9.4, endRadius = 3.7, opacity = 0.14): THREE.Mesh {
  const geometry = new THREE.CylinderGeometry(endRadius, 0.08, length, 28, 1, true);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0, -length / 2);
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

/** Grande schermo della sala (piano emissivo separato, animato nel mondo). */
export function createProjectionScreen(): THREE.Mesh {
  const material = new THREE.MeshStandardMaterial({
    color: 0xf4ead2,
    emissive: 0xffe4b0,
    emissiveIntensity: 0.4,
    roughness: 0.9,
    flatShading: true
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 5.0), material);
  mesh.receiveShadow = false;
  return mesh;
}
