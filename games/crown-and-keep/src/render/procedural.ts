import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUILDING_DEFS, TILE_SIZE } from '../core/config';
import type { BuildingKind, ResourceNodeKind, UnitKind } from '../core/types';

export type AssetKey =
  | UnitKind
  | ResourceNodeKind
  | `${BuildingKind}_foundation`
  | `${BuildingKind}_scaffold`
  | `${BuildingKind}_complete`
  | `${BuildingKind}_rubble`
  | 'agebanner';

const C = {
  wood: 0x7a4b2a,
  woodLight: 0xb07a45,
  woodDark: 0x4b2f1c,
  timber: 0x5f4026,
  stone: 0x94958b,
  stoneLight: 0xb8b9ad,
  stoneDark: 0x65675f,
  plaster: 0xe3d4b1,
  plasterDark: 0xc8b995,
  thatch: 0xcaa15c,
  thatchDark: 0x9c743d,
  metal: 0xb6bec2,
  metalDark: 0x7d878d,
  skin: 0xd9a77c,
  skinDark: 0xb98459,
  hair: 0x4a3120,
  leather: 0x6b472d,
  leatherDark: 0x4b3120,
  green: 0x557d45,
  greenLight: 0x74975a,
  greenDark: 0x355233,
  crop: 0xd7b45c,
  gold: 0xecc552,
  goldDark: 0xb88e2d,
  red: 0x9d3d30,
  white: 0xf1e9d8,
  team: 0xe9eef2,
  teamDark: 0xb9c4cc,
  dirt: 0x7b6444,
  dirtDark: 0x594a34,
  rook: 0x5d5148,
  charcoal: 0x322c28,
} as const;

const linear = (hex: number) => new THREE.Color(hex).convertSRGBToLinear();
const COLOR_CACHE = new Map<number, THREE.Color>();
function color(hex: number): THREE.Color {
  let cached = COLOR_CACHE.get(hex);
  if (!cached) {
    cached = linear(hex);
    COLOR_CACHE.set(hex, cached);
  }
  return cached;
}

interface Part {
  geometry: THREE.BufferGeometry;
  color: THREE.Color;
  team: boolean;
}

class MeshBuilder {
  private parts: Part[] = [];
  private triangles = 0;

  private push(
    geometry: THREE.BufferGeometry,
    hex: number,
    team: boolean,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    shade = 1,
  ): void {
    const transform = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(1, 1, 1),
    );
    geometry.applyMatrix4(transform);
    const indexed = geometry.index ? geometry.toNonIndexed() : geometry;
    if (indexed !== geometry) geometry.dispose();
    this.triangles += indexed.getAttribute('position').count / 3;
    const tint = team ? color(C.team).clone().multiplyScalar(shade) : color(hex).clone().multiplyScalar(shade);
    this.parts.push({ geometry: indexed, color: tint, team });
  }

  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    hex: number,
    team = false,
    options: { rx?: number; ry?: number; rz?: number; shade?: number } = {},
  ): this {
    const geometry = new THREE.BoxGeometry(w, h, d);
    this.push(geometry, hex, team, x, y, z, options.rx ?? 0, options.ry ?? 0, options.rz ?? 0, options.shade ?? 1);
    return this;
  }

  cylinder(
    x: number,
    y: number,
    z: number,
    radiusTop: number,
    radiusBottom: number,
    height: number,
    segments: number,
    hex: number,
    team = false,
    options: { rx?: number; ry?: number; rz?: number; shade?: number; open?: boolean } = {},
  ): this {
    const geometry = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments, 1, options.open ?? false);
    this.push(geometry, hex, team, x, y, z, options.rx ?? 0, options.ry ?? 0, options.rz ?? 0, options.shade ?? 1);
    return this;
  }

  cone(
    x: number,
    y: number,
    z: number,
    radius: number,
    height: number,
    segments: number,
    hex: number,
    team = false,
    options: { ry?: number; rx?: number; rz?: number; shade?: number } = {},
  ): this {
    const geometry = new THREE.ConeGeometry(radius, height, segments);
    this.push(geometry, hex, team, x, y, z, options.rx ?? 0, options.ry ?? 0, options.rz ?? 0, options.shade ?? 1);
    return this;
  }

  blob(
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    hex: number,
    team = false,
    detail = 0,
    shade = 1,
  ): this {
    const geometry = new THREE.IcosahedronGeometry(1, detail);
    geometry.scale(sx, sy, sz);
    const indexed = geometry.index ? geometry.toNonIndexed() : geometry;
    if (indexed !== geometry) geometry.dispose();
    this.triangles += indexed.getAttribute('position').count / 3;
    const tint = team ? color(C.team).clone().multiplyScalar(shade) : color(hex).clone().multiplyScalar(shade);
    indexed.translate(x, y, z);
    this.parts.push({ geometry: indexed, color: tint, team });
    return this;
  }

  gable(
    x: number,
    y: number,
    z: number,
    width: number,
    depth: number,
    height: number,
    hex: number,
    team = false,
    shade = 1,
  ): this {
    const hw = width / 2;
    const hd = depth / 2;
    const positions = new Float32Array([
      -hw, 0, -hd, -hw, 0, hd, 0, height, hd,
      -hw, 0, -hd, 0, height, hd, 0, height, -hd,
      hw, 0, hd, hw, 0, -hd, 0, height, -hd,
      hw, 0, hd, 0, height, -hd, 0, height, hd,
      -hw, 0, hd, hw, 0, hd, 0, height, hd,
      hw, 0, -hd, -hw, 0, -hd, 0, height, -hd,
      -hw, 0, -hd, hw, 0, -hd, hw, 0, hd,
      -hw, 0, -hd, hw, 0, hd, -hw, 0, hd,
    ]);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    geometry.translate(x, y, z);
    const uv = new Float32Array((positions.length / 3) * 2);
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.triangles += positions.length / 9;
    this.parts.push({ geometry, color: color(hex).clone().multiplyScalar(shade), team });
    return this;
  }

  pyramid(
    x: number,
    y: number,
    z: number,
    width: number,
    depth: number,
    height: number,
    hex: number,
    team = false,
    shade = 1,
  ): this {
    const hw = width / 2;
    const hd = depth / 2;
    const positions = new Float32Array([
      -hw, 0, -hd, 0, height, -0.0001, hw, 0, -hd,
      hw, 0, -hd, 0, height, -0.0001, hw, 0, hd,
      hw, 0, hd, 0, height, -0.0001, -hw, 0, hd,
      -hw, 0, hd, 0, height, -0.0001, -hw, 0, -hd,
      -hw, 0, -hd, hw, 0, -hd, hw, 0, hd,
      -hw, 0, -hd, hw, 0, hd, -hw, 0, hd,
    ]);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    geometry.translate(x, y, z);
    const uv = new Float32Array((positions.length / 3) * 2);
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.triangles += positions.length / 9;
    this.parts.push({ geometry, color: color(hex).clone().multiplyScalar(shade), team });
    return this;
  }

  build(): THREE.BufferGeometry {
    const prepared: THREE.BufferGeometry[] = [];
    for (const part of this.parts) {
      const geometry = part.geometry;
      if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
      if (!geometry.getAttribute('uv')) {
        geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 2), 2));
      }
      const count = geometry.getAttribute('position').count;
      const colors = new Float32Array(count * 3);
      const masks = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        colors[i * 3] = part.color.r;
        colors[i * 3 + 1] = part.color.g;
        colors[i * 3 + 2] = part.color.b;
        masks[i] = part.team ? 1 : 0;
      }
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geometry.setAttribute('teamMask', new THREE.BufferAttribute(masks, 1));
      // Keep every geometry's attribute set identical for a clean merge.
      geometry.deleteAttribute('tangent');
      prepared.push(geometry);
    }
    const merged = mergeGeometries(prepared, false);
    if (!merged) throw new Error('Failed to merge procedural geometry');
    for (const part of prepared) part.dispose();
    merged.computeBoundingSphere();
    return merged;
  }
}

