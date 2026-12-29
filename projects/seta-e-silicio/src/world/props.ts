import * as THREE from "three";
import { Water } from "three/addons/objects/Water.js";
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

export interface WaterLike {
  mesh: THREE.Mesh;
  update(time: number): void;
  dispose(): void;
}

/**
 * Normal map procedurale dell'acqua: increspature sommate a frequenze
 * diverse, ripetuta e scorrevole nel tempo. Il colore viene dal capitolo,
 * il dettaglio dalla texture.
 */
function waterNormalTexture(repeatX = 7, repeatY = 2.4): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const image = ctx.createImageData(size, size);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const u = (x / size) * Math.PI * 2;
        const v = (y / size) * Math.PI * 2;
        const hx = Math.cos(u * 3 + v) * 0.5 + Math.cos(u * 7 - v * 3) * 0.3;
        const hy = Math.cos(v * 4 + u) * 0.5 + Math.cos(v * 9 - u * 2) * 0.3;
        const i = (y * size + x) * 4;
        image.data[i] = 128 + hx * 55;
        image.data[i + 1] = 128 + hy * 55;
        image.data[i + 2] = 255;
        image.data[i + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  return texture;
}

/**
 * Acqua con riflessione planare reale (three/addons Water): specchia case,
 * lanterne e cielo nel canale. Solo su GPU desktop; su mobile/low-power si
 * usa createWater (normali + ambiente).
 */
export function createReflectiveWater(
  color: number,
  sunColor: number,
  fog: THREE.Fog | null,
  width = 8,
  length = 56,
  z = -9
): WaterLike | null {
  try {
    const geometry = new THREE.PlaneGeometry(length, width, 1, 1);
    const normals = waterNormalTexture(1, 1);
    const water = new Water(geometry, {
      textureWidth: 512,
      textureHeight: 512,
      waterNormals: normals,
      sunDirection: new THREE.Vector3(0.42, 0.78, 0.46).normalize(),
      sunColor,
      waterColor: color,
      distortionScale: 1.25,
      fog: Boolean(fog),
      alpha: 0.96
    });
    water.material.uniforms.size.value = 16;
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, 0.02, z);
    water.receiveShadow = true;
    return {
      mesh: water,
      update(time) {
        water.material.uniforms.time.value = time * 0.55;
      },
      dispose() {
        geometry.dispose();
        normals.dispose();
        const mirror = water.material.uniforms.mirrorSampler?.value as THREE.Texture | undefined;
        mirror?.dispose();
        water.material.dispose();
      }
    };
  } catch {
    return null;
  }
}

export function createWater(color: number, width = 8, length = 56, z = -9): WaterLike {
  const geometry = new THREE.PlaneGeometry(length, width, 72, 16);
  const normalMap = waterNormalTexture();
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.12,
    metalness: 0.2,
    normalMap,
    normalScale: new THREE.Vector2(0.5, 0.5),
    envMapIntensity: 1.45,
    transparent: true,
    opacity: 0.94
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, 0.02, z);
  mesh.receiveShadow = true;
  const base = geometry.attributes.position.array.slice() as Float32Array;
  return {
    mesh,
    update(time) {
      const pos = geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 1) {
        const x = base[i * 3];
        const y = base[i * 3 + 1];
        pos.setZ(i, Math.sin(x * 0.45 + time * 1.1) * 0.07 + Math.cos(y * 0.7 + time * 0.8) * 0.05);
      }
      pos.needsUpdate = true;
      geometry.computeVertexNormals();
      normalMap.offset.set(time * 0.02, time * 0.013);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      normalMap.dispose();
    }
  };
}

export function createEmbankment(color: number): THREE.Group {
  const kit = kitProp("embankment", { stone: color });
  if (kit) return kit;
  const group = new THREE.Group();
  const stone = mat(color);
  const dark = mat(0x4f5148);
  box(group, 58, 0.7, 1.2, stone, 0, 0.15, -5.6);
  box(group, 58, 0.7, 1.2, stone, 0, 0.15, -12.4);
  box(group, 58, 0.35, 0.6, dark, 0, 0.55, -5.6);
  box(group, 58, 0.35, 0.6, dark, 0, 0.55, -12.4);
  for (let x = -26; x <= 26; x += 4) {
    box(group, 0.5, 0.7, 1.3, dark, x, 0.7, -5.6);
    box(group, 0.5, 0.7, 1.3, dark, x, 0.7, -12.4);
  }
  return group;
}

export function createBridge(stoneColor = 0x8f8a7b, accent = 0xb35a43): THREE.Group {
  const kit = kitProp("bridge", { stone: stoneColor, accent });
  if (kit) {
    kit.position.set(0, 0, -9);
    return kit;
  }
  const group = new THREE.Group();
  group.position.set(0, 0, -9);
  const stone = mat(stoneColor);
  const dark = mat(0x55584f);
  const red = mat(accent);
  for (let index = 0; index < 9; index += 1) {
    const z = -4 + index;
    const y = 0.4 + Math.sin((index / 8) * Math.PI) * 1.4;
    box(group, 3.8, 0.28, 1.05, stone, 0, y, z);
    box(group, 0.18, 0.9, 0.18, dark, -1.85, y + 0.55, z);
    box(group, 0.18, 0.9, 0.18, dark, 1.85, y + 0.55, z);
  }
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3(
      Array.from({ length: 9 }, (_, index) => {
        const z = -4 + index;
        const y = 1.55 + Math.sin((index / 8) * Math.PI) * 1.4;
        return new THREE.Vector3(side * 1.85, y, z);
      })
    );
    const rail = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.055, 5, false), red);
    rail.castShadow = true;
    group.add(rail);
  }
  return group;
}

