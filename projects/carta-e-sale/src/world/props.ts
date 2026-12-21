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

export interface WaterLike {
  mesh: THREE.Object3D;
  update(time: number): void;
  dispose(): void;
}

function waterNormalTexture(repeatX = 14, repeatY = 10): THREE.CanvasTexture {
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
        const hx = Math.cos(u * 4 + v) * 0.5 + Math.cos(u * 9 - v * 3) * 0.3;
        const hy = Math.cos(v * 5 + u) * 0.5 + Math.cos(v * 11 - u * 2) * 0.3;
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

/** Mare economico: normal map animata + ambiente (profilo Media/Bassa). */
export function createWater(color: number, width = 70, length = 96, z = -2): WaterLike {
  const geometry = new THREE.PlaneGeometry(length, width, 48, 36);
  const normalMap = waterNormalTexture();
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.14,
    metalness: 0.22,
    normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    envMapIntensity: 1.45,
    transparent: true,
    opacity: 0.95
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, -0.38, z);
  mesh.receiveShadow = true;
  const base = geometry.attributes.position.array.slice() as Float32Array;
  return {
    mesh,
    update(time) {
      const pos = geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 1) {
        const x = base[i * 3];
        const y = base[i * 3 + 1];
        pos.setZ(i, Math.sin(x * 0.3 + time * 0.9) * 0.08 + Math.cos(y * 0.46 + time * 0.7) * 0.055);
      }
      pos.needsUpdate = true;
      geometry.computeVertexNormals();
      normalMap.offset.set(time * 0.018, time * 0.011);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      normalMap.dispose();
    }
  };
}

/** Mare con riflessione planare reale (profilo Alta, desktop con GPU). */
export function createReflectiveWater(
  color: number,
  sunColor: number,
  fog: THREE.Fog | null,
  width = 70,
  length = 96,
  z = -2
): WaterLike | null {
  try {
    const geometry = new THREE.PlaneGeometry(length, width, 1, 1);
    const normals = waterNormalTexture(1, 1);
    const water = new Water(geometry, {
      textureWidth: 512,
      textureHeight: 512,
      waterNormals: normals,
      sunDirection: new THREE.Vector3(0.36, 0.72, 0.6).normalize(),
      sunColor,
      waterColor: color,
      distortionScale: 2.1,
      fog: Boolean(fog),
      alpha: 0.97
    });
    water.material.uniforms.size.value = 22;
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -0.38, z);
    water.receiveShadow = true;
    return {
      mesh: water,
      update(time) {
        water.material.uniforms.time.value = time * 0.5;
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

/* ------------------------------------------------------------ prop kit */

export function createLighthouse(accent = 0xc96f4a): THREE.Group {
  const kit = kitProp("lighthouse", { accent });
  if (kit) return kit;
  const group = new THREE.Group();
  const wall = mat(0xe8ddc8);
  const stone = mat(0x8f8a7b);
  const band = mat(accent, 0.75);
  const roof = mat(0x3c4544);
  cyl(group, 2.9, 3.1, 0.45, stone, 0, 0.22, 0);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 2.05, 7.7, 14), wall);
  tower.position.y = 4.4;
  tower.castShadow = true;
  group.add(tower);
  for (const y of [2.25, 4.75, 7.0]) cyl(group, 1.56, 1.6, 0.6, band, 0, y, 0, 14);
  cyl(group, 2.2, 2.0, 0.26, stone, 0, 8.27, 0, 14);
  cyl(group, 1.2, 1.2, 1.55, mat(0x8fc4c3, 0.2, 0.1), 0, 9.45, 0, 12);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8), glowMat(0xffd27a, 2));
  lens.position.y = 9.45;
  group.add(lens);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.1, 14), roof);
  cap.position.y = 10.78;
  cap.castShadow = true;
  group.add(cap);
  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 1.1, 5), mat(0x252b30, 0.6, 0.3));
  finial.position.y = 12.4;
  group.add(finial);
  return group;
}

export function createKeeperHouse(): THREE.Group {
  const kit = kitProp("keeperHouse");
  if (kit) return kit;
  const group = new THREE.Group();
  box(group, 5.1, 0.3, 4.1, mat(0x8f8a7b), 0, 0.15, 0);
  box(group, 4.8, 2.55, 3.8, mat(0xe8ddc8), 0, 1.75, 0);
  box(group, 5.7, 0.2, 4.6, mat(0x3c4544), 0, 3.05, 0);
  box(group, 0.9, 2.0, 0.12, mat(0x4a382b), -1.05, 1.6, 1.95);
  box(group, 1.2, 0.92, 0.08, glowMat(0xf2c15e, 0.9), 1.15, 2.02, 1.95);
  box(group, 0.62, 1.7, 0.62, mat(0x8f8a7b), 1.55, 3.85, -0.75);
  return group;
}