// ───────────────────────────── shared architecture ─────────────────────────────

function foundation(mb: MeshBuilder, w: number, d: number, accent: number): void {
  mb.box(0, 0.08, 0, w, 0.16, d, C.dirt);
  mb.box(0, 0.18, 0, w * 0.86, 0.12, d * 0.86, C.dirtDark, false, { shade: 0.9 });
  const offsets: Array<[number, number]> = [
    [-w / 2, -d / 2],
    [w / 2, -d / 2],
    [-w / 2, d / 2],
    [w / 2, d / 2],
    [-w / 2, 0],
    [w / 2, 0],
  ];
  for (const [x, z] of offsets) {
    mb.box(x, 0.58, z, 0.12, 1.0, 0.12, C.wood);
    mb.box(x, 1.06, z, 0.15, 0.06, 0.15, C.woodLight);
  }
  // String line around the future footprint.
  mb.box(0, 0.35, -d / 2, w * 0.95, 0.03, 0.03, C.white, false, { shade: 0.8 });
  mb.box(0, 0.35, d / 2, w * 0.95, 0.03, 0.03, C.white, false, { shade: 0.8 });
  mb.box(-w / 2, 0.35, 0, 0.03, 0.03, d * 0.95, C.white, false, { shade: 0.8 });
  mb.box(w / 2, 0.35, 0, 0.03, 0.03, d * 0.95, C.white, false, { shade: 0.8 });
  for (let i = 0; i < 3; i++) {
    mb.box(-w / 2 + 0.6 + i * 0.45, 0.35, d / 2 + 0.6, 0.16, 0.16, 0.8, C.wood);
  }
  mb.box(w * 0.28, 0.28, d * 0.28, 0.7, 0.12, 0.3, C.wood);
  mb.box(w * 0.3, 0.4, d * 0.22, 0.5, 0.5, 0.35, accent, true, { ry: 0.2 });
}

function scaffold(mb: MeshBuilder, w: number, d: number, height: number, accent: number): void {
  foundation(mb, w, d, accent);
  const posts: Array<[number, number]> = [
    [-w / 2, -d / 2],
    [w / 2, -d / 2],
    [-w / 2, d / 2],
    [w / 2, d / 2],
    [0, -d / 2],
    [0, d / 2],
    [-w / 2, 0],
    [w / 2, 0],
  ];
  for (const [x, z] of posts) {
    mb.box(x, height / 2 + 0.3, z, 0.18, height, 0.18, C.wood);
    mb.box(x, height + 0.3, z, 0.24, 0.08, 0.24, C.woodLight);
  }
  for (let level = 1; level <= Math.floor(height / 1.4); level++) {
    const y = 0.3 + level * 1.25;
    mb.box(0, y, -d / 2, w, 0.1, 0.12, C.woodLight);
    mb.box(0, y, d / 2, w, 0.1, 0.12, C.woodLight);
    mb.box(-w / 2, y, 0, 0.12, 0.1, d, C.woodLight);
    mb.box(w / 2, y, 0, 0.12, 0.1, d, C.woodLight);
    mb.box(0, y, 0, w * 0.92, 0.06, 0.12, C.wood, false, { ry: 0.1 });
  }
  // Diagonal braces.
  mb.box(-w / 4, height * 0.48, -d / 2, 0.12, height * 0.8, 0.1, C.wood, false, { rz: -0.48 });
  mb.box(w / 4, height * 0.5, d / 2, 0.1, height * 0.8, 0.12, C.wood, false, { rz: 0.48 });
  // Partial stonework and a team work banner.
  mb.box(-w * 0.36, 0.65, 0, w * 0.24, 0.8, d * 0.7, C.stone);
  mb.box(w * 0.36, 0.55, 0, w * 0.24, 0.55, d * 0.7, C.stoneDark);
  mb.box(0, height * 0.72, -d / 2 - 0.08, 1.15, 0.7, 0.05, accent, true);
  mb.box(0, height * 0.84, -d / 2 - 0.1, 0.07, 1.0, 0.07, C.woodDark);
  for (let i = 0; i < 4; i++) {
    mb.box(-w / 3 + i * (w / 4.2), 0.32, d / 3, 0.7, 0.2, 0.3, C.woodDark);
  }
}

function rubble(mb: MeshBuilder, w: number, d: number, accent: number): void {
  mb.box(0, 0.04, 0, w, 0.08, d, C.charcoal, false, { shade: 0.85 });
  mb.box(-w * 0.2, 0.15, d * 0.1, w * 0.45, 0.22, d * 0.4, C.stoneDark, false, { ry: 0.3 });
  for (let i = 0; i < 7; i++) {
    const angle = i * 1.7;
    const x = Math.cos(angle) * w * (0.12 + (i % 3) * 0.1);
    const z = Math.sin(angle) * d * (0.12 + (i % 4) * 0.08);
    mb.box(x, 0.2 + (i % 3) * 0.1, z, 0.55 + (i % 2) * 0.3, 0.3 + (i % 3) * 0.2, 0.45, i % 2 ? C.stone : C.stoneDark, false, {
      ry: angle,
      rz: i % 2 ? 0.5 : -0.2,
    });
  }
  for (let i = 0; i < 5; i++) {
    const a = i * 1.2 + 0.4;
    mb.box(Math.cos(a) * w * 0.3, 0.4, Math.sin(a) * d * 0.3, 0.12, 1.4, 0.12, C.charcoal, false, {
      rz: Math.sin(a) * 0.7,
      rx: Math.cos(a) * 0.3,
    });
  }
  mb.box(0, 0.12, 0, 1.3, 0.1, 1.1, accent, true, { ry: 0.4, shade: 0.8 });
}

function houseComplete(): THREE.BufferGeometry {
  const mb = new MeshBuilder();
  const w = 4.2;
  const d = 4;
  mb.box(0, 0.15, 0, w, 0.3, d, C.stone);
  mb.box(0, 1.15, 0, w * 0.86, 1.7, d * 0.82, C.plaster);
  // Timber frame
  for (const x of [-w * 0.42, -w * 0.14, w * 0.14, w * 0.42]) {
    mb.box(x, 1.2, -d * 0.42, 0.16, 1.7, 0.16, C.timber);
    mb.box(x, 1.2, d * 0.42, 0.16, 1.7, 0.16, C.timber);
  }
  for (const z of [-d * 0.34, 0, d * 0.34]) {
    mb.box(-w * 0.43, 1.2, z, 0.15, 1.7, 0.15, C.timber);
    mb.box(w * 0.43, 1.2, z, 0.15, 1.7, 0.15, C.timber);
  }
  mb.box(0, 1.9, -d * 0.42, w * 0.86, 0.12, 0.15, C.timber);
  mb.box(0, 0.52, -d * 0.42, w * 0.86, 0.12, 0.15, C.timber);
  mb.box(-w * 0.34, 0.75, -d * 0.425, w * 0.3, 0.09, 0.12, C.timber, false, { rz: 0.58 });
  mb.box(w * 0.34, 0.75, -d * 0.425, w * 0.3, 0.09, 0.12, C.timber, false, { rz: -0.58 });
  // Door and windows
  mb.box(0, 0.88, -d * 0.44, 0.9, 1.35, 0.12, C.woodDark);
  mb.box(0, 0.88, -d * 0.46, 0.7, 1.2, 0.05, C.wood);
  mb.box(0, 1.55, -d * 0.47, 0.16, 0.16, 0.04, C.metal);
  for (const x of [-1.2, 1.2]) {
    mb.box(x, 1.42, -d * 0.43, 0.55, 0.55, 0.08, C.woodDark);
    mb.box(x, 1.42, -d * 0.445, 0.42, 0.42, 0.04, C.metalDark, false, { shade: 1.2 });
  }
  // Roof and chimney.
  mb.gable(0, 2.0, 0, w * 1.12, d * 1.08, 1.75, C.team, true, 0.95);
  mb.box(0, 3.2, 0, 0.16, 0.5, d * 0.8, C.woodDark, false, { rx: 0.2 });
  mb.box(1.2, 3.1, 0.9, 0.55, 1.3, 0.55, C.stoneDark);
  mb.box(1.2, 3.8, 0.9, 0.7, 0.16, 0.7, C.stone);
  // Team banner and fence.
  mb.box(-w * 0.52, 2.2, -1.1, 0.08, 2.8, 0.08, C.woodDark);
  mb.box(-w * 0.52, 3.1, -0.82, 0.04, 0.65, 0.6, C.team, true);
  for (let i = 0; i < 4; i++) {
    mb.box(w * 0.52 + 0.4, 0.45, -1.4 + i * 0.8, 0.7, 0.08, 0.08, C.wood);
    mb.box(w * 0.52 + 0.72, 0.28, -1.4 + i * 0.8, 0.07, 0.6, 0.07, C.woodDark);
  }
  mb.box(w * 0.3, 0.24, 1.5, 0.8, 0.35, 0.5, C.thatchDark);
  return mb.build();
}