export function createHouse(width: number, depth: number, height: number, wall = 0xe8ddc8, roof = 0x3c4544, accent = 0xb35a43): THREE.Group {
  // Il kit è modellato a createHouse(5, 4.2, 3.4): si scala sulle misure chieste.
  const kit = kitProp("house", { wall, roof, accent });
  if (kit) {
    kit.scale.set(width / 5, height / 3.4, depth / 4.2);
    return kit;
  }
  const group = new THREE.Group();
  const wallMat = mat(wall, 0.95);
  const roofMat = mat(roof, 0.85);
  const woodMat = mat(0x584537);
  const light = glowMat(0xf2c15e, 0.9);
  box(group, width, height, depth, wallMat, 0, height / 2, 0);
  box(group, width * 1.18, 0.16, depth * 1.22, roofMat, 0, height + 0.04, 0);
  box(group, width * 1.05, 0.2, depth * 1.1, roofMat, 0, height + 0.2, 0);
  const eaveLeft = box(group, width * 0.2, 0.14, depth * 1.28, roofMat, -width * 0.58, height + 0.02, 0);
  eaveLeft.rotation.z = -0.16;
  const eaveRight = box(group, width * 0.2, 0.14, depth * 1.28, roofMat, width * 0.58, height + 0.02, 0);
  eaveRight.rotation.z = 0.16;
  box(group, 0.12, 0.18, depth * 1.3, roofMat, 0, height + 0.42, 0);
  const win = box(group, width * 0.42, height * 0.28, 0.05, light, 0, height * 0.58, depth / 2 + 0.03);
  win.castShadow = false;
  box(group, width * 0.18, height * 0.6, 0.06, woodMat, 0, height * 0.3, depth / 2 + 0.04);
  const lantern = createLantern(accent, 0.32);
  lantern.position.set(width * 0.34, height * 0.78, depth / 2 + 0.32);
  group.add(lantern);
  return group;
}

export function createLantern(color = 0xb94b3f, scale = 1): THREE.Group {
  const kit = kitProp("lantern", { accent: color });
  if (kit) {
    kit.scale.setScalar(scale);
    return kit;
  }
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16 * scale, 0.2 * scale, 0.28 * scale, 8),
    glowMat(color, 1.8)
  );
  body.castShadow = false;
  group.add(body);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.08 * scale, 0.05 * scale, 8), mat(0xd9a441, 0.5, 0.2));
  cap.position.y = 0.16 * scale;
  group.add(cap);
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22 * scale, 4), mat(0xd9a441));
  tassel.position.y = -0.24 * scale;
  group.add(tassel);
  return group;
}

export function createWillow(scale = 1, foliage = 0x6f8f62): THREE.Group {
  const kit = kitProp("willow", { foliage });
  if (kit) {
    kit.scale.setScalar(scale);
    return kit;
  }
  const group = new THREE.Group();
  const bark = mat(0x5d4938);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.24 * scale, 2.6 * scale, 18), bark);
  trunk.position.y = 1.3 * scale;
  group.add(trunk);
  const leaf = mat(foliage, 0.9);
  const leafDark = mat(0x526e4a, 0.9);
  // rami che ricadono, sempre sopra le teste: sotto il salice si passa
  for (let index = 0; index < 14; index += 1) {
    const angle = (index / 14) * Math.PI * 2;
    const [c, n] = [Math.cos(angle) * scale, Math.sin(angle) * scale];
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(c * 0.5, 3.1 * scale, n * 0.5),
      new THREE.Vector3(c * 1.5, 3.2 * scale, n * 1.5),
      new THREE.Vector3(c * 1.55, 2.25 * scale, n * 1.55)
    );
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.09 * scale, 7, false), index % 2 ? leaf : leafDark));
  }
  const crown = new THREE.Mesh(new THREE.SphereGeometry(1.25 * scale, 24, 16), leaf);
  crown.position.y = 3.05 * scale;
  crown.scale.y = 0.6;
  group.add(crown);
  return group;
}

export function createTeaHouse(accent = 0xb35a43): THREE.Group {
  const kit = kitProp("teaHouse", { accent });
  if (kit) return kit;
  const group = new THREE.Group();
  const wood = mat(0x5a4433);
  const paper = mat(0xf0dfb8, 0.9);
  const dark = mat(0x3a3b35);
  box(group, 6.5, 0.18, 4.2, wood, 0, 0.1, 0);
  for (const x of [-2.8, 2.8]) {
    for (const z of [-1.6, 1.6]) box(group, 0.18, 3.2, 0.18, wood, x, 1.65, z);
  }
  box(group, 7.2, 0.2, 4.8, dark, 0, 3.3, 0);
  const eave = box(group, 7.8, 0.16, 5.1, dark, 0, 3.2, 0);
  eave.rotation.z = 0.02;
  box(group, 2.4, 0.8, 0.7, wood, 0, 0.55, 1.2);
  box(group, 1.6, 0.06, 0.8, paper, 0, 1.02, 1.2);
  for (const x of [-2.2, 0, 2.2]) {
    const lantern = createLantern(accent, 0.7);
    lantern.position.set(x, 2.75, 1.9);
    group.add(lantern);
  }
  return group;
}

export function createCalligraphyTable(): THREE.Group {
  const kit = kitProp("calligraphyTable");
  if (kit) return kit;
  const group = new THREE.Group();
  const wood = mat(0x6b4c35);
  box(group, 2.4, 0.12, 1.1, wood, 0, 0.82, 0);
  for (const x of [-0.9, 0.9]) for (const z of [-0.35, 0.35]) box(group, 0.1, 0.8, 0.1, wood, x, 0.4, z);
  box(group, 1.6, 0.02, 0.7, mat(0xe9dfc7), 0, 0.9, 0);
  box(group, 0.2, 0.06, 0.12, mat(0x1e2a38), -0.45, 0.94, 0.2);
  const brush = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 5), mat(0x8b5b3d));
  brush.position.set(0.35, 0.98, 0.1);
  brush.rotation.z = 0.6;
  group.add(brush);
  return group;
}

export function createClinic(): THREE.Group {
  const kit = kitProp("clinic");
  if (kit) return kit;
  const group = new THREE.Group();
  const wall = mat(0xe4eeea);
  const glass = new THREE.MeshStandardMaterial({ color: 0x8fc4c3, transparent: true, opacity: 0.36, roughness: 0.2, metalness: 0.3 });
  const teal = glowMat(0x73b7a8, 0.9);
  box(group, 4.4, 3, 3.4, wall, 0, 1.5, 0);
  box(group, 2, 1.4, 0.08, glass, 0, 1.4, 1.73);
  const cross = new THREE.Group();
  box(cross, 0.8, 0.2, 0.06, teal, 0, 0, 0);
  box(cross, 0.2, 0.8, 0.06, teal, 0, 0, 0);
  cross.position.set(0, 2.42, 1.78);
  group.add(cross);
  return group;
}