export function createLensWorkshop(): THREE.Group {
  const kit = kitProp("lensWorkshop");
  if (kit) return kit;
  const group = new THREE.Group();
  box(group, 3.9, 0.16, 3.1, mat(0x5a4433), 0, 0.08, 0);
  for (const sx of [-1.65, 1.65]) for (const sz of [-1.25, 1.1]) box(group, 0.14, 2.5, 0.14, mat(0x5a4433), sx, 1.45, sz);
  box(group, 3.5, 0.12, 3.25, mat(0x3c4544), 0, 2.9, -0.05);
  box(group, 3.1, 0.12, 0.85, mat(0x8b5b3d), 0, 1.02, 0.72);
  box(group, 1.0, 0.16, 0.62, mat(0x252b30), 0.75, 1.16, 0.74);
  const panel = box(group, 0.82, 0.46, 0.05, glowMat(0xffd27a, 0.9), 0.75, 1.42, 0.62);
  panel.rotation.x = -0.5;
  return group;
}

export function createShop(accent = 0x7a8a4f): THREE.Group {
  const kit = kitProp("shop", { accent });
  if (kit) return kit;
  const group = new THREE.Group();
  box(group, 4.0, 0.22, 3.2, mat(0x8f8a7b), 0, 0.11, 0);
  box(group, 3.6, 2.45, 2.8, mat(0xe8ddc8), 0, 1.45, 0);
  box(group, 3.9, 0.16, 3.1, mat(0x3c4544), 0, 2.78, 0);
  box(group, 2.0, 0.95, 0.06, glowMat(0xf2c15e, 0.9), -0.3, 1.55, 1.45);
  box(group, 2.3, 0.13, 0.5, mat(0x5a4433), -0.3, 0.94, 1.68);
  for (let k = 0; k < 6; k += 1) box(group, 0.5, 0.055, 1.15, mat(k % 2 ? accent : 0xf0dfb8), -1.65 + k * 0.5, 2.6, 1.95);
  return group;
}

export function createPier(): THREE.Group {
  const kit = kitProp("pier");
  if (kit) return kit;
  const group = new THREE.Group();
  for (let i = 0; i < 13; i += 1) box(group, 2.5, 0.09, 0.42, mat(i % 3 ? 0x5a4433 : 0x8b5b3d), 0, 0.42, i * 0.5);
  for (const sx of [-1.15, 1.15]) for (let i = 0; i < 5; i += 1) cyl(group, 0.11, 0.14, 2.6, mat(0x3a2e24), sx, -0.65, 0.4 + i * 1.45, 8);
  cyl(group, 0.07, 0.085, 2.4, mat(0x3a2e24), -1.15, 1.62, 3.1, 8);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), glowMat(0xffd27a, 2));
  lamp.position.set(-0.45, 2.28, 3.1);
  group.add(lamp);
  return group;
}

export function createGozzo(): THREE.Group {
  const kit = kitProp("gozzo");
  if (kit) return kit;
  const group = new THREE.Group();
  box(group, 3.6, 0.5, 1.4, mat(0x8b5b3d), 0, 0.38, 0);
  box(group, 0.9, 0.46, 1.3, mat(0x5a4433), 1.6, 0.55, 0);
  box(group, 1.15, 0.86, 0.98, mat(0xe8ddc8), -1.25, 0.9, 0);
  box(group, 1.3, 0.09, 1.12, mat(0x3c4544), -1.25, 1.37, 0);
  cyl(group, 0.055, 0.07, 2.1, mat(0x3a2e24), 0.65, 1.55, 0, 7);
  return group;
}

export function createFortune(): THREE.Group {
  const kit = kitProp("fortune");
  if (kit) return kit;
  const group = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.9, 3.6, 8, 1, false, 0, Math.PI), mat(0x5a4433));
  hull.rotation.z = Math.PI / 2;
  hull.position.y = 0.55;
  hull.castShadow = true;
  group.add(hull);
  box(group, 0.9, 0.16, 1.8, mat(0x3a2e24), -1.1, 0.05, 0);
  box(group, 0.9, 0.16, 1.8, mat(0x3a2e24), 1.1, 0.05, 0);
  box(group, 0.66, 0.24, 0.05, mat(0xe8ddc8), -0.5, 0.62, 0.86);
  return group;
}