function townCenterComplete(): THREE.BufferGeometry {
  const mb = new MeshBuilder();
  const w = 8;
  const d = 8;
  // Stone plinth, steps and courtyard stone.
  mb.box(0, 0.25, 0, w, 0.5, d, C.stone);
  mb.box(0, 0.55, 0, w * 0.86, 0.22, d * 0.86, C.stoneLight);
  for (let i = 0; i < 3; i++) mb.box(0, 0.12 + i * 0.16, -d / 2 - 0.55 - i * 0.3, 2.4 + i * 0.6, 0.16, 0.6, C.stoneDark);
  // Ground-floor walls.
  mb.box(0, 2.3, 0, 7.1, 3.5, 6.8, C.plaster);
  mb.box(0, 4.1, 0, 7.5, 0.35, 7.2, C.woodDark);
  mb.box(0, 0.8, 0, 7.4, 0.55, 7.2, C.stoneDark);
  // Corner towers.
  for (const [x, z] of [
    [-3.55, -3.35],
    [3.55, -3.35],
    [-3.55, 3.35],
    [3.55, 3.35],
  ]) {
    mb.cylinder(x, 2.45, z, 0.72, 0.85, 4.9, 7, C.stone);
    mb.cylinder(x, 5.0, z, 0.95, 0.78, 0.35, 7, C.stoneLight);
    mb.box(x, 5.3, z, 0.9, 0.35, 0.9, C.stoneDark);
    mb.box(x, 6.35, z, 0.1, 3.2, 0.1, C.woodDark);
  }
  // Timber framing on the front.
  for (const x of [-3.2, -1.7, 0, 1.7, 3.2]) {
    mb.box(x, 2.35, -3.42, 0.18, 3.4, 0.16, C.timber);
  }
  mb.box(0, 2.7, -3.43, 7.0, 0.18, 0.14, C.timber);
  mb.box(0, 1.35, -3.43, 7.0, 0.18, 0.14, C.timber);
  for (const x of [-2.45, 2.45]) {
    mb.box(x, 2.85, -3.43, 1.5, 0.08, 0.14, C.timber, false, { rz: x > 0 ? 0.55 : -0.55 });
  }
  // Door, windows, torches.
  mb.box(0, 1.75, -3.52, 1.8, 2.7, 0.16, C.woodDark);
  mb.box(0, 1.75, -3.6, 1.4, 2.4, 0.06, C.wood);
  mb.box(0, 1.8, -3.64, 0.12, 1.9, 0.05, C.metalDark);
  mb.box(0, 2.7, -3.65, 0.35, 0.35, 0.08, C.gold);
  for (const x of [-1.8, 1.8]) {
    mb.box(x, 3.0, -3.5, 1.2, 1.1, 0.12, C.woodDark);
    mb.box(x, 3.0, -3.56, 1.0, 0.9, 0.06, C.metalDark, false, { shade: 1.25 });
    mb.box(x, 2.3, -3.67, 0.18, 0.5, 0.18, C.wood);
    mb.cone(x, 2.65, -3.67, 0.2, 0.35, 5, C.gold);
  }
  // Battlements around the wall top.
  for (let i = 0; i < 7; i++) {
    const x = -3.3 + i * 1.1;
    mb.box(x, 4.45, -3.65, 0.55, 0.55, 0.35, C.stoneDark);
    mb.box(x, 4.45, 3.65, 0.55, 0.55, 0.35, C.stoneDark);
  }
  for (let i = 0; i < 6; i++) {
    const z = -2.8 + i * 1.12;
    mb.box(-3.75, 4.45, z, 0.35, 0.55, 0.55, C.stoneDark);
    mb.box(3.75, 4.45, z, 0.35, 0.55, 0.55, C.stoneDark);
  }
  // Upper storey.
  mb.box(0, 5.3, 0, 5.6, 2.2, 5.2, C.plasterDark);
  for (const x of [-2.6, -1.3, 0, 1.3, 2.6]) {
    mb.box(x, 5.35, -2.62, 0.16, 2.1, 0.14, C.timber);
  }
  mb.box(0, 4.45, 0, 5.9, 0.25, 5.6, C.woodDark);
  for (const x of [-1.9, 1.9]) {
    mb.box(x, 5.7, -2.65, 0.9, 0.8, 0.1, C.woodDark);
    mb.box(x, 5.7, -2.71, 0.7, 0.6, 0.05, C.metalDark, false, { shade: 1.3 });
  }
  mb.box(0, 5.7, -2.7, 0.85, 1.5, 0.12, C.woodDark);
  // Roof and gable crest.
  mb.pyramid(0, 6.4, 0, 6.8, 6.3, 2.8, C.team, true, 0.85);
  mb.box(0, 9.1, 0, 0.35, 1.0, 0.35, C.gold);
  mb.cone(0, 9.9, 0, 0.42, 0.8, 4, C.team, true);
  mb.box(0, 7.8, -3.05, 0.12, 2.8, 0.12, C.woodDark);
  mb.box(0.62, 8.55, -3.03, 1.2, 0.85, 0.04, C.team, true);
  mb.box(-0.62, 8.55, 3.03, 1.2, 0.85, 0.04, C.team, true);
  // Side banners.
  for (const x of [-4.45, 4.45]) {
    mb.box(x, 4.1, -1.2, 0.1, 3.7, 0.1, C.woodDark);
    mb.box(x + (x > 0 ? 0.4 : -0.4), 5.25, -1.2, 0.82, 1.3, 0.04, C.team, true);
  }
  // Log pile, well and crates in the courtyard.
  const wellX = -2.1;
  const wellZ = 3.2;
  mb.cylinder(wellX, 0.55, wellZ, 0.65, 0.75, 0.8, 8, C.stoneDark);
  mb.cylinder(wellX, 0.6, wellZ, 0.5, 0.55, 0.82, 8, C.charcoal, false, { shade: 0.5 });
  for (let i = 0; i < 4; i++) mb.box(wellX + 0.9 + i * 0.22, 0.8, wellZ + 1.2, 0.18, 1.1, 0.5, C.wood);
  mb.box(3.0, 0.75, 3.0, 0.7, 1.1, 0.7, C.woodLight, false, { ry: 0.3 });
  mb.box(3.0, 1.35, 3.0, 0.72, 0.12, 0.72, C.woodDark);
  return mb.build();
}