export function createLabPavilion(): THREE.Group {
  const kit = kitProp("labPavilion");
  if (kit) return kit;
  const group = new THREE.Group();
  const frame = mat(0x6f7b73, 0.5, 0.3);
  const glass = new THREE.MeshStandardMaterial({
    color: 0x9edbd2,
    transparent: true,
    opacity: 0.22,
    roughness: 0.15,
    metalness: 0.45,
    side: THREE.DoubleSide
  });
  box(group, 8, 0.2, 6, mat(0x74867a), 0, 0.1, 0);
  for (const x of [-3.8, 3.8]) for (const z of [-2.8, 2.8]) box(group, 0.16, 3.6, 0.16, frame, x, 1.8, z);
  box(group, 8, 0.18, 6, frame, 0, 3.7, 0);
  box(group, 7.6, 0.08, 5.6, glass, 0, 3.58, 0);
  for (const x of [-2.5, 0, 2.5]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.025, 6, 24), glowMat(0x77d6c9, 1.5));
    ring.position.set(x, 2.2, 0);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
  }
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 0), glowMat(0xf2c15e, 2));
  core.position.set(0, 1.5, 0);
  group.add(core);
  return group;
}

export function createLoom(): THREE.Group {
  const kit = kitProp("loom", { accent: 0xb35a43 });
  if (kit) return kit;
  const group = new THREE.Group();
  const wood = mat(0x5a4030);
  box(group, 2.4, 0.12, 1.2, wood, 0, 0.9, 0);
  for (const x of [-1.05, 1.05]) for (const z of [-0.5, 0.5]) box(group, 0.12, 1.8, 0.12, wood, x, 0.9, z);
  box(group, 2.2, 0.05, 0.8, mat(0xd8c7a6), 0, 1.0, 0);
  const silk = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.6), new THREE.MeshStandardMaterial({ color: 0xf4e6c8, side: THREE.DoubleSide }));
  silk.rotation.x = -Math.PI / 2;
  silk.position.y = 1.03;
  group.add(silk);
  return group;
}

export function createDeliveryBike(): THREE.Group {
  const kit = kitProp("deliveryBike");
  if (kit) return kit;
  const group = new THREE.Group();
  const dark = mat(0x252b30);
  const yellow = mat(0xe3c04f);
  for (const x of [-0.55, 0.55]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 5, 12), dark);
    wheel.position.set(x, 0.24, 0);
    wheel.rotation.y = Math.PI / 2;
    group.add(wheel);
  }
  box(group, 1.15, 0.08, 0.06, yellow, 0, 0.52, 0);
  box(group, 0.55, 0.5, 0.45, yellow, 0.5, 0.75, 0);
  box(group, 0.3, 0.06, 0.3, dark, -0.45, 0.65, 0);
  return group;
}

/** Sampan che risale il canale, remo che voga, lanterna a prua. */
export class Sampan {
  readonly group = new THREE.Group();
  private readonly oar: THREE.Object3D;
  private readonly phase: number;
  private readonly speed: number;

  constructor() {
    this.phase = Math.random() * Math.PI * 2;
    this.speed = 0.6 + Math.random() * 0.2;
    const kit = kitProp("sampan");
    const hull = kit ?? this.procedural();
    this.group.add(hull);
    const oarPivot = new THREE.Group();
    oarPivot.position.set(1.2, 0.5, -0.3);
    const oar = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.05, 1.6),
      mat(0x4f3a2b, 0.9)
    );
    oar.position.set(0, 0, 0.7);
    oarPivot.add(oar);
    oarPivot.rotation.x = 0.5;
    this.group.add(oarPivot);
    this.oar = oarPivot;
    this.group.position.set(-18, 0.05, -9);
  }

  private procedural(): THREE.Group {
    const group = new THREE.Group();
    const wood = mat(0x5a4030);
    box(group, 3.4, 0.08, 0.9, wood, 0, 0.3, 0);
    for (const z of [-0.42, 0.42]) {
      box(group, 3.6, 0.16, 0.05, wood, 0, 0.36, z);
      box(group, 3.0, 0.12, 0.05, mat(0x3a2e24), 0, 0.26, z * 1.1);
    }
    box(group, 1.4, 0.4, 0.9, mat(0xf0dfb8, 0.9), -0.35, 0.6, 0);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.8, 0.35, 4), mat(0x3a3b35));
    roof.position.set(-0.35, 0.95, 0);
    roof.rotation.y = Math.PI / 4;
    group.add(roof);
    const lantern = createLantern(0xd97b4f, 0.4);
    lantern.position.set(1.35, 0.6, -0.28);
    group.add(lantern);
    return group;
  }

  update(time: number): void {
    const t = time * this.speed + this.phase;
    this.group.position.x = ((t * 1.2) % 40) - 20;
    this.group.position.y = 0.05 + Math.sin(time * 1.4 + this.phase) * 0.04;
    this.group.rotation.z = Math.sin(time * 1.1 + this.phase) * 0.02;
    this.group.rotation.y = Math.PI / 2 + Math.sin(time * 0.7 + this.phase) * 0.04;
    this.oar.rotation.x = 0.5 + Math.sin(time * 2.2 + this.phase) * 0.35;
  }
}

/** Stormo che gira in cerchio nel cielo del capitolo. */
export class BirdFlock {
  readonly group = new THREE.Group();
  private readonly birds: THREE.Group[] = [];
  private readonly phases: number[] = [];

  constructor(count = 5) {
    const body = mat(0x2b2f36, 0.9);
    const wing = mat(0x3c444c, 0.9);
    for (let index = 0; index < count; index += 1) {
      const bird = new THREE.Group();
      const torso = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 4), body);
      torso.rotation.x = Math.PI / 2;
      bird.add(torso);
      for (const side of [-1, 1]) {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.09), wing);
        w.position.set(side * 0.17, 0, 0);
        bird.add(w);
      }
      bird.scale.setScalar(0.8 + (index % 3) * 0.15);
      this.group.add(bird);
      this.birds.push(bird);
      this.phases.push(index * 0.55);
    }
  }

  update(time: number): void {
    this.birds.forEach((bird, index) => {
      const angle = time * 0.18 + this.phases[index];
      const radius = 9 + (index % 3) * 2.2;
      bird.position.set(Math.cos(angle) * radius, 7.5 + Math.sin(time * 0.5 + index) * 0.6, -4 + Math.sin(angle) * radius * 0.6);
      bird.rotation.y = -angle + Math.PI / 2;
      const flap = Math.sin(time * 7 + index * 1.3) * 0.5;
      bird.children.forEach((child, k) => {
        if (k > 0) child.rotation.z = flap * (k === 1 ? 1 : -1);
      });
    });
  }
}

/** Lucciole che vagano piano, visibili solo di notte. */
let glowTexture: THREE.Texture | null = null;

