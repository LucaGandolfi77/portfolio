import * as THREE from 'three';
import type { BlenderModelName } from '../scene/ModelLoader';
import { cloneBlenderModel, findNode } from '../scene/ModelLoader';

export interface StageLightsOptions {
  ambientColor?: number;
  ambientIntensity?: number;
  skyColor?: number;
  groundColor?: number;
  hemiIntensity?: number;
  keyColor?: number;
  keyIntensity?: number;
  keyPosition?: [number, number, number];
  shadowRadius?: number;
  fillColor?: number;
  fillIntensity?: number;
  fillPosition?: [number, number, number];
  rimColor?: number;
  rimIntensity?: number;
  rimPosition?: [number, number, number];
}

export interface StageLights {
  ambient: THREE.AmbientLight;
  hemi: THREE.HemisphereLight;
  key: THREE.DirectionalLight;
  fill: THREE.DirectionalLight;
  rim: THREE.DirectionalLight | null;
}

/** Share of the flat fill now carried by the image-based light (scene/ambience.ts). */
const FLAT_FILL = 0.55;

export function addStageLights(group: THREE.Group, options: StageLightsOptions = {}): StageLights {
  const ambient = new THREE.AmbientLight(
    options.ambientColor ?? 0x39456a,
    (options.ambientIntensity ?? 0.5) * FLAT_FILL,
  );
  group.add(ambient);

  const hemi = new THREE.HemisphereLight(
    options.skyColor ?? 0x7c8fd6,
    options.groundColor ?? 0x262a40,
    (options.hemiIntensity ?? 0.8) * FLAT_FILL,
  );
  group.add(hemi);

  const key = new THREE.DirectionalLight(options.keyColor ?? 0xd2dcff, options.keyIntensity ?? 1.7);
  const kp = options.keyPosition ?? [18, 26, 14];
  key.position.set(kp[0], kp[1], kp[2]);
  key.castShadow = true;
  const radius = options.shadowRadius ?? 24;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 110;
  key.shadow.camera.left = -radius;
  key.shadow.camera.right = radius;
  key.shadow.camera.top = radius;
  key.shadow.camera.bottom = -radius;
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.03;
  group.add(key);
  group.add(key.target);

  const fill = new THREE.DirectionalLight(
    options.fillColor ?? 0x7d9bff,
    options.fillIntensity ?? 0.45,
  );
  const fp = options.fillPosition ?? [-14, 10, 12];
  fill.position.set(fp[0], fp[1], fp[2]);
  group.add(fill);

  let rim: THREE.DirectionalLight | null = null;
  if (options.rimIntensity && options.rimIntensity > 0) {
    rim = new THREE.DirectionalLight(options.rimColor ?? 0xff9a5a, options.rimIntensity);
    const rp = options.rimPosition ?? [-8, 8, -16];
    rim.position.set(rp[0], rp[1], rp[2]);
    group.add(rim);
  }

  return { ambient, hemi, key, fill, rim };
}

export function addDiorama(
  group: THREE.Group,
  name: BlenderModelName,
  options: { castShadow?: boolean; receiveShadow?: boolean } = {},
): THREE.Group | null {
  const diorama = cloneBlenderModel(name, options);
  if (diorama) group.add(diorama);
  return diorama;
}

export function addModel(
  parent: THREE.Object3D,
  name: BlenderModelName,
  position: [number, number, number] = [0, 0, 0],
  rotationY = 0,
  scale = 1,
  options: { castShadow?: boolean; receiveShadow?: boolean } = {},
): THREE.Group | null {
  const model = cloneBlenderModel(name, options);
  if (!model) return null;
  model.position.set(position[0], position[1], position[2]);
  model.rotation.y = rotationY;
  model.scale.setScalar(scale);
  parent.add(model);
  return model;
}