function barracksComplete(): THREE.BufferGeometry {
  const mb = new MeshBuilder();
  const w = 6;
  const d = 5.6;
  mb.box(0, 0.15, 0, w, 0.3, d, C.stoneDark);
  mb.box(-0.4, 1.35, 0, 4.8, 2.1, 4.2, C.plaster);
  for (const x of [-2.7, -1.4, 0, 1.4, 2.7]) {
    mb.box(x, 1.4, -2.25, 0.18, 2.2, 0.18, C.timber);
    mb.box(x, 1.4, 2.25, 0.18, 2.2, 0.18, C.timber);
  }
  mb.box(0.3, 2.35, -2.3, 5.5, 0.16, 0.18, C.timber);
  mb.box(0.3, 0.55, -2.3, 5.5, 0.16, 0.18, C.timber);
  // Open training hall on the right.
  for (const x of [1.9, 2.9]) for (const z of [-1.8, 1.8]) {
    mb.box(x, 1.5, z, 0.2, 3.2, 0.2, C.wood);
  }
  mb.gable(-0.5, 2.4, 0, 6.6, 5.8, 2.2, C.team, true, 0.9);
  mb.gable(2.4, 2.8, 0, 2.4, 4.2, 1.3, C.thatch, false, 0.85);
  mb.box(2.4, 3.4, 0, 0.12, 1.3, 3.8, C.woodDark);
  // Door and banner.
  mb.box(-1.1, 1.15, -2.9, 1.5, 2.0, 0.12, C.woodDark);
  mb.box(-1.1, 1.1, -2.98, 1.15, 1.75, 0.05, C.wood);
  mb.box(-1.1, 2.3, -3.02, 0.28, 0.28, 0.1, C.metal);
  mb.box(-2.7, 2.5, -2.55, 0.1, 3.0, 0.1, C.woodDark);
  mb.box(-2.2, 3.3, -2.55, 0.85, 0.8, 0.04, C.team, true);
  // Weapon rack and shields.
  for (let i = 0; i < 4; i++) {
    mb.box(2.2 + i * 0.35, 1.1, 2.5, 0.08, 2.0, 0.08, C.wood);
    mb.box(2.2 + i * 0.35, 2.2, 2.5, 0.05, 0.5, 0.25, C.metal);
  }
  mb.box(2.7, 1.1, 2.55, 1.8, 0.12, 0.15, C.woodDark);
  mb.cylinder(-2.9, 1.0, 0.6, 0.5, 0.5, 0.16, 8, C.wood, false, { rx: Math.PI / 2, ry: 0.2 });
  mb.cylinder(-2.9, 1.0, 0.68, 0.36, 0.36, 0.08, 8, C.team, true, { rx: Math.PI / 2 });
  // Crates, barrel, training dummy.
  for (let i = 0; i < 3; i++) mb.box(1.7 + i * 0.55, 0.45, 3.0 - i * 0.4, 0.5, 0.6, 0.5, C.woodLight, false, { ry: i * 0.3 });
  mb.cylinder(-3.2, 0.55, 2.1, 0.35, 0.4, 0.8, 7, C.woodDark);
  mb.box(3.3, 1.4, -2.9, 0.16, 2.8, 0.16, C.woodDark);
  mb.box(3.3, 2.2, -2.9, 0.9, 0.7, 0.5, C.thatchDark);
  return mb.build();
}

function archeryComplete(): THREE.BufferGeometry {
  const mb = new MeshBuilder();
  const w = 6;
  const d = 5.6;
  mb.box(0, 0.12, 0, w, 0.24, d, C.dirt);
  // Open-sided range.
  for (const x of [-2.7, -0.9, 0.9, 2.7]) {
    for (const z of [-2.2, 2.2]) mb.box(x, 1.4, z, 0.18, 2.8, 0.18, C.wood);
  }
  for (const z of [-2.2, 2.2]) mb.box(0, 2.75, z, 6.1, 0.18, 0.18, C.woodDark);
  mb.gable(0, 2.8, 0, 6.6, 5.8, 1.6, C.team, true, 0.88);
  mb.box(0, 3.0, -2.95, 6.0, 0.6, 0.1, C.thatchDark);
  // Straw targets.
  for (let i = 0; i < 3; i++) {
    const x = -1.9 + i * 1.9;
    mb.box(x, 0.9, 2.3, 0.9, 1.5, 0.35, C.thatch);
    mb.cylinder(x, 1.2, 2.12, 0.34, 0.34, 0.06, 10, C.white, false, { rx: Math.PI / 2 });
    mb.cylinder(x, 1.2, 2.08, 0.22, 0.22, 0.06, 10, C.red, false, { rx: Math.PI / 2 });
    mb.cylinder(x, 1.2, 2.04, 0.09, 0.09, 0.06, 10, C.gold, false, { rx: Math.PI / 2 });
    mb.box(x, 1.2, 2.2, 0.06, 0.9, 0.06, C.woodDark);
  }
  // Weapon stands, arrow barrels, brazier.
  for (let i = 0; i < 3; i++) {
    mb.box(-2.65, 0.85 + i * 0.45, -1.9, 1.2, 0.06, 0.08, C.woodDark);
    for (let j = 0; j < 3; j++) {
      mb.box(-2.95 + j * 0.32, 1.0, -1.9, 0.05, 1.9, 0.05, C.woodLight);
      mb.cone(-2.95 + j * 0.32, 1.97, -1.9, 0.06, 0.2, 4, C.metal);
    }
  }
  mb.cylinder(2.6, 0.55, 1.7, 0.4, 0.5, 0.9, 8, C.woodDark);
  for (let i = 0; i < 6; i++) mb.box(2.45 + (i % 3) * 0.14, 1.1, 1.6 + Math.floor(i / 3) * 0.16, 0.04, 0.6, 0.04, C.woodLight, false, { rz: 0.2 });
  mb.box(-2.9, 2.2, 2.6, 0.1, 3.2, 0.1, C.woodDark);
  mb.box(-2.4, 3.1, 2.6, 0.8, 0.7, 0.04, C.team, true);
  return mb.build();
}

function stableComplete(): THREE.BufferGeometry {
  const mb = new MeshBuilder();
  const w = 6;
  const d = 5.6;
  mb.box(0, 0.15, 0, w, 0.3, d, C.dirt);
  mb.box(0, 1.6, 0, 4.8, 2.6, 4.2, C.wood);
  for (let i = 0; i < 6; i++) {
    mb.box(-2.3 + i * 0.92, 1.6, -2.15, 0.16, 2.6, 0.14, C.woodDark);
    mb.box(-2.3 + i * 0.92, 1.6, 2.15, 0.16, 2.6, 0.14, C.woodDark);
  }
  mb.gable(0, 2.9, 0, 6.4, 5.8, 1.9, C.team, true, 0.9);
  mb.box(0, 2.85, 0, 0.15, 0.4, 5.4, C.woodDark, false, { rx: 0.1 });
  // Stable stalls, hay, fence, trough.
  mb.box(0, 2.1, -2.8, 4.6, 0.5, 0.12, C.woodLight);
  mb.box(-1.2, 1.2, -2.82, 1.2, 2.2, 0.1, C.woodDark);
  for (let i = 0; i < 4; i++) {
    mb.box(-3.5, 0.6, -2.1 + i * 1.2, 0.15, 1.2, 0.15, C.wood);
    mb.box(-2.2, 0.6, -2.1 + i * 1.2, 0.15, 1.2, 0.15, C.wood);
  }
  mb.box(-2.85, 0.9, 0, 0.15, 0.2, 4.0, C.woodLight);
  mb.box(-2.85, 0.35, 0, 0.15, 0.2, 4.0, C.woodLight);
  mb.box(2.1, 0.55, -1.7, 1.3, 0.7, 0.8, C.thatch);
  mb.box(2.1, 0.55, -0.7, 1.3, 0.7, 0.8, C.thatch);
  mb.cylinder(2.0, 0.5, 1.5, 0.55, 0.65, 0.35, 8, C.wood);
  mb.cylinder(2.0, 0.55, 1.5, 0.44, 0.5, 0.36, 8, C.charcoal, false, { shade: 0.5 });
  // Horse weather vane.
  mb.box(0, 4.2, -2.9, 0.13, 2.4, 0.13, C.woodDark);
  mb.box(0.45, 4.8, -2.9, 0.8, 0.55, 0.05, C.team, true);
  return mb.build();
}