/** Punto di luce sfumato, condiviso da lucciole e chiazze a terra. */
function glowDot(): THREE.Texture {
  if (glowTexture) return glowTexture;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const d = Math.min(1, Math.hypot(x - 31.5, y - 31.5) / 31.5);
      const v = Math.round(255 * (1 - d) ** 2 * (1 + 2 * d));
      data.set([v, v, v, v], (y * size + x) * 4);
    }
  }
  glowTexture = new THREE.DataTexture(data, size, size);
  glowTexture.magFilter = THREE.LinearFilter;
  glowTexture.minFilter = THREE.LinearFilter;
  glowTexture.needsUpdate = true;
  return glowTexture;
}

export class Fireflies {
  readonly points: THREE.Points;
  private readonly positions: Float32Array;
  private readonly base: Float32Array;
  private readonly count: number;

  constructor(count = 42) {
    const geometry = new THREE.BufferGeometry();
    this.count = count;
    this.positions = new Float32Array(count * 3);
    this.base = new Float32Array(count * 3);
    for (let index = 0; index < count; index += 1) {
      const x = (Math.random() - 0.5) * 26;
      const y = 0.6 + Math.random() * 2.6;
      const z = -3 + Math.random() * 12;
      this.base.set([x, y, z], index * 3);
      this.positions.set([x, y, z], index * 3);
    }
    geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    const material = new THREE.PointsMaterial({
      color: 0xf2e08a,
      size: 0.17,
      map: glowDot(),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.points = new THREE.Points(geometry, material);
  }

  update(time: number): void {
    for (let index = 0; index < this.count; index += 1) {
      const k = index * 3;
      this.positions[k] = this.base[k] + Math.sin(time * 0.5 + index) * 0.5;
      this.positions[k + 1] = this.base[k + 1] + Math.sin(time * 0.8 + index * 1.7) * 0.25;
      this.positions[k + 2] = this.base[k + 2] + Math.cos(time * 0.4 + index * 0.9) * 0.5;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
}

/** Pozzanghere con anelli concentrici che si allargano sotto la pioggia. */
export class Puddles {
  readonly group = new THREE.Group();
  private readonly rings: Array<{ mesh: THREE.Mesh; phase: number; x: number; z: number }> = [];

  constructor(count = 10) {
    const water = new THREE.MeshStandardMaterial({
      color: 0x8fb4c4,
      roughness: 0.05,
      metalness: 0.4,
      transparent: true,
      opacity: 0.55
    });
    for (let index = 0; index < count; index += 1) {
      const x = (Math.random() - 0.5) * 20;
      const z = -2 + Math.random() * 10;
      const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.5 + Math.random() * 0.6, 14), water);
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set(x, 0.015, z);
      puddle.scale.y = 0.6;
      this.group.add(puddle);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.1, 0.14, 16),
        new THREE.MeshBasicMaterial({ color: 0xd8ecf2, transparent: true, opacity: 0.5, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.02, z);
      this.group.add(ring);
      this.rings.push({ mesh: ring, phase: Math.random(), x, z });
    }
  }

  update(time: number): void {
    this.rings.forEach(({ mesh, phase, x, z }) => {
      const t = (time * 0.6 + phase) % 1;
      mesh.scale.setScalar(0.6 + t * 2.4);
      (mesh.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - t);
      mesh.position.set(x + Math.sin(phase * 9) * 0.3, 0.02, z);
    });
  }
}

/** Sasso tondo di fiume: sfera deformata con dolcezza. */
function pebble(radius: number, seed: number): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(radius, 18, 12);
  const at = geometry.getAttribute("position");
  for (let i = 0; i < at.count; i += 1) {
    const [x, y, z] = [at.getX(i) / radius, at.getY(i) / radius, at.getZ(i) / radius];
    const k = 1 + 0.1 * Math.sin(x * 2.3 + seed) + 0.08 * Math.sin(z * 2.9 + seed * 1.7) + 0.05 * Math.sin(y * 3.7 + seed * 2.3);
    at.setXYZ(i, x * k * radius, y * k * radius, z * k * radius);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export class KoiPond {
  readonly group = new THREE.Group();
  private readonly koi: THREE.Mesh[] = [];
  private readonly radius = 2.6;

  constructor() {
    // fondo scuro al centro, chiaro verso la riva: il colore fa da profondità
    const bed = new THREE.CircleGeometry(this.radius + 0.1, 48, 0, Math.PI * 2);
    const water = new THREE.RingGeometry(0.01, this.radius + 0.1, 56, 8);
    const at = water.getAttribute("position");
    const colors = new Float32Array(at.count * 3);
    const deep = new THREE.Color(0x24504f);
    const shore = new THREE.Color(0x86b3a0);
    const c = new THREE.Color();
    for (let i = 0; i < at.count; i += 1) {
      const r = Math.hypot(at.getX(i), at.getY(i)) / this.radius;
      c.lerpColors(deep, shore, Math.max(0, r - 0.35) ** 1.6 * 1.6);
      colors.set([c.r, c.g, c.b], i * 3);
    }
    water.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    bed.dispose();
    const surface = new THREE.Mesh(water, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.1 }));
    surface.rotation.x = -Math.PI / 2;
    surface.position.y = 0.03;
    surface.receiveShadow = true;
    this.group.add(surface);
    const stones = [0x9a9686, 0x858172, 0xa8a290].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.92 }));
    for (let index = 0; index < 26; index += 1) {
      const angle = (index / 26) * Math.PI * 2 + (index % 2) * 0.06;
      const size = 0.24 + ((index * 7) % 5) * 0.035;
      const rock = new THREE.Mesh(pebble(size, index), stones[index % 3]);
      const r = this.radius + 0.12 + (index % 3) * 0.05;
      rock.position.set(Math.cos(angle) * r, 0.07, Math.sin(angle) * r);
      rock.scale.set(1.15, 0.62, 0.95);
      rock.rotation.y = -angle + (index % 4) * 0.3;
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.group.add(rock);
    }
    const pad = new THREE.CircleGeometry(0.2, 26, 0.25, Math.PI * 2 - 0.5);
    pad.rotateX(-Math.PI / 2);
    const green = new THREE.MeshStandardMaterial({ color: 0x5f8a5c, roughness: 0.8, side: THREE.DoubleSide });
    for (const [x, z, k] of [[-1.5, 1.2, 1.2], [-1.85, 0.75, 0.9], [-1.2, 1.7, 0.8], [1.6, -1.35, 1.25], [1.95, -0.85, 0.85], [0.4, -2.05, 1]] as const) {
      const leaf = new THREE.Mesh(pad, green);
      leaf.position.set(x, 0.05, z);
      leaf.scale.setScalar(k);
      leaf.rotation.y = x * 3 + z;
      leaf.receiveShadow = true;
      this.group.add(leaf);
    }
    // corpo affusolato e coda in una sola geometria
    const body = new THREE.SphereGeometry(0.1, 16, 10);
    const p = body.getAttribute("position");
    for (let i = 0; i < p.count; i += 1) {
      const x = p.getX(i) / 0.1;
      const taper = x < 0 ? 1 - 0.75 * x * x : 1 - 0.25 * x * x;
      const tail = x < -0.86 ? 2.6 : 1;
      p.setXYZ(i, x * 0.23, p.getY(i) * 0.45 * taper, p.getZ(i) * 0.72 * taper * tail);
    }
    body.computeVertexNormals();
    const skins = [0xe8743c, 0xf6efe2, 0xf0b04e].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.4 }));
    for (let index = 0; index < 7; index += 1) {
      const koi = new THREE.Mesh(body, skins[index % 3]);
      this.group.add(koi);
      this.koi.push(koi);
    }
  }

  update(time: number): void {
    this.koi.forEach((fish, index) => {
      const way = index % 2 ? -1 : 1;
      const angle = way * time * (0.16 + index * 0.025) + index * 1.7;
      const r = 0.7 + index * 0.22 + Math.sin(time * 0.3 + index) * 0.12;
      fish.position.set(Math.cos(angle) * r, 0.045, Math.sin(angle) * r);
      // muso nel verso del nuoto, con un colpo di coda
      fish.rotation.y = -angle - way * (Math.PI / 2) + Math.sin(time * 3 + index) * 0.14;
    });
  }
}