export function createSaltPan(): THREE.Group {
  const kit = kitProp("saltPan");
  if (kit) return kit;
  const group = new THREE.Group();
  for (const [cx, cz, w, d] of [[-1.05, 0, 1.5, 1.25], [0.65, -0.25, 1.3, 1.1], [0.1, 0.95, 1.25, 1]] as const) {
    box(group, w, 0.24, d, mat(0x55584f), cx, 0.12, cz);
    box(group, w - 0.24, 0.08, d - 0.24, mat(0xede4d2, 0.85), cx, 0.26, cz);
  }
  return group;
}

export function createBench(): THREE.Group {
  const kit = kitProp("bench");
  if (kit) return kit;
  const group = new THREE.Group();
  const wood = mat(0x8b5b3d);
  box(group, 1.8, 0.08, 0.52, wood, 0, 0.5, 0);
  box(group, 1.8, 0.34, 0.07, wood, 0, 0.78, -0.26);
  for (const sx of [-0.72, 0.72]) box(group, 0.12, 0.56, 0.5, mat(0x3a2e24), sx, 0.28, 0);
  return group;
}

export function createNetRack(): THREE.Group {
  const kit = kitProp("netRack");
  if (kit) return kit;
  const group = new THREE.Group();
  const wood = mat(0x5a4433);
  for (const z of [-0.8, 0.8]) {
    const a = box(group, 0.08, 2.1, 0.08, wood, -0.45, 1.05, z);
    a.rotation.z = 0.25;
    const b = box(group, 0.08, 2.1, 0.08, wood, 0.45, 1.05, z);
    b.rotation.z = -0.25;
  }
  box(group, 2.3, 0.1, 0.1, wood, 0, 1.86, 0);
  box(group, 1.9, 0.7, 0.05, mat(0x9a7a50, 0.95), 0, 1.4, 0);
  return group;
}

export function createCrates(): THREE.Group {
  const kit = kitProp("crates");
  if (kit) return kit;
  const group = new THREE.Group();
  const wood = mat(0x8b5b3d);
  const dark = mat(0x5a4433);
  box(group, 0.68, 0.44, 0.52, wood, -0.4, 0.22, 0, );
  box(group, 0.68, 0.44, 0.52, dark, 0.32, 0.22, 0.02);
  box(group, 0.68, 0.44, 0.52, wood, -0.04, 0.68, 0);
  cyl(group, 0.26, 0.3, 0.68, wood, 0.95, 0.34, 0.15);
  return group;
}

export function createJarShelf(): THREE.Group {
  const kit = kitProp("jarShelf");
  if (kit) return kit;
  const group = new THREE.Group();
  box(group, 1.4, 0.07, 0.42, mat(0x8b5b3d), 0, 0.36, 0);
  box(group, 1.4, 0.07, 0.42, mat(0x8b5b3d), 0, 0.86, 0);
  box(group, 1.4, 0.07, 0.42, mat(0x8b5b3d), 0, 1.36, 0);
  box(group, 1.5, 0.1, 0.46, mat(0x5a4433), 0, 1.98, 0);
  for (const sx of [-0.62, 0.62]) for (const z of [-0.14, 0.18]) box(group, 0.1, 1.95, 0.12, mat(0x5a4433), sx, 0.98, z);
  const salt = mat(0xede4d2, 0.85);
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      cyl(group, 0.075, 0.085, 0.28, salt, -0.42 + col * 0.42, 0.55 + row * 0.5, 0.06, 8);
      box(group, 0.08, 0.06, 0.01, mat(0xf4e6c8), -0.42 + col * 0.42, 0.55 + row * 0.5, 0.15);
    }
  }
  return group;
}

export function createLantern(color = 0xf2c15e): THREE.Group {
  const kit = kitProp("lantern");
  if (kit) return kit;
  const group = new THREE.Group();
  cyl(group, 0.2, 0.26, 0.14, mat(0x55584f), 0, 0.07, 0, 10);
  cyl(group, 0.035, 0.05, 0.72, mat(0x252b30, 0.6, 0.3), 0, 0.46, 0, 8);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), glowMat(color, 1.8));
  glow.position.y = 1.02;
  group.add(glow);
  return group;
}