function lumberCampComplete(): THREE.BufferGeometry {
  const mb = new MeshBuilder();
  const w = 4.2;
  const d = 4;
  mb.box(0, 0.1, 0, w, 0.2, d, C.dirt);
  // Small shelter.
  for (const x of [-1.2, 1.2]) for (const z of [-1.2, 1.2]) mb.box(x, 1.1, z, 0.18, 2.2, 0.18, C.wood);
  mb.gable(0, 2.1, 0, 3.2, 3.2, 1.0, C.team, true, 0.9);
  mb.box(0, 0.7, 1.0, 2.4, 1.2, 1.4, C.woodDark);
  // Saw horse and logs.
  for (let i = 0; i < 2; i++) mb.box(-1.5 + i * 0.8, 0.5, -1.3, 0.15, 1.0, 0.15, C.woodDark);
  mb.box(-1.1, 1.0, -1.3, 1.2, 0.12, 0.3, C.woodLight);
  for (let i = 0; i < 4; i++) {
    mb.cylinder(1.6, 0.35 + (i % 2) * 0.5, -0.8 + Math.floor(i / 2) * 0.6, 0.32, 0.32, 1.8, 7, C.wood, false, {
      rz: Math.PI / 2,
      ry: i * 0.1,
    });
    mb.cylinder(1.6, 0.35 + (i % 2) * 0.5, -0.8 + Math.floor(i / 2) * 0.6, 0.15, 0.15, 1.84, 7, C.woodLight, false, {
      rz: Math.PI / 2,
    });
  }
  mb.box(1.8, 0.45, 1.4, 1.1, 0.8, 0.7, C.woodLight, false, { ry: 0.2 });
  mb.box(0.2, 2.5, -1.5, 0.08, 2.2, 0.08, C.woodDark);
  mb.box(0.55, 3.1, -1.5, 0.7, 0.6, 0.04, C.team, true);
  return mb.build();
}

function miningCampComplete(): THREE.BufferGeometry {
  const mb = new MeshBuilder();
  const w = 4.2;
  const d = 4;
  mb.box(0, 0.1, 0, w, 0.2, d, C.dirt);
  mb.box(-0.6, 1.1, 0, 2.4, 1.9, 2.4, C.wood);
  for (const x of [-1.7, -0.6, 0.5]) {
    mb.box(x, 1.1, -1.18, 0.15, 2.0, 0.14, C.woodDark);
  }
  mb.gable(-0.6, 2.05, 0, 3.2, 3.2, 1.0, C.team, true, 0.85);
  mb.box(-0.6, 0.9, -1.3, 1.2, 1.6, 0.1, C.woodDark);
  // Mine entrance and cart.
  mb.box(1.5, 0.7, -0.9, 1.2, 1.3, 1.1, C.stoneDark);
  for (let i = 0; i < 3; i++) mb.box(1.1 + i * 0.4, 1.0, -1.48, 0.1, 1.6, 0.1, C.wood);
  mb.box(1.5, 1.65, -1.5, 1.4, 0.16, 0.16, C.wood);
  mb.box(1.4, 0.45, 0.8, 1.1, 0.5, 0.7, C.woodDark);
  for (const x of [1.0, 1.8]) for (const z of [0.55, 1.05]) mb.cylinder(x, 0.2, z, 0.18, 0.18, 0.08, 7, C.metalDark, false, { rx: Math.PI / 2 });
  mb.box(1.4, 0.62, 0.8, 0.8, 0.25, 0.5, C.stoneLight);
  for (let i = 0; i < 4; i++) mb.blob(1.1 + i * 0.28, 0.85, 0.78 + (i % 2) * 0.18, 0.16, 0.12, 0.2, i % 2 ? C.gold : C.goldDark);
  // Ore pile and tools.
  for (let i = 0; i < 5; i++) {
    mb.blob(0.8 + (i % 3) * 0.28, 0.25 + Math.floor(i / 3) * 0.2, 1.6, 0.24, 0.16, 0.22, i % 2 ? C.gold : C.stoneDark);
  }
  mb.box(1.9, 0.8, -1.6, 1.8, 0.1, 0.1, C.woodDark);
  mb.box(0.2, 2.5, 1.5, 0.07, 2.3, 0.07, C.woodDark);
  mb.box(0.55, 3.0, 1.5, 0.7, 0.65, 0.04, C.team, true);
  return mb.build();
}

function farmComplete(): THREE.BufferGeometry {
  const mb = new MeshBuilder();
  const w = 6.4;
  const d = 6.2;
  mb.box(0, 0.06, 0, w, 0.12, d, C.dirtDark);
  for (let i = 0; i < 6; i++) {
    mb.box(0, 0.14, -2.2 + i * 0.88, 5.6, 0.08, 0.35, i % 2 ? C.dirt : C.dirtDark);
    for (let j = 0; j < 5; j++) {
      const x = -2.4 + j * 1.2 + (i % 2) * 0.25;
      mb.box(x, 0.38, -2.2 + i * 0.88, 0.05, 0.4, 0.28, C.crop, false, { rz: (j % 2 ? 1 : -1) * 0.15 });
      mb.blob(x, 0.58, -2.2 + i * 0.88, 0.12, 0.16, 0.1, i % 3 === 0 ? C.greenLight : C.crop);
    }
  }
  // Fence.
  for (let i = 0; i < 8; i++) {
    mb.box(-3.0 + i * 0.85, 0.35, -3.0, 0.1, 0.7, 0.1, C.wood);
    mb.box(-3.0 + i * 0.85, 0.35, 3.0, 0.1, 0.7, 0.1, C.wood);
  }
  for (let i = 0; i < 8; i++) {
    mb.box(-3.0, 0.35, -3.0 + i * 0.85, 0.1, 0.7, 0.1, C.wood);
    mb.box(3.0, 0.35, -3.0 + i * 0.85, 0.1, 0.7, 0.1, C.wood);
  }
  mb.box(0, 0.55, -3.02, 6.3, 0.16, 0.08, C.woodLight);
  mb.box(0, 0.55, 3.02, 6.3, 0.16, 0.08, C.woodLight);
  mb.box(-3.02, 0.55, 0, 0.08, 0.16, 6.3, C.woodLight);
  mb.box(3.02, 0.55, 0, 0.08, 0.16, 6.3, C.woodLight);
  // Scarecrow.
  mb.box(1.9, 1.0, -1.4, 0.12, 2.0, 0.12, C.woodDark);
  mb.box(1.9, 1.55, -1.4, 1.3, 0.1, 0.1, C.wood);
  mb.blob(1.9, 2.05, -1.4, 0.25, 0.28, 0.25, C.thatch);
  mb.box(1.9, 1.5, -1.4, 0.9, 0.7, 0.15, C.team, true);
  mb.cone(1.9, 2.38, -1.4, 0.35, 0.35, 5, C.thatchDark);
  mb.box(2.85, 0.85, 2.5, 0.1, 1.7, 0.1, C.wood);
  mb.box(3.1, 1.55, 2.5, 0.55, 0.5, 0.04, C.team, true);
  return mb.build();
}

// ───────────────────────────────── units ─────────────────────────────────