/** Pioggia a fili sottili, inclinati dal vento. */
export class Rain {
  readonly points: THREE.LineSegments;
  private readonly positions: Float32Array;
  private readonly length: number;

  constructor(count = 1200) {
    const geometry = new THREE.BufferGeometry();
    this.positions = new Float32Array(count * 6);
    for (let index = 0; index < count; index += 1) {
      this.drop(index, (Math.random() - 0.5) * 36, Math.random() * 13, (Math.random() - 0.5) * 36);
    }
    geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    this.points = new THREE.LineSegments(
      geometry,
      new THREE.LineBasicMaterial({ color: 0xcfe6ee, transparent: true, opacity: 0.34, depthWrite: false })
    );
    this.points.frustumCulled = false;
    this.length = count;
  }

  private drop(index: number, x: number, y: number, z: number): void {
    const size = 0.22 + (index % 5) * 0.05;
    this.positions.set([x, y, z, x + size * 0.09, y + size, z], index * 6);
  }

  update(dt: number): void {
    for (let index = 0; index < this.length; index += 1) {
      const k = index * 6;
      const fall = dt * (10 + (index % 4));
      this.positions[k + 1] -= fall;
      this.positions[k + 4] -= fall;
      if (this.positions[k + 1] < 0) this.drop(index, this.positions[k], 12 + Math.random() * 2, this.positions[k + 2]);
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }

  dispose(): void {
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}

export class LanternRiver {
  readonly group = new THREE.Group();
  private readonly lanterns: THREE.Group[] = [];

  constructor(count = 28) {
    // lanterne di carta a fior di loto: petali tondi attorno a una fiamma
    const petals = new THREE.LatheGeometry(
      [[0.02, -0.08], [0.12, -0.08], [0.19, -0.02], [0.2, 0.06], [0.17, 0.12]].map(([r, y]) => new THREE.Vector2(r, y)), 24
    );
    const at = petals.getAttribute("position");
    for (let i = 0; i < at.count; i += 1) {
      const k = 1 + 0.13 * Math.cos(Math.atan2(at.getZ(i), at.getX(i)) * 8) * Math.max(0, (at.getY(i) + 0.08) / 0.2);
      at.setX(i, at.getX(i) * k);
      at.setZ(i, at.getZ(i) * k);
    }
    petals.computeVertexNormals();
    const flame = new THREE.SphereGeometry(0.075, 14, 10);
    const papers = [0xf2a65e, 0xe07a5a, 0xf2c98a].map((color) => {
      const material = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.85, roughness: 0.7, side: THREE.DoubleSide });
      return material;
    });
    const fire = new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffd07a, emissiveIntensity: 2.4 });
    for (let index = 0; index < count; index += 1) {
      const lantern = new THREE.Group();
      lantern.add(new THREE.Mesh(petals, papers[index % 3]));
      const core = new THREE.Mesh(flame, fire);
      core.position.y = 0.05;
      core.scale.y = 1.4;
      lantern.add(core);
      lantern.position.set((Math.random() - 0.5) * 38, 0.2, -10 + (Math.random() - 0.5) * 4.2);
      lantern.userData.speed = 0.2 + Math.random() * 0.3;
      lantern.userData.phase = Math.random() * 6.28;
      this.group.add(lantern);
      this.lanterns.push(lantern);
    }
  }

  update(time: number): void {
    this.lanterns.forEach((lantern) => {
      lantern.position.x += 0.0025 * lantern.userData.speed;
      if (lantern.position.x > 20) lantern.position.x = -20;
      lantern.position.y = 0.18 + Math.sin(time * 0.8 + lantern.userData.phase) * 0.04;
      lantern.rotation.y = Math.sin(time * 0.2 + lantern.userData.phase) * 0.3;
    });
  }
}

export class Maglev {
  readonly group = new THREE.Group();
  private readonly train: THREE.Group;

  constructor() {
    const track = new THREE.Mesh(new THREE.BoxGeometry(70, 0.12, 0.4), mat(0x54606a, 0.4, 0.6));
    track.position.set(0, 7.4, -25);
    this.group.add(track);
    this.train = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(8, 0.5, 0.7), glowMat(0x9fd7df, 0.5));
    body.position.set(0, 7.72, -25);
    this.train.add(body);
    box(this.train, 7.4, 0.06, 0.12, glowMat(0x88e6df, 1.4), 0, 7.48, -25);
    this.group.add(this.train);
  }

  update(time: number): void {
    this.train.position.x = ((time * 5) % 70) - 35;
  }
}

export function createSkyline(): THREE.Group {
  const kit = kitProp("skyline");
  if (kit) return kit;
  const group = new THREE.Group();
  const colors = [0x2d3c49, 0x3a4a56, 0x26343f];
  for (let index = 0; index < 15; index += 1) {
    const x = -32 + index * 4.6;
    const height = 5 + ((index * 37) % 9);
    const building = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.8, height, 2.8), mat(colors[index % colors.length], 0.8));
    body.position.y = height / 2;
    building.add(body);
    const windowMat = glowMat(index % 2 ? 0x9fd7df : 0xf2c15e, 0.8);
    for (let row = 0; row < Math.floor(height / 1.4); row += 1) {
      for (let col = 0; col < 2; col += 1) {
        box(building, 0.34, 0.16, 0.04, windowMat, -0.55 + col * 1.1, 1 + row * 1.3, 1.43);
      }
    }
    building.position.set(x, 0, -27 - (index % 3) * 3);
    group.add(building);
  }
  return group;
}