export function createLampPost(color = 0xf2c15e): THREE.Group {
  const kit = kitProp("lampPost");
  if (kit) return kit;
  const group = new THREE.Group();
  box(group, 0.44, 0.18, 0.44, mat(0x8f8a7b), 0, 0.09, 0);
  cyl(group, 0.075, 0.1, 2.55, mat(0x3a2e24), 0, 1.55, 0, 8);
  box(group, 0.85, 0.09, 0.09, mat(0x3a2e24), 0.35, 2.72, 0);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), glowMat(color, 1.9));
  glow.position.set(0.68, 2.26, 0);
  group.add(glow);
  return group;
}

export function createRocks(): THREE.Group {
  const kit = kitProp("rocks");
  if (kit) return kit;
  const group = new THREE.Group();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28 + (i % 3) * 0.08, 0), mat(0x777466));
    rock.position.set(Math.cos(a) * 0.65, 0.12, Math.sin(a) * 0.65);
    rock.scale.y = 0.6;
    rock.rotation.set(i, i * 1.7, i * 0.6);
    rock.castShadow = true;
    group.add(rock);
  }
  return group;
}

export function createSeaGrass(): THREE.Group {
  const kit = kitProp("seaGrass");
  if (kit) return kit;
  const group = new THREE.Group();
  const leaf = mat(0x6f8f62, 0.92);
  for (let i = 0; i < 70; i += 1) {
    const x = (Math.sin(i * 12.9898) * 43758.5453 % 1) * 18 - 9;
    const z = (Math.sin(i * 78.233) * 12543.123 % 1) * 11 - 2;
    if (Math.abs(x) < 2) continue;
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.34 + (i % 3) * 0.08, 4), leaf);
    blade.position.set(x, 0.2, z);
    blade.rotation.z = Math.cos(i) * 0.2;
    group.add(blade);
  }
  return group;
}

export function createGulls(): THREE.Group {
  const kit = kitProp("gulls");
  if (kit) return kit;
  const group = new THREE.Group();
  const white = mat(0xf0ead8, 0.85);
  for (const [x, z, r] of [[-0.5, 0, 0.4], [0.45, 0.35, -0.7], [0.15, -0.35, 1.9]] as const) {
    const gull = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), white);
    body.scale.set(1.4, 0.8, 0.8);
    gull.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.08, 7, 5), white);
    head.position.set(0.2, 0.14, 0);
    gull.add(head);
    gull.position.set(x, 0.26, z);
    gull.rotation.y = r;
    group.add(gull);
  }
  return group;
}

export function createDriftwood(): THREE.Group {
  const kit = kitProp("driftwood");
  if (kit) return kit;
  const group = new THREE.Group();
  const wood = mat(0x8b5b3d, 0.95);
  for (let i = 0; i < 3; i += 1) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 1.2, 6), wood);
    log.rotation.z = Math.PI / 2;
    log.rotation.y = i * 0.7;
    log.position.set((i - 1) * 0.4, 0.08, (i % 2) * 0.4);
    log.castShadow = true;
    group.add(log);
  }
  return group;
}

export function createClothesline(): THREE.Group {
  const kit = kitProp("clothesline");
  if (kit) return kit;
  const group = new THREE.Group();
  const wood = mat(0x5a4433);
  for (const sx of [-1.8, 1.8]) cyl(group, 0.07, 0.09, 2.25, wood, sx, 1.12, 0, 7);
  box(group, 3.6, 0.03, 0.03, mat(0x9a7a50, 0.95), 0, 2.08, 0);
  for (const [x, c, h] of [[-1.05, 0xf0ead8, 1], [-0.35, 0xc96f4a, 0.8], [0.35, 0x4d7f86, 1.05], [1.05, 0xf0ead8, 0.8]] as const) {
    box(group, 0.5, h, 0.03, mat(c, 0.9), x, 1.9 - h / 2, 0);
  }
  return group;
}

export function createBuoys(): THREE.Group {
  const kit = kitProp("buoys");
  if (kit) return kit;
  const group = new THREE.Group();
  const cols = [0xc96f4a, 0xf0ead8, 0xe0a14a, 0x9a4b32];
  for (let k = 0; k < 4; k += 1) {
    const buoy = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), mat(cols[k], 0.7));
    buoy.position.set(-0.45 + k * 0.3, 0.2, (k % 2) * 0.35);
    buoy.castShadow = true;
    group.add(buoy);
  }
  box(group, 0.62, 0.42, 0.5, mat(0x3a2e24), 0.95, 0.22, 0.2);
  return group;
}