export function createEarth(radius: number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'earth';
  const ocean = new THREE.MeshStandardMaterial({
    color: 0x2e6fd8,
    roughness: 0.72,
    metalness: 0.05,
    emissive: 0x163f8f,
    emissiveIntensity: 0.75,
    flatShading: true,
  });
  const landMat = new THREE.MeshStandardMaterial({
    color: 0x63b386,
    roughness: 0.85,
    emissive: 0x1f5a3f,
    emissiveIntensity: 0.5,
    flatShading: true,
  });
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5ff,
    roughness: 0.9,
    emissive: 0xcdd9ff,
    emissiveIntensity: 0.7,
    flatShading: true,
    transparent: true,
    opacity: 0.85,
  });
  const globe = new THREE.Mesh(new THREE.IcosahedronGeometry(radius, 3), ocean);
  group.add(globe);

  const landSpecs: [number, number, number, number, number][] = [
    [-0.35, 0.25, 0.82, 0.36, 0.3],
    [0.42, 0.12, 0.72, 0.3, 0.42],
    [0.1, 0.55, 0.55, 0.26, 0.22],
    [-0.62, -0.2, 0.5, 0.24, 0.32],
    [0.25, -0.45, 0.74, 0.3, 0.24],
    [-0.1, -0.2, -0.95, 0.42, 0.35],
    [0.55, 0.4, -0.45, 0.3, 0.26],
    [-0.45, 0.15, -0.75, 0.32, 0.3],
  ];
  for (const [lx, ly, lz, sx, sy] of landSpecs) {
    const land = new THREE.Mesh(new THREE.IcosahedronGeometry(radius * 0.5, 1), landMat);
    land.position.set(lx, ly, lz).normalize().multiplyScalar(radius * 0.83);
    land.scale.set(sx, sy, 0.3);
    land.lookAt(0, 0, 0);
    group.add(land);
  }
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    const cloud = new THREE.Mesh(new THREE.IcosahedronGeometry(radius * 0.42, 1), cloudMat);
    cloud.position.set(
      Math.cos(a) * radius * 0.62,
      (i % 2 === 0 ? 0.42 : -0.3) * radius,
      Math.sin(a) * radius * 0.62,
    );
    cloud.scale.set(1.2, 0.32, 0.9);
    group.add(cloud);
  }
  // faint atmosphere shell
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.06, 20, 14),
    new THREE.MeshBasicMaterial({
      color: 0x6fb6ff,
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.BackSide,
      fog: false,
    }),
  );
  group.add(halo);
  return group;
}

export function createMoonDisc(radius: number, color = '#e9e2c8'): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: 0.95,
    emissive: new THREE.Color(color),
    emissiveIntensity: 0.85,
    flatShading: true,
    fog: false,
  });
  const disc = new THREE.Mesh(new THREE.IcosahedronGeometry(radius, 2), mat);
  group.add(disc);
  const craterMat = new THREE.MeshStandardMaterial({
    color: 0xbfb69e,
    roughness: 0.95,
    flatShading: true,
    fog: false,
  });
  for (let i = 0; i < 4; i += 1) {
    const a = i * 1.7 + 0.3;
    const crater = new THREE.Mesh(new THREE.IcosahedronGeometry(radius * 0.2, 1), craterMat);
    crater.position.set(
      Math.cos(a) * radius * 0.5,
      Math.sin(a * 1.3) * radius * 0.5,
      radius * 0.82,
    );
    crater.scale.set(1, 1, 0.25);
    group.add(crater);
  }
  return group;
}

export function localToWorld(
  origin: THREE.Vector3,
  yaw: number,
  lx: number,
  ly: number,
  lz: number,
  out = new THREE.Vector3(),
): THREE.Vector3 {
  // Three.js rotation around Y by yaw: x' = x cos + z sin ; z' = -x sin + z cos
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return out.set(origin.x + lx * c + lz * s, origin.y + ly, origin.z - lx * s + lz * c);
}

export function pulse(time: number, speed: number, phase = 0): number {
  return 0.5 + 0.5 * Math.sin(time * speed + phase);
}

export { findNode };