export function createDistantLights(): THREE.Group {
  const group = new THREE.Group();
  for (let index = 0; index < 30; index += 1) {
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.05, 5, 4), glowMat(index % 2 ? 0xf2c15e : 0x9fd7df, 2));
    light.position.set((Math.random() - 0.5) * 60, 3 + Math.random() * 8, -32 + Math.random() * 8);
    group.add(light);
  }
  return group;
}

export function createRocks(count = 9): THREE.Group {
  void count; // il kit ne ha 9 deterministiche, come il default procedurale
  const kit = kitProp("rocks");
  if (kit) return kit;
  const group = new THREE.Group();
  for (let index = 0; index < count; index += 1) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3 + (index % 4) * 0.08, 0), mat(0x777466));
    rock.position.set((Math.random() - 0.5) * 16, 0.1, (Math.random() - 0.5) * 18);
    rock.rotation.set(Math.random(), Math.random(), Math.random());
    rock.scale.y = 0.7;
    group.add(rock);
  }
  return group;
}

export function createSkyDome(top: number, bottom: number): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(88, 24, 16);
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
  mesh.position.y = 6;
  mesh.renderOrder = -1;
  return mesh;
}

export function createLanternPost(color = 0xc65d3b): THREE.Group {
  const kit = kitProp("lanternPost", { accent: color });
  if (kit) return kit;
  const group = new THREE.Group();
  const wood = mat(0x4f3a2b);
  box(group, 0.12, 2.5, 0.12, wood, 0, 1.25, 0);
  const arm = box(group, 0.7, 0.08, 0.08, wood, 0.3, 2.38, 0);
  arm.rotation.z = 0.08;
  const lantern = createLantern(color, 0.7);
  lantern.position.set(0.62, 2.06, 0);
  group.add(lantern);
  return group;
}

export function createBush(accent = 0xb35a43): THREE.Group {
  const kit = kitProp("bush", { accent });
  if (kit) return kit;
  const group = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.34, 24), mat(0x6b4b36, 0.9));
  pot.position.y = 0.17;
  group.add(pot);
  const leafA = mat(0x4f6f4a, 0.95);
  const leafB = mat(0x6f8f62, 0.95);
  const a = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 12), leafA);
  a.position.set(-0.12, 0.58, 0);
  a.scale.y = 1.1;
  group.add(a);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 12), leafB);
  b.position.set(0.2, 0.52, 0.05);
  group.add(b);
  for (let index = 0; index < 4; index += 1) {
    const flower = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), glowMat(index % 2 ? accent : 0xf2c15e, 0.4));
    flower.position.set(-0.18 + index * 0.12, 0.72 + (index % 2) * 0.1, 0.18);
    group.add(flower);
  }
  return group;
}

export function createGrassTufts(): THREE.Group {
  const kit = kitProp("grassTufts");
  if (kit) return kit;
  const group = new THREE.Group();
  const geometry = new THREE.ConeGeometry(0.035, 0.24, 5);
  const material = mat(0x6f8f62, 0.95);
  const tufts = new THREE.InstancedMesh(geometry, material, 150);
  const dummy = new THREE.Object3D();
  let seed = 31;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  let placed = 0;
  let attempts = 0;
  while (placed < 150 && attempts < 3000) {
    attempts += 1;
    const x = -24 + rand() * 48;
    const z = -4.8 + rand() * 16.3;
    if (Math.abs(x) < 2.4 || Math.hypot(x, z - 1) < 1.8 || Math.hypot(x, z) < 3.4) continue;
    dummy.position.set(x, 0.12, z);
    dummy.rotation.set((rand() - 0.5) * 0.4, rand() * Math.PI, (rand() - 0.5) * 0.4);
    dummy.scale.setScalar(0.8 + rand() * 0.6);
    dummy.updateMatrix();
    tufts.setMatrixAt(placed, dummy.matrix);
    placed += 1;
  }
  tufts.count = placed;
  tufts.castShadow = true;
  group.add(tufts);
  return group;
}

export function createLilyPads(): THREE.Group {
  const kit = kitProp("lilyPads");
  if (kit) return kit;
  const group = new THREE.Group();
  const leaf = mat(0x6f8f62, 0.9);
  let seed = 41;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 14; i += 1) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.025, 9), leaf);
    pad.position.set(-19 + i * 2.9 + rand() * 1.6, 0.16, -9 + (rand() - 0.5) * 4);
    pad.rotation.y = rand() * Math.PI;
    pad.receiveShadow = true;
    group.add(pad);
    if (i % 5 === 2) {
      const flower = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 1), glowMat(0xb94b3f, 0.8));
      flower.position.copy(pad.position);
      flower.position.y += 0.07;
      group.add(flower);
    }
  }
  return group;
}

export function createStonePath(color = 0xb5a88a): THREE.Group {
  const kit = kitProp("stonePath", { stone: color });
  if (kit) return kit;
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true });
  const path = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 22), material);
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, 0.012, 2);
  path.receiveShadow = true;
  group.add(path);
  const edge = new THREE.MeshStandardMaterial({ color: 0x8e836d, roughness: 0.95, flatShading: true });
  for (let index = 0; index < 9; index += 1) {
    box(group, 3.6, 0.02, 0.06, edge, 0, 0.018, -7 + index * 2.4);
  }
  return group;
}

/* ---------------------------------------------------- prop di scena (kit v3) */

export function createStoneLantern(glow = 0xf2c15e): THREE.Group {
  const kit = kitProp("stoneLantern");
  if (kit) return kit;
  const group = new THREE.Group();
  const stone = mat(0x8f8a7b, 0.95);
  const dark = mat(0x55584f, 0.95);
  box(group, 0.5, 0.14, 0.5, stone, 0, 0.07, 0);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.7, 8), stone);
  shaft.position.y = 0.6;
  group.add(shaft);
  box(group, 0.32, 0.26, 0.32, stone, 0, 1.15, 0);
  const light = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.22), glowMat(glow, 1.1));
  light.position.y = 1.15;
  group.add(light);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.24, 4), dark);
  cap.position.y = 1.4;
  cap.rotation.y = Math.PI / 4;
  group.add(cap);
  return group;
}