function villager(): THREE.BufferGeometry {
  const mb = new MeshBuilder();
  // Legs and boots.
  mb.box(-0.16, 0.42, 0, 0.18, 0.7, 0.22, C.leather);
  mb.box(0.16, 0.42, 0, 0.18, 0.7, 0.22, C.leather);
  mb.box(-0.16, 0.08, -0.06, 0.2, 0.18, 0.34, C.leatherDark);
  mb.box(0.16, 0.08, -0.06, 0.2, 0.18, 0.34, C.leatherDark);
  // Tunic, belt and collar.
  mb.cylinder(0, 1.08, 0, 0.32, 0.46, 0.9, 7, C.team, true, { ry: 0.2 });
  mb.box(0, 0.82, 0, 0.7, 0.16, 0.5, C.leatherDark);
  mb.box(0, 0.82, -0.27, 0.16, 0.2, 0.08, C.gold);
  mb.cylinder(0, 1.53, 0, 0.3, 0.34, 0.16, 7, C.teamDark, true, { ry: 0.2, shade: 0.9 });
  // Arms, hands and sleeves.
  for (const side of [-1, 1]) {
    mb.box(side * 0.44, 1.18, 0, 0.18, 0.6, 0.2, C.teamDark, true, { rz: side * 0.18, shade: 0.85 });
    mb.box(side * 0.5, 0.86, -0.02, 0.16, 0.34, 0.16, C.skin);
    mb.box(side * 0.5, 0.68, -0.03, 0.18, 0.16, 0.18, C.skinDark);
  }
  // Head, hair and hat.
  mb.blob(0, 1.76, 0, 0.28, 0.3, 0.28, C.skin);
  mb.blob(0, 1.88, 0.04, 0.3, 0.22, 0.3, C.hair);
  mb.cylinder(0, 1.99, 0, 0.4, 0.46, 0.12, 8, C.leather);
  mb.cylinder(0, 2.08, 0, 0.24, 0.34, 0.2, 7, C.leather, false);
  mb.box(0, 1.75, -0.27, 0.1, 0.12, 0.1, C.skinDark);
  // Pouch and axe.
  mb.box(-0.37, 0.76, 0.18, 0.22, 0.28, 0.18, C.leatherDark);
  mb.box(0.55, 1.1, -0.1, 0.06, 0.14, 0.06, C.wood);
  mb.cylinder(0.68, 1.0, -0.12, 0.04, 0.04, 1.15, 5, C.woodLight, false, { rz: 0.14 });
  mb.box(0.7, 1.55, -0.12, 0.08, 0.32, 0.24, C.metal, false, { rz: 0.34, shade: 0.95 });
  mb.box(0.7, 1.68, -0.12, 0.06, 0.12, 0.36, C.metalDark, false, { rz: 0.34 });
  return mb.build();
}

function militia(): THREE.BufferGeometry {
  const mb = new MeshBuilder();
  for (const side of [-1, 1]) {
    mb.box(side * 0.18, 0.42, 0, 0.22, 0.72, 0.24, C.metalDark);
    mb.box(side * 0.18, 0.08, -0.07, 0.24, 0.18, 0.36, C.leatherDark);
  }
  mb.cylinder(0, 1.12, 0, 0.38, 0.48, 0.86, 7, C.team, true, { ry: 0.2, shade: 0.9 });
  mb.box(0, 0.85, 0, 0.76, 0.16, 0.54, C.leatherDark);
  mb.box(0, 0.85, -0.29, 0.18, 0.2, 0.08, C.gold);
  // Breastplate overlay.
  mb.box(0, 1.25, -0.23, 0.66, 0.6, 0.14, C.metal, false, { shade: 0.9 });
  mb.box(0, 1.08, -0.31, 0.5, 0.16, 0.05, C.metalDark);
  // Shoulders and arms.
  for (const side of [-1, 1]) {
    mb.blob(side * 0.5, 1.48, 0, 0.24, 0.2, 0.28, C.metal, false, 0);
    mb.box(side * 0.5, 1.12, 0, 0.2, 0.56, 0.2, C.team, true, { rz: side * 0.12, shade: 0.85 });
    mb.box(side * 0.54, 0.82, -0.03, 0.18, 0.28, 0.18, C.skin);
  }
  // Head and helmet.
  mb.blob(0, 1.78, 0, 0.27, 0.29, 0.27, C.skin);
  mb.cylinder(0, 1.98, 0, 0.3, 0.34, 0.26, 8, C.metal);
  mb.box(0, 1.99, -0.3, 0.1, 0.2, 0.08, C.metalDark);
  mb.cone(0, 2.25, 0, 0.3, 0.3, 8, C.metal, false);
  mb.box(0, 2.36, 0.05, 0.08, 0.3, 0.35, C.team, true);
  // Shield front-left.
  mb.cylinder(-0.6, 1.12, -0.24, 0.5, 0.5, 0.12, 8, C.woodDark, false, { rx: Math.PI / 2, ry: -0.18 });
  mb.cylinder(-0.6, 1.12, -0.3, 0.4, 0.4, 0.1, 8, C.team, true, { rx: Math.PI / 2, ry: -0.18 });
  mb.box(-0.6, 1.12, -0.37, 0.14, 0.5, 0.06, C.metal);
  // Sword.
  mb.box(0.6, 1.0, -0.2, 0.08, 0.2, 0.08, C.leatherDark, false, { rz: 0.25 });
  mb.box(0.68, 1.25, -0.2, 0.06, 0.7, 0.1, C.metal, false, { rz: 0.25 });
  mb.box(0.78, 1.58, -0.2, 0.05, 0.22, 0.06, C.metalDark, false, { rz: 0.25 });
  return mb.build();
}

function spearman(): THREE.BufferGeometry {
  const mb = new MeshBuilder();
  for (const side of [-1, 1]) {
    mb.box(side * 0.17, 0.42, 0, 0.2, 0.72, 0.22, C.leather);
    mb.box(side * 0.17, 0.08, -0.07, 0.22, 0.18, 0.34, C.leatherDark);
  }
  mb.cylinder(0, 1.12, 0, 0.34, 0.44, 0.9, 7, C.team, true, { ry: 0.2 });
  mb.box(0, 0.82, 0, 0.72, 0.16, 0.5, C.leatherDark);
  mb.cylinder(0, 1.53, 0, 0.29, 0.32, 0.14, 7, C.teamDark, true);
  for (const side of [-1, 1]) {
    mb.box(side * 0.44, 1.16, 0, 0.18, 0.6, 0.2, C.leather, false, { rz: side * 0.15 });
    mb.box(side * 0.49, 0.85, -0.02, 0.16, 0.3, 0.16, C.skin);
  }
  mb.blob(0, 1.76, 0, 0.27, 0.29, 0.27, C.skin);
  mb.cylinder(0, 1.96, 0, 0.3, 0.33, 0.2, 8, C.leather);
  mb.cone(0, 2.18, 0, 0.28, 0.3, 7, C.metalDark);
  mb.box(0, 2.0, -0.3, 0.08, 0.2, 0.06, C.metal);
  mb.box(0, 1.33, -0.25, 0.62, 0.4, 0.1, C.metal, false, { shade: 0.85 });
  // Spear.
  mb.cylinder(0.6, 1.35, -0.12, 0.04, 0.05, 2.6, 5, C.woodLight, false, { rz: 0.1 });
  mb.cone(0.72, 2.85, -0.12, 0.1, 0.46, 5, C.metal, false, { rz: 0.1 });
  mb.box(0.63, 2.63, -0.12, 0.3, 0.06, 0.06, C.gold, false, { rz: 0.1 });
  // Round shield.
  mb.cylinder(-0.58, 1.1, -0.24, 0.46, 0.46, 0.12, 9, C.woodDark, false, { rx: Math.PI / 2 });
  mb.cylinder(-0.58, 1.1, -0.31, 0.37, 0.37, 0.08, 9, C.team, true, { rx: Math.PI / 2 });
  mb.box(-0.58, 1.1, -0.37, 0.12, 0.4, 0.05, C.metal);
  return mb.build();
}