export function createSignpost(): THREE.Group {
  const kit = kitProp("signpost");
  if (kit) return kit;
  const group = new THREE.Group();
  cyl(group, 0.07, 0.1, 2.2, mat(0x3a2e24), 0, 1.1, 0, 8);
  box(group, 1.3, 0.3, 0.08, mat(0x8b5b3d), 0.35, 1.85, 0.08);
  box(group, 1.1, 0.26, 0.08, mat(0x8b5b3d), -0.3, 1.43, 0.08);
  box(group, 0.8, 0.05, 0.02, mat(0x1e2a38), 0.35, 1.86, 0.13);
  return group;
}

export function createTidePools(): THREE.Group {
  const kit = kitProp("tidePools");
  if (kit) return kit;
  const group = new THREE.Group();
  for (const [cx, cz, r] of [[-0.85, 0.15, 0.62], [0.55, -0.35, 0.48], [0.2, 0.75, 0.42]] as const) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.14, 6, 16), mat(0x55584f));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(cx, 0.08, cz);
    group.add(ring);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.04, r - 0.04, 0.05, 14), mat(0x5a93a0, 0.15, 0.2));
    water.position.set(cx, 0.1, cz);
    group.add(water);
  }
  return group;
}

export function createDistantLights(): THREE.Group {
  const group = new THREE.Group();
  for (let index = 0; index < 26; index += 1) {
    const light = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 5, 4),
      glowMat(index % 2 ? 0xffd27a : 0x9fd7df, 1.8)
    );
    const a = (index / 26) * Math.PI * 2 + 0.4;
    light.position.set(Math.cos(a) * 32, 1.1 + Math.sin(index * 2.1) * 0.9, Math.sin(a) * 24 - 2);
    group.add(light);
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

/* ------------------------------------------------------------ animazioni procedurali */

/** Stormo di gabbiani che gira intorno al faro. */
export class GullFlock {
  readonly group = new THREE.Group();
  private readonly birds: THREE.Group[] = [];
  private readonly phases: number[] = [];

  constructor(count = 5) {
    const body = mat(0xf0ead8, 0.85);
    const wing = mat(0xd8d4c4, 0.9);
    const tip = mat(0x3c444c, 0.9);
    for (let index = 0; index < count; index += 1) {
      const bird = new THREE.Group();
      const torso = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.34, 5), body);
      torso.rotation.x = Math.PI / 2;
      bird.add(torso);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.05, 7, 5), body);
      head.position.set(0, 0.02, 0.2);
      bird.add(head);
      for (const side of [-1, 1]) {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.14), wing);
        w.position.set(side * 0.22, 0, 0.02);
        bird.add(w);
        const t = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.1), tip);
        t.position.set(side * 0.48, 0, 0.02);
        bird.add(t);
      }
      bird.scale.setScalar(0.8 + (index % 3) * 0.16);
      this.group.add(bird);
      this.birds.push(bird);
      this.phases.push(index * 0.55);
    }
  }

  update(time: number): void {
    this.birds.forEach((bird, index) => {
      const angle = time * 0.17 + this.phases[index];
      const radius = 8.5 + (index % 3) * 2.2;
      bird.position.set(Math.cos(angle) * radius, 8.4 + Math.sin(time * 0.5 + index) * 0.8, -3.5 + Math.sin(angle) * radius * 0.6);
      bird.rotation.y = -angle + Math.PI / 2;
      const flap = Math.sin(time * 6.5 + index * 1.3) * 0.5;
      bird.children.forEach((child, k) => {
        if (k > 1) child.rotation.z = flap * (k < 3 ? 1 : -1);
      });
    });
  }
}

/** Ferro-barca lontano che attraversa l'orizzonte con le luci accese. */
export class Ferry {
  readonly group = new THREE.Group();
  private readonly boat = new THREE.Group();

  constructor() {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.6, 1.8), mat(0x2f3a44, 0.7));
    hull.position.y = 0.25;
    this.boat.add(hull);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.1, 1.5), mat(0xe6ece7, 0.7));
    cabin.position.y = 1.05;
    this.boat.add(cabin);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.26, 0.06), glowMat(0xf2c15e, 1.6));
    strip.position.set(0, 1.2, 0.78);
    this.boat.add(strip);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 2.2, 5), mat(0x252b30));
    mast.position.y = 2.4;
    this.boat.add(mast);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 7, 5), glowMat(0xffd27a, 2));
    lamp.position.y = 3.55;
    this.boat.add(lamp);
    this.boat.position.set(-2, -0.32, -12.5);
    this.group.add(this.boat);
  }

  update(time: number): void {
    this.boat.position.x = ((time * 1.6) % 60) - 30;
    this.boat.position.y = -0.32 + Math.sin(time * 1.2) * 0.08;
    this.boat.rotation.z = Math.sin(time * 0.9) * 0.025;
  }
}