export function createGardenWall(accent = 0xb35a43): THREE.Group {
  const kit = kitProp("gardenWall", { accent });
  if (kit) return kit;
  const group = new THREE.Group();
  const wall = mat(0xd9ceb5, 0.95);
  const roof = mat(0x3c4544, 0.85);
  box(group, 7.6, 0.22, 0.5, mat(0x8f8a7b), 0, 0.11, 0);
  box(group, 7.4, 2.2, 0.32, wall, 0, 1.32, 0);
  box(group, 7.8, 0.12, 0.55, roof, 0, 2.5, 0);
  box(group, 7.6, 0.1, 0.4, roof, 0, 2.62, 0);
  const gate = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.06, 20), mat(0x1e2a38));
  gate.rotation.x = Math.PI / 2;
  gate.position.set(2.1, 1.3, 0.12);
  group.add(gate);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.06, 6, 20), mat(0x55584f));
  frame.position.set(2.1, 1.3, 0.16);
  group.add(frame);
  box(group, 1.3, 0.9, 0.05, mat(0xf0dfb8, 0.9), -1.9, 1.5, 0.17);
  return group;
}

export function createBamboo(): THREE.Group {
  const kit = kitProp("bamboo");
  if (kit) return kit;
  const group = new THREE.Group();
  const cane = mat(0x6f8f62, 0.9);
  const leaf = mat(0x526e4a, 0.95);
  let seed = 13;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let index = 0; index < 6; index += 1) {
    const x = (rand() - 0.5) * 0.9;
    const z = (rand() - 0.5) * 0.9;
    const height = 3.4 + rand() * 1.8;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, height, 12), cane);
    stalk.position.set(x, height / 2, z);
    group.add(stalk);
    for (let k = 0; k < 4; k += 1) {
      const leaves = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 8), k % 2 ? leaf : cane);
      leaves.position.set(x + (rand() - 0.5) * 0.5, height * (0.55 + k * 0.12), z + (rand() - 0.5) * 0.5);
      leaves.scale.set(1.4, 0.35, 0.7);
      group.add(leaves);
    }
  }
  return group;
}

export function createLotus(): THREE.Group {
  const kit = kitProp("lotus");
  if (kit) return kit;
  const group = new THREE.Group();
  const pad = mat(0x6f8f62, 0.9);
  const padDark = mat(0x526e4a, 0.9);
  for (let index = 0; index < 7; index += 1) {
    const leaf = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.29, 0.02, 9), index % 2 ? pad : padDark);
    leaf.position.set((index % 3 - 1) * 0.7, 0.16, (Math.floor(index / 3) - 1) * 0.6);
    leaf.rotation.y = index;
    group.add(leaf);
  }
  for (let index = 0; index < 3; index += 1) {
    const flower = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 1), glowMat(0xb94b3f, 0.8));
    flower.position.set(Math.cos(index * 2.1) * 0.7, 0.6, Math.sin(index * 2.1) * 0.7);
    flower.scale.y = 1.4;
    group.add(flower);
  }
  return group;
}

export function createBanner(accent = 0xb35a43): THREE.Group {
  const kit = kitProp("banner", { accent });
  if (kit) return kit;
  const group = new THREE.Group();
  const wood = mat(0x3a2e24, 0.9);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 3.2, 6), wood);
  pole.position.y = 1.68;
  group.add(pole);
  box(group, 0.9, 0.06, 0.06, wood, 0.42, 3.2, 0);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.9), new THREE.MeshStandardMaterial({ color: accent, side: THREE.DoubleSide }));
  cloth.position.set(0.62, 2.2, 0);
  group.add(cloth);
  return group;
}

export function createPagoda(): THREE.Group {
  const kit = kitProp("pagoda");
  if (kit) return kit;
  const group = new THREE.Group();
  const wall = mat(0xd9ceb5, 0.95);
  const roof = mat(0x3c4544, 0.85);
  box(group, 2.6, 0.3, 2.6, mat(0x8f8a7b), 0, 0.15, 0);
  for (let tier = 0; tier < 5; tier += 1) {
    const y = 0.3 + tier * 1.5;
    const s = 1 - tier * 0.14;
    box(group, 1.6 * s, 1, 1.6 * s, wall, 0, y + 0.5, 0);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.5 * s, 0.5, 4), roof);
    cap.position.y = y + 1.25;
    cap.rotation.y = Math.PI / 4;
    group.add(cap);
  }
  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.06, 1.2, 6), mat(0xd9a441, 0.5, 0.25));
  finial.position.y = 8.0;
  group.add(finial);
  return group;
}

/* ------------------------------------------------- oggetti di scena (kit v4) */

/** Muro intonacato con coppi, lungo `length` metri sull'asse z o x. */
export function createCourtWall(kind: "wallSide" | "parapet", accent = 0xb35a43): THREE.Group {
  const kit = kitProp(kind, { accent });
  if (kit) return kit;
  const group = new THREE.Group();
  const wall = mat(0xe6dcc6, 0.95);
  const roof = mat(0x3e4440, 0.85);
  const plinth = mat(0x9a9384, 0.95);
  if (kind === "wallSide") {
    box(group, 0.36, 2.3, 13, wall, 0, 1.25, 0);
    box(group, 0.46, 0.34, 13.05, plinth, 0, 0.17, 0);
    box(group, 0.56, 0.12, 13.1, roof, 0, 2.46, 0);
    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 13.1, 16), roof);
    ridge.rotation.x = Math.PI / 2;
    ridge.position.y = 2.56;
    group.add(ridge);
  } else {
    box(group, 17, 0.6, 0.34, wall, 0, 0.32, 0);
    box(group, 17, 0.1, 0.46, plinth, 0, 0.68, 0);
  }
  return group;
}