function archer(): THREE.BufferGeometry {
  const mb = new MeshBuilder();
  for (const side of [-1, 1]) {
    mb.box(side * 0.16, 0.42, 0, 0.18, 0.7, 0.2, C.leather);
    mb.box(side * 0.16, 0.08, -0.06, 0.2, 0.18, 0.32, C.leatherDark);
  }
  mb.cylinder(0, 1.1, 0, 0.34, 0.43, 0.9, 7, C.team, true, { ry: 0.2 });
  mb.box(0, 0.8, 0, 0.66, 0.14, 0.48, C.leatherDark);
  for (const side of [-1, 1]) {
    mb.box(side * 0.4, 1.2, 0, 0.16, 0.6, 0.18, C.teamDark, true, { rz: side * 0.18, shade: 0.8 });
    mb.box(side * 0.45, 0.88, -0.02, 0.14, 0.28, 0.15, C.skin);
    mb.box(side * 0.45, 1.0, 0, 0.16, 0.14, 0.16, C.leatherDark);
  }
  mb.blob(0, 1.75, 0, 0.26, 0.28, 0.26, C.skin);
  mb.cone(0, 1.95, 0, 0.34, 0.48, 7, C.team, true, { shade: 0.9 });
  mb.box(0, 1.92, -0.31, 0.08, 0.3, 0.06, C.skinDark);
  // Quiver.
  mb.cylinder(0.3, 1.55, 0.28, 0.16, 0.13, 0.9, 6, C.leatherDark, false, { rz: 0.25 });
  for (let i = 0; i < 3; i++) {
    mb.cylinder(0.23 + i * 0.1, 1.96, 0.28 + i * 0.04, 0.02, 0.02, 0.24, 4, C.woodLight);
    mb.box(0.23 + i * 0.1, 2.1, 0.28 + i * 0.04, 0.12, 0.14, 0.03, C.white);
  }
  // Bow held forward.
  const bowX = 0.55;
  mb.cylinder(bowX, 1.2, -0.15, 0.035, 0.035, 0.8, 4, C.woodLight, false, { rz: 0.1 });
  mb.box(bowX, 1.62, -0.15, 0.05, 0.45, 0.05, C.wood, false, { rz: 0.35 });
  mb.box(bowX, 0.78, -0.15, 0.05, 0.45, 0.05, C.wood, false, { rz: -0.35 });
  mb.box(bowX, 1.2, -0.19, 0.025, 1.55, 0.02, C.white, false, { shade: 0.9 });
  return mb.build();
}

function scout(): THREE.BufferGeometry {
  const mb = new MeshBuilder();
  // Horse body, legs, neck, head, tail.
  mb.blob(0, 1.18, 0.05, 0.55, 0.48, 1.0, C.leather);
  mb.blob(0, 1.35, 0.1, 0.4, 0.45, 0.7, C.wood, false, 0, 0.95);
  for (const x of [-0.34, 0.34]) {
    for (const z of [-0.55, 0.5]) {
      mb.box(x, 0.58, z, 0.17, 1.1, 0.18, C.leatherDark);
      mb.box(x, 0.08, z - 0.05, 0.2, 0.16, 0.28, C.woodDark);
    }
  }
  mb.box(0, 1.65, -0.63, 0.28, 0.8, 0.35, C.leather, false, { rx: 0.45 });
  mb.box(0, 2.02, -0.9, 0.32, 0.34, 0.62, C.wood, false, { rx: 0.1 });
  mb.box(0, 2.18, -1.15, 0.26, 0.22, 0.3, C.leatherDark);
  for (const x of [-0.12, 0.12]) {
    mb.box(x, 2.32, -1.0, 0.06, 0.22, 0.08, C.wood, false, { rz: x > 0 ? 0.15 : -0.15 });
  }
  mb.box(0, 2.02, -1.18, 0.2, 0.14, 0.12, C.charcoal);
  for (let i = 0; i < 3; i++) mb.box(0, 1.1 - i * 0.08, 1.02, 0.12, 0.45, 0.14, C.hair, false, { rx: 0.5 + i * 0.3 });
  // Saddle and blankets.
  mb.box(0, 1.62, 0.12, 0.6, 0.16, 0.75, C.leatherDark);
  mb.box(0, 1.48, 0.22, 0.8, 0.42, 0.95, C.team, true, { shade: 0.85 });
  // Rider.
  mb.box(0, 1.92, 0.2, 0.34, 0.5, 0.36, C.team, true);
  mb.box(0, 2.23, 0.2, 0.42, 0.28, 0.32, C.teamDark, true, { shade: 0.8 });
  for (const side of [-1, 1]) {
    mb.box(side * 0.26, 1.9, 0.08, 0.15, 0.5, 0.18, C.teamDark, true, { rz: side * 0.2 });
    mb.box(side * 0.4, 1.92, -0.05, 0.12, 0.2, 0.14, C.skin);
    mb.box(side * 0.24, 1.6, 0.0, 0.16, 0.5, 0.2, C.leatherDark);
  }
  mb.blob(0, 2.55, 0.2, 0.24, 0.26, 0.24, C.skin);
  mb.cylinder(0, 2.72, 0.2, 0.27, 0.3, 0.22, 8, C.metal);
  mb.box(0, 2.65, 0.02, 0.08, 0.18, 0.06, C.metalDark, false, { shade: 0.8 });
  mb.cone(0, 2.95, 0.2, 0.18, 0.28, 7, C.team, true);
  // Pennant lance.
  mb.cylinder(-0.35, 2.2, 0.25, 0.03, 0.03, 2.6, 5, C.woodDark, false, { rz: 0.15 });
  mb.box(-0.15, 3.1, 0.25, 0.8, 0.65, 0.04, C.team, true);
  return mb.build();
}

// ───────────────────────────────── environment ─────────────────────────────────

function pine(): THREE.BufferGeometry {
  const mb = new MeshBuilder();
  mb.cylinder(0, 1.2, 0, 0.28, 0.42, 2.4, 5, C.wood);
  mb.cone(0, 2.8, 0, 1.55, 2.1, 7, C.greenDark);
  mb.cone(0, 3.75, 0, 1.25, 1.8, 7, C.green);
  mb.cone(0, 4.55, 0, 0.95, 1.55, 7, C.greenDark);
  mb.cone(0, 5.25, 0, 0.62, 1.15, 7, C.green);
  mb.cylinder(0, 0.12, 0, 0.5, 0.68, 0.25, 5, C.woodDark);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1;
    mb.box(Math.cos(a) * 0.85, 1.9 + i * 0.6, Math.sin(a) * 0.85, 0.08, 0.65, 0.08, C.wood, false, { rz: Math.cos(a) * 0.8, rx: Math.sin(a) * 0.8 });
  }
  return mb.build();
}

function oak(): THREE.BufferGeometry {
  const mb = new MeshBuilder();
  mb.cylinder(0, 1.7, 0, 0.38, 0.55, 3.4, 6, C.wood);
  mb.cylinder(0, 0.15, 0, 0.72, 0.9, 0.3, 6, C.woodDark);
  mb.blob(-0.7, 3.5, 0.2, 1.35, 0.9, 1.2, C.green, false, 0);
  mb.blob(0.8, 3.8, -0.2, 1.3, 0.95, 1.25, C.greenDark);
  mb.blob(0.1, 4.4, 0.5, 1.15, 0.85, 1.1, C.greenLight);
  mb.blob(0.1, 3.2, -0.8, 1.0, 0.7, 0.9, C.greenDark);
  mb.box(-0.8, 3.0, 0, 0.18, 1.2, 0.18, C.wood, false, { rz: 0.8 });
  mb.box(0.7, 2.9, 0, 0.16, 1.0, 0.16, C.wood, false, { rz: -0.75 });
  for (let i = 0; i < 3; i++) {
    const a = i * 2.4;
    mb.blob(Math.cos(a) * 0.8, 4.7, Math.sin(a) * 0.8, 0.42, 0.3, 0.42, C.greenLight);
  }
  return mb.build();
}