/** Lucciole / lanterne di carta che galleggiano davanti al molo. */
export class SeaLanterns {
  readonly group = new THREE.Group();
  private readonly lanterns: Array<{ mesh: THREE.Group; phase: number; kind: number }> = [];

  constructor(count = 18) {
    for (let index = 0; index < count; index += 1) {
      const lantern = new THREE.Group();
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.3), glowMat(index % 3 === 0 ? 0xffd27a : 0xf2b45e, 1.8));
      lantern.add(glow);
      const paper = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.22, 4), mat(0xf0dfb8, 0.9));
      paper.position.y = 0.17;
      paper.rotation.y = Math.PI / 4;
      lantern.add(paper);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.38), mat(0x6b4a32));
      base.position.y = -0.1;
      lantern.add(base);
      const a = (index / count) * Math.PI * 2;
      const r = 2.6 + (index % 4) * 1.1;
      lantern.position.set(4.6 + Math.cos(a) * r, -0.28, 10.8 + Math.sin(a) * r * 0.7);
      lantern.userData.baseX = lantern.position.x;
      lantern.userData.baseZ = lantern.position.z;
      this.group.add(lantern);
      this.lanterns.push({ mesh: lantern, phase: index * 1.7, kind: index });
    }
  }

  update(time: number): void {
    this.lanterns.forEach(({ mesh, phase }) => {
      mesh.position.y = -0.28 + Math.sin(time * 0.9 + phase) * 0.035;
      mesh.position.x = mesh.userData.baseX + Math.sin(time * 0.22 + phase) * 0.35;
      mesh.position.z = mesh.userData.baseZ + Math.cos(time * 0.18 + phase) * 0.25;
      mesh.rotation.y = time * 0.1 + phase;
    });
  }
}

/** Pozzanghere con anelli concentrici sotto la pioggia. */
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
      const x = (Math.sin(index * 13.7) * 0.5) * 13;
      const z = 0.5 + Math.abs(Math.sin(index * 7.3)) * 7.2;
      const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.5 + (index % 3) * 0.25, 14), water);
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set(x, 0.04, z);
      puddle.scale.y = 0.6;
      this.group.add(puddle);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.1, 0.14, 16),
        new THREE.MeshBasicMaterial({ color: 0xd8ecf2, transparent: true, opacity: 0.5, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.05, z);
      this.group.add(ring);
      this.rings.push({ mesh: ring, phase: index * 0.37, x, z });
    }
  }

  update(time: number): void {
    this.rings.forEach(({ mesh, phase, x, z }) => {
      const t = (time * 0.6 + phase) % 1;
      mesh.scale.setScalar(0.6 + t * 2.4);
      (mesh.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - t);
      mesh.position.set(x + Math.sin(phase * 9) * 0.3, 0.05, z);
    });
  }
}

export class Rain {
  readonly points: THREE.Points;
  private readonly positions: Float32Array;
  private readonly length: number;

  constructor(count = 1200) {
    const geometry = new THREE.BufferGeometry();
    this.positions = new Float32Array(count * 3);
    for (let index = 0; index < count; index += 1) {
      this.positions[index * 3] = (Math.sin(index * 12.9898) * 0.5) * 38;
      this.positions[index * 3 + 1] = Math.abs(Math.sin(index * 4.1414)) * 14;
      this.positions[index * 3 + 2] = (Math.sin(index * 78.233) * 0.5) * 38;
    }
    geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    const material = new THREE.PointsMaterial({
      color: 0xbfe6ef,
      size: 0.035,
      transparent: true,
      opacity: 0.58,
      depthWrite: false
    });
    this.points = new THREE.Points(geometry, material);
    this.length = count;
  }

  update(dt: number): void {
    for (let index = 0; index < this.length; index += 1) {
      this.positions[index * 3 + 1] -= dt * 9;
      if (this.positions[index * 3 + 1] < 0) this.positions[index * 3 + 1] = 12 + (index % 7) * 0.3;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }

  dispose(): void {
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}