/** Tavolino rotondo da tè con due sgabelli, teiera e tazze. */
export function createTeaTable(): THREE.Group {
  const kit = kitProp("teaTable");
  if (kit) return kit;
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x7a5238, roughness: 0.6 });
  const china = new THREE.MeshStandardMaterial({ color: 0xdfe9e2, roughness: 0.25 });
  const turned = (rows: Array<[number, number]>, material: THREE.Material, x = 0, z = 0): void => {
    const mesh = new THREE.Mesh(new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), 32), material);
    mesh.position.set(x, 0, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  turned([[0.001, 0.02], [0.3, 0.02], [0.3, 0.06], [0.1, 0.12], [0.07, 0.4], [0.12, 0.64], [0.56, 0.68], [0.58, 0.71], [0.56, 0.74], [0.001, 0.74]], wood);
  for (const [x, z] of [[-0.98, 0.1], [0.98, -0.1]] as const) {
    turned([[0.001, 0.01], [0.15, 0.01], [0.2, 0.14], [0.215, 0.24], [0.2, 0.36], [0.17, 0.43], [0.001, 0.44]], china, x, z);
  }
  turned([[0.001, 0.74], [0.06, 0.745], [0.1, 0.8], [0.095, 0.86], [0.04, 0.895], [0.012, 0.9], [0.014, 0.925], [0.001, 0.93]], china, 0.08, -0.05);
  for (const [x, z] of [[-0.24, 0.12], [0.3, 0.16]] as const) turned([[0.001, 0.745], [0.022, 0.745], [0.04, 0.79], [0.036, 0.79], [0.001, 0.76]], china, x, z);
  return group;
}

/** Palo da festa per i fili di lanterne. */
export function createLanternPole(accent = 0xb35a43): THREE.Group {
  const kit = kitProp("lanternPole", { accent });
  if (kit) return kit;
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x3a2e24, roughness: 0.8 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.05, 3.4, 14), wood);
  pole.position.y = 1.7;
  pole.castShadow = true;
  group.add(pole);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.14, 24), mat(0x8b8676));
  foot.position.y = 0.07;
  group.add(foot);
  return group;
}

/** Filo di lanterne fra due pali: pende al centro, sempre sopra le teste. */
export function createLanternString(from: THREE.Vector3, to: THREE.Vector3, colors: readonly number[]): THREE.Group {
  const group = new THREE.Group();
  const length = from.distanceTo(to);
  const at = (t: number): THREE.Vector3 => {
    const point = from.clone().lerp(to, t);
    point.y -= Math.sin(t * Math.PI) * length * 0.05;
    return point;
  };
  const curve = new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map(at));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.008, 5), new THREE.MeshStandardMaterial({ color: 0x2c2622, roughness: 0.9 })));
  const count = Math.max(2, Math.round(length / 1.15));
  const shape = new THREE.LatheGeometry(
    [[0.001, -0.15], [0.08, -0.145], [0.15, -0.1], [0.185, -0.02], [0.185, 0.03], [0.15, 0.1], [0.08, 0.145], [0.001, 0.15]].map(([r, y]) => new THREE.Vector2(r, y)), 22
  );
  const cap = new THREE.CylinderGeometry(0.075, 0.075, 0.03, 16);
  const gold = new THREE.MeshStandardMaterial({ color: 0xc79a4a, roughness: 0.5 });
  const papers = colors.map((color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.15, roughness: 0.6 }));
  papers.forEach((paper, index) => {
    const mine = Array.from({ length: count }, (_, i) => i).filter((i) => i % papers.length === index);
    const lamps = new THREE.InstancedMesh(shape, paper, mine.length);
    const caps = new THREE.InstancedMesh(cap, gold, mine.length * 2);
    const matrix = new THREE.Matrix4();
    mine.forEach((i, k) => {
      const point = at((i + 0.5) / count);
      const y = point.y - 0.2;
      lamps.setMatrixAt(k, matrix.makeTranslation(point.x, y, point.z));
      caps.setMatrixAt(k * 2, matrix.makeTranslation(point.x, y + 0.15, point.z));
      caps.setMatrixAt(k * 2 + 1, matrix.makeTranslation(point.x, y - 0.15, point.z));
    });
    group.add(lamps, caps);
  });
  return group;
}


/** Chiazza di luce calda sul selciato, sotto una lanterna accesa. */
export function createLightPool(color: number, radius: number, strength: number): THREE.Mesh {
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(strength), map: glowDot(), transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.065;
  pool.renderOrder = 1;
  return pool;
}

/** Fotografia di famiglia sul suo cavalletto. */
export function createPhotoStand(): THREE.Group {
  const kit = kitProp("photo");
  if (kit) return kit;
  const group = new THREE.Group();
  const wood = mat(0x5a4030, 0.7);
  for (const x of [-0.38, 0.38]) {
    const leg = box(group, 0.05, 1.8, 0.05, wood, x, 0.88, 0.02);
    leg.rotation.x = -0.08;
  }
  box(group, 0.05, 1.5, 0.05, wood, 0, 0.74, -0.12).rotation.x = 0.1;
  box(group, 1.14, 0.84, 0.06, wood, 0, 1.42, 0).rotation.x = -0.1;
  box(group, 0.96, 0.66, 0.02, mat(0xe2d3b2), 0, 1.42, 0.035).rotation.x = -0.1;
  box(group, 1.1, 0.04, 0.12, wood, 0, 0.99, 0.05);
  return group;
}

/** Leggio con l'anello di luce della registrazione. */
export function createTerminal(): THREE.Group {
  const kit = kitProp("terminal");
  if (kit) return kit;
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.LatheGeometry([[0.001, 0], [0.62, 0], [0.64, 0.08], [0.4, 0.2], [0.32, 0.6], [0.44, 0.9], [0.46, 0.96], [0.001, 1]].map(([r, y]) => new THREE.Vector2(r, y)), 32),
    new THREE.MeshStandardMaterial({ color: 0x47595a, roughness: 0.55, metalness: 0.25 })
  );
  body.castShadow = true;
  group.add(body);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.028, 12, 48), glowMat(0x77d6c9, 1.6));
  ring.position.y = 1.4;
  ring.rotation.x = Math.PI / 2;
  group.add(ring);
  return group;
}

/** Ombrello di carta oleata: aperto si porta o si appoggia, chiuso si tiene al petto. */
export function createUmbrella(color = 0xc65d3b, open = true): THREE.Group {
  const kit = kitProp(open ? "umbrella" : "umbrellaClosed", { accent: color });
  if (kit) return kit;
  const group = new THREE.Group();
  const paper = new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide });
  const bamboo = new THREE.MeshStandardMaterial({ color: 0xc9a56a, roughness: 0.6 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.86, 12), bamboo);
  pole.position.y = 0.34;
  group.add(pole);
  const canopy = new THREE.Mesh(
    new THREE.LatheGeometry((open
      ? [[0.001, 0.8], [0.03, 0.79], [0.26, 0.7], [0.5, 0.56]]
      : [[0.001, 0.8], [0.024, 0.78], [0.034, 0.5], [0.045, 0.2]]).map(([r, y]) => new THREE.Vector2(r, y)), 36),
    paper
  );
  canopy.castShadow = true;
  group.add(canopy);
  return group;
}