function berryBush(): THREE.BufferGeometry {
  const mb = new MeshBuilder();
  mb.blob(0, 0.55, 0, 0.95, 0.6, 0.85, C.greenDark);
  mb.blob(-0.45, 0.65, 0.25, 0.65, 0.5, 0.6, C.green);
  mb.blob(0.5, 0.7, -0.2, 0.7, 0.55, 0.65, C.greenLight);
  mb.blob(0.1, 0.95, 0.1, 0.6, 0.45, 0.55, C.green);
  for (let i = 0; i < 11; i++) {
    const a = i * 2.3;
    const r = 0.35 + (i % 3) * 0.2;
    mb.blob(Math.cos(a) * r, 0.65 + (i % 4) * 0.11, Math.sin(a) * r, 0.09, 0.09, 0.09, i % 3 === 0 ? C.gold : C.red);
  }
  mb.cylinder(0, 0.25, 0, 0.1, 0.14, 0.5, 5, C.woodDark);
  return mb.build();
}

function goldMine(): THREE.BufferGeometry {
  const mb = new MeshBuilder();
  for (let i = 0; i < 4; i++) {
    const a = i * 1.65;
    mb.blob(Math.cos(a) * 0.65, 0.45 + (i % 2) * 0.25, Math.sin(a) * 0.6, 0.8, 0.6, 0.75, i % 2 ? C.stone : C.stoneDark);
  }
  mb.blob(0, 0.9, 0, 0.65, 0.55, 0.65, C.stoneLight);
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4;
    const r = 0.25 + (i % 4) * 0.18;
    mb.blob(Math.cos(a) * r, 0.7 + (i % 3) * 0.22, Math.sin(a) * r + 0.3, 0.14, 0.11, 0.13, i % 2 ? C.gold : C.goldDark);
  }
  mb.box(-0.3, 1.0, 0.4, 0.1, 0.5, 0.1, C.woodDark);
  mb.box(0.9, 0.35, -0.7, 0.8, 0.2, 0.2, C.stoneDark);
  return mb.build();
}

function stoneQuarry(): THREE.BufferGeometry {
  const mb = new MeshBuilder();
  for (let i = 0; i < 6; i++) {
    const a = i * 1.4;
    const r = 0.3 + (i % 3) * 0.35;
    mb.blob(Math.cos(a) * r, 0.35 + (i % 3) * 0.16, Math.sin(a) * r, 0.7 - (i % 2) * 0.15, 0.5 + (i % 2) * 0.2, 0.65, i % 3 === 0 ? C.stoneDark : i % 2 === 0 ? C.stoneLight : C.stone);
  }
  mb.box(1.0, 0.45, 0.6, 0.1, 0.9, 0.1, C.woodDark);
  mb.box(1.0, 0.8, 0.6, 0.9, 0.14, 0.14, C.wood);
  mb.box(0.55, 0.45, 0.6, 0.5, 0.45, 0.5, C.woodDark);
  mb.box(0.55, 0.2, 0.6, 0.7, 0.14, 0.7, C.stoneDark);
  return mb.build();
}

function ageBanner(): THREE.BufferGeometry {
  const mb = new MeshBuilder();
  mb.cylinder(0, 1.2, 0, 0.05, 0.06, 2.4, 5, C.woodDark);
  mb.box(0.55, 2.05, 0, 1.1, 0.86, 0.05, C.team, true);
  mb.box(0.55, 2.05, -0.03, 0.7, 0.5, 0.03, C.gold);
  mb.cone(0, 2.55, 0, 0.1, 0.3, 5, C.gold);
  return mb.build();
}

// ───────────────────────────── registry / stage helpers ─────────────────────────────

function buildingStage(kind: BuildingKind, stage: 'foundation' | 'scaffold' | 'complete' | 'rubble'): THREE.BufferGeometry {
  const def = BUILDING_DEFS[kind];
  const w = def.size * TILE_SIZE;
  const d = def.size * TILE_SIZE;
  const accent = C.team;
  if (stage === 'foundation') {
    const mb = new MeshBuilder();
    foundation(mb, w * 0.9, d * 0.9, accent);
    return mb.build();
  }
  if (stage === 'scaffold') {
    const mb = new MeshBuilder();
    scaffold(mb, w * 0.9, d * 0.9, def.kind === 'towncenter' ? 7.8 : def.kind === 'house' ? 3.6 : 4.8, accent);
    return mb.build();
  }
  if (stage === 'rubble') {
    const mb = new MeshBuilder();
    rubble(mb, w * 0.9, d * 0.9, accent);
    return mb.build();
  }
  switch (kind) {
    case 'towncenter':
      return townCenterComplete();
    case 'house':
      return houseComplete();
    case 'barracks':
      return barracksComplete();
    case 'archery':
      return archeryComplete();
    case 'stable':
      return stableComplete();
    case 'lumbercamp':
      return lumberCampComplete();
    case 'miningcamp':
      return miningCampComplete();
    case 'farm':
      return farmComplete();
  }
}

export function createProceduralGeometry(key: AssetKey): THREE.BufferGeometry {
  switch (key) {
    case 'villager':
      return villager();
    case 'militia':
      return militia();
    case 'spearman':
      return spearman();
    case 'archer':
      return archer();
    case 'scout':
      return scout();
    case 'tree_pine':
      return pine();
    case 'tree_oak':
      return oak();
    case 'berry':
      return berryBush();
    case 'gold':
      return goldMine();
    case 'stone':
      return stoneQuarry();
    case 'agebanner':
      return ageBanner();
    default: {
      const [kind, stage] = key.split('_') as [BuildingKind, 'foundation' | 'scaffold' | 'complete' | 'rubble'];
      return buildingStage(kind, stage);
    }
  }
}

export const UNIT_ASSET_KEYS: UnitKind[] = ['villager', 'militia', 'spearman', 'archer', 'scout'];
export const NODE_ASSET_KEYS: ResourceNodeKind[] = ['tree_pine', 'tree_oak', 'berry', 'gold', 'stone'];
export const BUILDING_KINDS: BuildingKind[] = [
  'towncenter',
  'house',
  'barracks',
  'archery',
  'stable',
  'lumbercamp',
  'miningcamp',
  'farm',
];
export const BUILDING_STAGES = ['foundation', 'scaffold', 'complete', 'rubble'] as const;
export type BuildingStage = (typeof BUILDING_STAGES)[number];

export function buildingAssetKey(kind: BuildingKind, stage: BuildingStage): AssetKey {
  return `${kind}_${stage}`;
}

export const ALL_ASSET_KEYS: AssetKey[] = [
  ...UNIT_ASSET_KEYS,
  ...NODE_ASSET_KEYS,
  ...BUILDING_KINDS.flatMap((kind) => BUILDING_STAGES.map((stage) => buildingAssetKey(kind, stage))),
  'agebanner',
];

const MATERIAL_PALETTE: Record<string, number> = {
  wood: C.wood,
  woodlight: C.woodLight,
  wooddark: C.woodDark,
  timber: C.timber,
  stone: C.stone,
  stonelight: C.stoneLight,
  stonedark: C.stoneDark,
  plaster: C.plaster,
  plasterdark: C.plasterDark,
  thatch: C.thatch,
  thatchdark: C.thatchDark,
  metal: C.metal,
  metaldark: C.metalDark,
  skin: C.skin,
  skindark: C.skinDark,
  hair: C.hair,
  leather: C.leather,
  leatherdark: C.leatherDark,
  green: C.green,
  greenlight: C.greenLight,
  greendark: C.greenDark,
  crop: C.crop,
  gold: C.gold,
  golddark: C.goldDark,
  red: C.red,
  white: C.white,
  dirt: C.dirt,
  dirtdark: C.dirtDark,
  rook: C.rook,
  charcoal: C.charcoal,
};

/** Maps Blender material names such as "M_WoodDark" to the runtime palette. */
export function styleForMaterialName(rawName: string): { hex: number; team: boolean } {
  const name = rawName.replace(/^M_/i, '').replace(/\.\d+$/, '').toLowerCase();
  if (name.includes('team')) return { hex: 0xffffff, team: true };
  return { hex: MATERIAL_PALETTE[name] ?? C.plaster, team: false };
}

