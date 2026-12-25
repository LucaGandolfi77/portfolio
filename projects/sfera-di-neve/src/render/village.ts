import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Materials } from './materials';
import {
  GLOBE_CENTER,
  INNER_RADIUS,
  SHELF_Y,
  WORLD_RADIUS,
} from './constants';
import {
  loopSubdivide,
  mergeColored,
  paint,
  ribbonGeometry,
  roundedBox,
  type ColoredPart,
} from './geometry';
import { clamp, makeRng, smoothstep, TAU } from '../core/rng';

/* ------------------------------------------------------------------ terrain */

function gauss(x: number, z: number, cx: number, cz: number, s: number): number {
  const dx = x - cx;
  const dz = z - cz;
  return Math.exp(-(dx * dx + dz * dz) / (2 * s * s));
}

function conePeak(x: number, z: number, cx: number, cz: number, radius: number, height: number): number {
  const dx = x - cx;
  const dz = z - cz;
  const d = Math.hypot(dx, dz) / radius;
  if (d >= 1) return 0;
  // Slightly ridged cone: sharp summit + sculpted faces, smoothed later by Loop subdivision.
  const ridge = 0.84 + 0.16 * Math.sin(Math.atan2(dz, dx) * 5 + 1.7) * (1 - d);
  return height * Math.pow(1 - d, 1.08) * ridge;
}

/** Height above SHELF_Y of the snowy miniature landscape. */
export function terrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  // Mountains live inside the railway ring.
  const innerMask = 1 - smoothstep(0.58, 0.76, r);
  let mountains = Math.max(
    conePeak(x, z, -0.33, -0.3, 0.56, 1.2),
    conePeak(x, z, 0.27, -0.43, 0.42, 0.78),
    conePeak(x, z, -0.12, -0.39, 0.34, 0.68),
    conePeak(x, z, -0.58, 0.02, 0.3, 0.4),
  );
  mountains *= innerMask;

  let h =
    0.014 * Math.sin(x * 8.5 + 1.1) * Math.cos(z * 7.2 - 0.3) +
    0.01 * Math.sin((x + z) * 10.5);

  // Village square: a gentle, flattened terrace.
  const vd = Math.hypot(x - 0.14, z - 0.32);
  const villageFlat = smoothstep(0.48, 0.26, vd);
  mountains *= 1 - villageFlat * 0.96;
  h *= 1 - villageFlat * 0.65;

  // Frozen pond depression (ellipse).
  const pd = Math.hypot((x + 0.42) / 0.225, (z - 0.33) / 0.17);
  const pondMask = 1 - smoothstep(0.62, 1.2, pd);
  h = h * (1 - pondMask * 0.8) - 0.026 * pondMask;

  // Flat ledge for the little railway ring.
  h *= 1 - 0.88 * smoothstep(0.68, 0.8, r);

  // Rim curls down to meet the inner glass.
  if (r > 0.93) h -= Math.pow((r - 0.93) / 0.07, 2) * 0.03;
  return mountains + h;
}

const POND_CENTER: [number, number] = [-0.42, 0.33];
const POND_RX = 0.225;
const POND_RZ = 0.17;

function terrainPoint(x: number, z: number, lift = 0): THREE.Vector3 {
  return new THREE.Vector3(x, SHELF_Y + terrainHeight(x, z) + lift, z);
}

function buildTerrain(mats: Materials): THREE.Mesh {
  const segments = 28;
  const rings = [0, 0.2, 0.4, 0.6, 0.78, 0.92, 1.0];
  const positions: number[] = [];
  const indices: number[] = [];
  positions.push(0, SHELF_Y + terrainHeight(0, 0), 0);
  for (let ri = 1; ri < rings.length; ri++) {
    const radius = rings[ri]! * WORLD_RADIUS;
    for (let s = 0; s < segments; s++) {
      const a = (s / segments) * TAU;
      const x = Math.cos(a) * radius;
      const z = Math.sin(a) * radius;
      positions.push(x, SHELF_Y + terrainHeight(x, z), z);
    }
  }
  const ringStart = (ri: number) => 1 + (ri - 1) * segments;
  // Center fan.
  for (let s = 0; s < segments; s++) {
    const j = s;
    const j1 = (s + 1) % segments;
    indices.push(0, ringStart(1) + j1, ringStart(1) + j);
  }
  // Bands.
  for (let ri = 1; ri < rings.length - 1; ri++) {
    const a0 = ringStart(ri);
    const a1 = ringStart(ri + 1);
    for (let s = 0; s < segments; s++) {
      const j = s;
      const j1 = (s + 1) % segments;
      const inner0 = a0 + j;
      const inner1 = a0 + j1;
      const outer0 = a1 + j;
      const outer1 = a1 + j1;
      indices.push(inner0, outer1, outer0, inner0, inner1, outer1);
    }
  }
  const coarse = new THREE.BufferGeometry();
  coarse.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  coarse.setIndex(indices);
  coarse.computeVertexNormals();

  // Loop subdivision twice: soft, pillow-like snow slopes.
  const geo = loopSubdivide(coarse, 2);
  coarse.dispose();
  geo.computeVertexNormals();
  const pos = geo.getAttribute('position');
  const nrm = geo.getAttribute('normal');
  const colors = new Float32Array(pos.count * 3);
  const snowTop = new THREE.Color(0xe6f1fc);
  const snowShade = new THREE.Color(0xa3bcd9);
  const rock = new THREE.Color(0x4a556b);
  const rockDark = new THREE.Color(0x323b4e);
  const col = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const h = y - SHELF_Y;
    const ny = nrm.getY(i);
    const variation = 0.5 + 0.5 * Math.sin(x * 19.3 + z * 13.7) * Math.cos(y * 11.1 - x * 5.2);
    // Only the steepest high faces expose rock; the rest keeps its snow cap.
    const rockK = smoothstep(0.52, 0.26, ny) * smoothstep(0.12, 0.42, h);
    col.copy(snowTop).lerp(snowShade, clamp(0.2 + variation * 0.3 - (ny - 0.5) * 0.26));
    if (rockK > 0.002) {
      const rk = rock.clone().lerp(rockDark, variation * 0.7);
      col.lerp(rk, clamp(rockK));
    }
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geo, mats.snow);
  mesh.name = 'terreno-innevato';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/* ----------------------------------------------------------------- batches */

interface Batches {
  painted: ColoredPart[];
  snow: ColoredPart[];
  metal: ColoredPart[];
  windows: THREE.BufferGeometry[];
  clock: THREE.BufferGeometry[];
  bulbs: THREE.BufferGeometry[];
}

function M(
  x = 0,
  y = 0,
  z = 0,
  ry = 0,
  rx = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    new THREE.Vector3(sx, sy, sz),
  );
}

function put(
  list: ColoredPart[],
  geometry: THREE.BufferGeometry,
  color: THREE.ColorRepresentation,
  matrix: THREE.Matrix4,
): void {
  list.push({ geometry, color, matrix });
}

function mergePlain(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const prepared = geos.map((g) => {
    const c = g.index ? g.toNonIndexed() : g.clone();
    c.deleteAttribute('uv');
    c.deleteAttribute('uv1');
    c.deleteAttribute('uv2');
    c.deleteAttribute('color');
    if (!c.getAttribute('normal')) c.computeVertexNormals();
    return c;
  });
  const merged = mergeGeometries(prepared, false);
  for (const g of prepared) g.dispose();
  if (!merged) throw new Error('mergePlain: geometrie incompatibili');
  return merged;
}

function makeGable(alongX: number, depth: number, height: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-depth / 2, 0);
  shape.lineTo(depth / 2, 0);
  shape.lineTo(0, height);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: alongX,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 1,
  });
  geo.translate(0, 0, -alongX / 2);
  geo.rotateY(Math.PI / 2);
  return geo;
}

/* ------------------------------------------------------------------ houses */

const STONE = 0x7c808a;
const STONE_DARK = 0x5a5f6b;
const TIMBER = 0x4a3122;
const SNOW_WHITE = 0xf2f8ff;
const SNOW_BLUE = 0xd9e8f8;

function addWindowFront(
  b: Batches,
  base: THREE.Matrix4,
  x: number,
  y: number,
  z: number,
  frameColor = TIMBER,
): void {
  put(b.painted, roundedBox(0.066, 0.075, 0.012, 0.004, 2), frameColor, base.clone().multiply(M(x, y, z)));
  b.windows.push(
    roundedBox(0.046, 0.054, 0.014, 0.005, 2).applyMatrix4(base.clone().multiply(M(x, y, z + 0.004))),
  );
}

interface HouseSpec {
  x: number;
  z: number;
  ry: number;
  scale: number;
  wall: number;
  roof: number;
}

function addHouse(b: Batches, spec: HouseSpec, onSide: (dx: number) => void): void {
  const { x, z, ry, scale, wall, roof } = spec;
  const ground = SHELF_Y + terrainHeight(x, z) - 0.004;
  const base = M(x, ground, z, ry, 0, 0, scale, scale, scale);
  const W = 0.25;
  const D = 0.21;
  const H = 0.16;
  const ROOF_H = 0.115;
  const BASE_TOP = 0.028;
  const WALL_TOP = BASE_TOP + H;
  const slopeAngle = Math.atan2(ROOF_H, D / 2);

  // Stone plinth.
  put(b.painted, roundedBox(W + 0.035, 0.028, D + 0.035, 0.012, 2), STONE, base.clone().multiply(M(0, 0.014, 0)));

  // Plastered walls + gables.
  put(b.painted, roundedBox(W, H, D, 0.024, 2), wall, base.clone().multiply(M(0, BASE_TOP + H / 2, 0)));
  put(b.painted, makeGable(W, D + 0.008, ROOF_H), wall, base.clone().multiply(M(0, WALL_TOP, 0)));

  // Timber frame.
  put(b.painted, roundedBox(W + 0.016, 0.014, D + 0.016, 0.005, 2), TIMBER, base.clone().multiply(M(0, BASE_TOP + H * 0.6, 0)));
  put(b.painted, roundedBox(W + 0.014, 0.013, D + 0.014, 0.005, 2), TIMBER, base.clone().multiply(M(0, WALL_TOP - 0.008, 0)));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      put(
        b.painted,
        roundedBox(0.02, H + 0.01, 0.02, 0.005, 2),
        TIMBER,
        base.clone().multiply(M(sx * (W / 2 - 0.001), BASE_TOP + H / 2, sz * (D / 2 - 0.001))),
      );
    }
  }

  // Pitched roof slabs + thick snow blanket.
  const L = Math.hypot(D / 2 + 0.034, ROOF_H + 0.012);
  for (const s of [-1, 1]) {
    const rx = s * slopeAngle;
    put(
      b.painted,
      roundedBox(W + 0.075, 0.024, L, 0.009, 2),
      roof,
      base.clone().multiply(M(0, WALL_TOP + ROOF_H / 2, (s * D) / 4 + s * 0.015, 0, rx)),
    );
    put(
      b.snow,
      roundedBox(W + 0.09, 0.036, L * 0.97, 0.016, 2),
      SNOW_WHITE,
      base.clone().multiply(
        M(
          0,
          WALL_TOP + ROOF_H / 2 + Math.cos(slopeAngle) * 0.03,
          (s * D) / 4 + s * 0.015 + s * Math.sin(slopeAngle) * 0.03,
          0,
          rx,
        ),
      ),
    );
  }
  // Snow ridge.
  put(
    b.snow,
    roundedBox(W + 0.1, 0.046, 0.06, 0.022, 2),
    SNOW_WHITE,
    base.clone().multiply(M(0, WALL_TOP + ROOF_H + 0.02, 0)),
  );

  // Chimney with snow cap.
  const cx = -W * 0.24;
  put(
    b.painted,
    roundedBox(0.042, 0.145, 0.042, 0.01, 2),
    STONE_DARK,
    base.clone().multiply(M(cx, WALL_TOP + ROOF_H * 0.55, -D * 0.13)),
  );
  put(
    b.snow,
    roundedBox(0.058, 0.024, 0.058, 0.01, 2),
    SNOW_WHITE,
    base.clone().multiply(M(cx, WALL_TOP + ROOF_H * 0.55 + 0.08, -D * 0.13)),
  );

  // Door, step and warm windows.
  put(b.painted, roundedBox(0.064, 0.105, 0.016, 0.006, 2), TIMBER, base.clone().multiply(M(0.028, BASE_TOP + 0.052, D / 2 + 0.006)));
  put(b.painted, roundedBox(0.056, 0.088, 0.018, 0.005, 2), 0x352115, base.clone().multiply(M(0.028, BASE_TOP + 0.05, D / 2 + 0.01)));
  put(b.painted, roundedBox(0.09, 0.016, 0.045, 0.006, 2), STONE, base.clone().multiply(M(0.028, 0.008, D / 2 + 0.026)));
  addWindowFront(b, base, -W * 0.24, BASE_TOP + H * 0.58, D / 2 + 0.009);
  addWindowFront(b, base, W * 0.24, BASE_TOP + H * 0.58, D / 2 + 0.009);
  // Side windows are placed on the ±x faces via one shared local matrix.
  for (const sx of [-1, 1]) {
    const sideBase = base.clone().multiply(M(sx * (W / 2 + 0.006), 0, 0, 0, 0, 0));
    put(b.painted, roundedBox(0.012, 0.075, 0.066, 0.004, 2), TIMBER, sideBase.clone().multiply(M(0, BASE_TOP + H * 0.58, 0)));
    b.windows.push(roundedBox(0.014, 0.054, 0.046, 0.005, 2).applyMatrix4(sideBase.clone().multiply(M(sx * 0.004, BASE_TOP + H * 0.58, 0))));
  }
  onSide(0);
}

function addTower(b: Batches, x: number, z: number, scale = 0.95): void {
  const ground = SHELF_Y + terrainHeight(x, z) - 0.004;
  const base = M(x, ground, z, -0.1, 0, 0, scale, scale, scale);
  const wall = 0xdccfb8;
  const roof = 0x3f5a55;

  put(b.painted, roundedBox(0.185, 0.05, 0.185, 0.014, 2), STONE, base.clone().multiply(M(0, 0.025, 0)));
  put(b.painted, roundedBox(0.135, 0.6, 0.135, 0.02, 2), wall, base.clone().multiply(M(0, 0.35, 0)));
  for (const y of [0.2, 0.57]) {
    put(b.painted, roundedBox(0.147, 0.017, 0.147, 0.006, 2), TIMBER, base.clone().multiply(M(0, y, 0)));
  }
  put(b.painted, roundedBox(0.15, 0.105, 0.15, 0.018, 2), 0xe8dcc6, base.clone().multiply(M(0, 0.69, 0)));
  put(b.painted, roundedBox(0.172, 0.026, 0.172, 0.008, 2), STONE_DARK, base.clone().multiply(M(0, 0.755, 0)));

  // Spire, snow cap and gilded finial.
  const spire = new THREE.ConeGeometry(0.108, 0.21, 4);
  spire.rotateY(Math.PI / 4);
  put(b.painted, spire, roof, base.clone().multiply(M(0, 0.872, 0)));
  const roofSnow = new THREE.ConeGeometry(0.099, 0.12, 4);
  roofSnow.rotateY(Math.PI / 4);
  put(b.snow, roofSnow, SNOW_WHITE, base.clone().multiply(M(0, 0.925, 0)));
  put(b.metal, new THREE.SphereGeometry(0.02, 12, 10), 0xe0b45a, base.clone().multiply(M(0, 0.995, 0)));

  // Front clock.
  const faceGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.014, 24);
  faceGeo.rotateX(Math.PI / 2);
  b.clock.push(faceGeo.applyMatrix4(base.clone().multiply(M(0, 0.48, 0.071))));
  put(b.metal, new THREE.TorusGeometry(0.058, 0.008, 8, 28), 0xd2aa54, base.clone().multiply(M(0, 0.48, 0.077)));
  put(b.painted, roundedBox(0.008, 0.044, 0.006, 0.003, 2), 0x1f1a16, base.clone().multiply(M(0.006, 0.496, 0.083, 0, 0, -0.55)));
  put(b.painted, roundedBox(0.03, 0.008, 0.006, 0.003, 2), 0x1f1a16, base.clone().multiply(M(0.012, 0.48, 0.083)));
  put(b.metal, new THREE.SphereGeometry(0.008, 8, 6), 0xd2aa54, base.clone().multiply(M(0, 0.48, 0.086)));

  // Right-side clock (visible when orbiting).
  const faceGeo2 = new THREE.CylinderGeometry(0.05, 0.05, 0.014, 22);
  faceGeo2.rotateZ(Math.PI / 2);
  b.clock.push(faceGeo2.applyMatrix4(base.clone().multiply(M(0.071, 0.48, 0))));
  const ring2 = new THREE.TorusGeometry(0.053, 0.0075, 8, 24);
  ring2.rotateY(Math.PI / 2);
  put(b.metal, ring2, 0xd2aa54, base.clone().multiply(M(0.076, 0.48, 0)));

  // Warm belfry openings.
  const openFront = roundedBox(0.05, 0.068, 0.012, 0.008, 2);
  b.windows.push(openFront.applyMatrix4(base.clone().multiply(M(0, 0.695, 0.075))));
  const openBack = roundedBox(0.05, 0.068, 0.012, 0.008, 2);
  b.windows.push(openBack.applyMatrix4(base.clone().multiply(M(0, 0.695, -0.075))));
  const openLeft = roundedBox(0.012, 0.068, 0.05, 0.008, 2);
  b.windows.push(openLeft.applyMatrix4(base.clone().multiply(M(-0.075, 0.695, 0))));
  const openRight = roundedBox(0.012, 0.068, 0.05, 0.008, 2);
  b.windows.push(openRight.applyMatrix4(base.clone().multiply(M(0.075, 0.695, 0))));

  // Door and small slit window.
  put(b.painted, roundedBox(0.066, 0.115, 0.018, 0.007, 2), TIMBER, base.clone().multiply(M(0, 0.088, 0.071)));
  put(b.painted, roundedBox(0.058, 0.098, 0.02, 0.006, 2), 0x362216, base.clone().multiply(M(0, 0.084, 0.076)));
  const slit = roundedBox(0.022, 0.058, 0.014, 0.006, 2);
  b.windows.push(slit.applyMatrix4(base.clone().multiply(M(0, 0.3, 0.072))));
}

/* ------------------------------------------------------------------- pines */

function makePineGeometry(): THREE.BufferGeometry {
  const parts: ColoredPart[] = [];
  parts.push({ geometry: new THREE.CylinderGeometry(0.011, 0.017, 0.085, 6), color: 0x4a3323, matrix: M(0, 0.042, 0) });
  const tiers: Array<[number, number]> = [
    [0.072, 0.1],
    [0.052, 0.162],
    [0.036, 0.218],
  ];
  for (const [radius, y] of tiers) {
    parts.push({ geometry: new THREE.ConeGeometry(radius + 0.02, 0.1, 8), color: 0x1e4537, matrix: M(0, y, 0) });
  }
  // Snow on the branches (slightly smaller cones, lifted).
  for (const [radius, y] of [
    [0.072, 0.106],
    [0.052, 0.167],
    [0.036, 0.222],
  ] as Array<[number, number]>) {
    parts.push({ geometry: new THREE.ConeGeometry(radius * 0.72, 0.046, 8), color: SNOW_WHITE, matrix: M(0, y, 0) });
  }
  return mergeColored(parts);
}

/* -------------------------------------------------------------------- train */

interface TrainCar {
  group: THREE.Group;
  offset: number;
}

interface TrainRig {
  group: THREE.Group;
  cars: TrainCar[];
  curve: THREE.CatmullRomCurve3;
  length: number;
  puffs: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; seed: number }>;
}

function buildTrack(railPoints: THREE.Vector3[], b: Batches): THREE.CatmullRomCurve3 {
  const curve = new THREE.CatmullRomCurve3(railPoints, true, 'catmullrom', 0.5);
  const samples = 96;
  // Ballast and snow-dusted embankment.
  const ballastCurve = new THREE.CatmullRomCurve3(
    railPoints.map((p) => new THREE.Vector3(p.x, p.y - 0.052, p.z)),
    true,
    'catmullrom',
    0.5,
  );
  put(b.painted, new THREE.TubeGeometry(ballastCurve, samples, 0.03, 6, true), 0x5c6069, M());

  // Rails: two tubes offset outwards/inwards from the track centre.
  for (const side of [-1, 1]) {
    const railPts = railPoints.map((p, i) => {
      const a = (i / railPoints.length) * TAU;
      const nx = Math.cos(a);
      const nz = Math.sin(a);
      return new THREE.Vector3(p.x + nx * 0.017 * side, p.y + 0.002, p.z + nz * 0.017 * side);
    });
    const railCurve = new THREE.CatmullRomCurve3(railPts, true, 'catmullrom', 0.5);
    put(b.metal, new THREE.TubeGeometry(railCurve, samples, 0.0055, 5, true), 0x9aa6b8, M());
  }

  // Sleepers.
  const sleepers = 46;
  for (let i = 0; i < sleepers; i++) {
    const u = i / sleepers;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    const ry = Math.atan2(-t.z, t.x);
    put(
      b.painted,
      roundedBox(0.078, 0.012, 0.024, 0.004, 1),
      0x4b3525,
      M(p.x, p.y - 0.028, p.z, ry),
    );
  }
  return curve;
}

function buildTrainCar(kind: 'loco' | 'carriageA' | 'carriageB'): THREE.Group {
  const group = new THREE.Group();
  const painted: ColoredPart[] = [];
  const emissive: THREE.BufferGeometry[] = [];
  const add = (geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, x: number, y: number, z: number, rx = 0, rz = 0) => {
    put(painted, geo, color, M(x, y, z, 0, rx, rz));
  };
  const wheel = (x: number, z: number) => {
    const geo = new THREE.CylinderGeometry(0.016, 0.016, 0.012, 12);
    geo.rotateX(Math.PI / 2);
    add(geo, 0x262a33, x, 0.016, z);
  };
  if (kind === 'loco') {
    add(roundedBox(0.118, 0.05, 0.052, 0.012, 2), 0xa7352d, 0.002, 0.058, 0);
    const boiler = new THREE.CylinderGeometry(0.025, 0.025, 0.074, 12);
    boiler.rotateZ(Math.PI / 2);
    add(boiler, 0x26302c, 0.044, 0.078, 0);
    add(roundedBox(0.048, 0.07, 0.052, 0.012, 2), 0x8e2d27, -0.036, 0.08, 0);
    add(roundedBox(0.058, 0.014, 0.058, 0.006, 2), 0x2d2f38, -0.036, 0.121, 0);
    add(roundedBox(0.056, 0.016, 0.056, 0.007, 2), SNOW_WHITE, -0.036, 0.132, 0);
    add(new THREE.CylinderGeometry(0.0085, 0.011, 0.034, 8), 0x2a2c34, 0.052, 0.11, 0);
    add(new THREE.CylinderGeometry(0.014, 0.014, 0.006, 10), 0x2a2c34, 0.052, 0.128, 0);
    add(roundedBox(0.016, 0.026, 0.054, 0.005, 2), 0xc6a048, 0.078, 0.048, 0);
    add(new THREE.SphereGeometry(0.0095, 10, 8), 0xfff0c8, 0.078, 0.082, 0);
    // Cab side windows.
    for (const side of [-1, 1]) {
      emissive.push(roundedBox(0.02, 0.024, 0.008, 0.004, 2).applyMatrix4(M(-0.028, 0.088, side * 0.026)));
    }
    wheel(-0.034, -0.026);
    wheel(-0.034, 0.026);
    wheel(0.028, -0.026);
    wheel(0.028, 0.026);
  } else {
    const bodyColor = kind === 'carriageA' ? 0x2f5d7c : 0x3d6b4a;
    add(roundedBox(0.094, 0.042, 0.05, 0.01, 2), bodyColor, 0, 0.056, 0);
    add(roundedBox(0.104, 0.014, 0.058, 0.006, 2), 0x2c2f39, 0, 0.082, 0);
    add(roundedBox(0.1, 0.018, 0.054, 0.007, 2), SNOW_WHITE, 0, 0.094, 0);
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.007, 10).rotateX(Math.PI / 2), 0xb08a42, 0.04, 0.056, 0);
    for (const sx of [-0.026, 0.026]) {
      wheel(sx, -0.026);
      wheel(sx, 0.026);
    }
    for (const side of [-1, 1]) {
      emissive.push(roundedBox(0.016, 0.018, 0.008, 0.004, 2).applyMatrix4(M(-0.023, 0.061, side * 0.026)));
      emissive.push(roundedBox(0.016, 0.018, 0.008, 0.004, 2).applyMatrix4(M(0.008, 0.061, side * 0.026)));
    }
  }
  const paintedMesh = new THREE.Mesh(mergeColored(painted), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.08, envMapIntensity: 0.9 }));
  paintedMesh.castShadow = true;
  paintedMesh.receiveShadow = true;
  group.add(paintedMesh);
  if (emissive.length) {
    const emMesh = new THREE.Mesh(mergePlain(emissive), new THREE.MeshStandardMaterial({ color: 0x3a220d, emissive: 0xffc27a, emissiveIntensity: 3.2, roughness: 0.4 }));
    group.add(emMesh);
  }
  // Snow caught on the wheels' side is handled by the painted roof cap.
  return group;
}

/* --------------------------------------------------------------- builder */

export interface VillageOptions {
  smokePuffs?: number;
}

export interface Village {
  group: THREE.Group;
  cloudMaterial: THREE.MeshStandardMaterial;
  update: (dt: number, time: number, shakeEnergy: number) => void;
  counts: { pines: number; houses: number; snowParts: number };
}

export function buildVillage(mats: Materials, options: VillageOptions = {}): Village {
  const group = new THREE.Group();
  group.name = 'villaggio-sotto-il-vetro';
  const rng = makeRng(0x51e4);

  group.add(buildTerrain(mats));

  const batches: Batches = { painted: [], snow: [], metal: [], windows: [], clock: [], bulbs: [] };

  // Frozen pond with a snow bank.
  {
    const [px, pz] = POND_CENTER;
    const pondBase = SHELF_Y + terrainHeight(px, pz) + 0.006;
    const pondGeo = new THREE.CircleGeometry(1, 48);
    pondGeo.rotateX(-Math.PI / 2);
    pondGeo.scale(POND_RX, 1, POND_RZ);
    const pond = new THREE.Mesh(pondGeo, mats.ice);
    pond.position.set(px, pondBase + 0.003, pz);
    pond.receiveShadow = true;
    pond.name = 'laghetto-ghiacciato';
    group.add(pond);
    const bankGeo = new THREE.TorusGeometry(1, 0.055, 6, 44);
    bankGeo.rotateX(Math.PI / 2);
    bankGeo.scale(POND_RX + 0.02, 1, POND_RZ + 0.018);
    paint(bankGeo, SNOW_BLUE);
    const bank = new THREE.Mesh(bankGeo, mats.snow);
    bank.position.set(px, pondBase + 0.01, pz);
    bank.receiveShadow = true;
    bank.castShadow = true;
    group.add(bank);
  }

  // Footpath from the village square down to the pond.
  {
    const ctrl: Array<[number, number]> = [
      [0.1, 0.42],
      [0.22, 0.48],
      [0.2, 0.6],
      [0.05, 0.68],
      [-0.14, 0.66],
      [-0.29, 0.56],
      [-0.36, 0.47],
    ];
    const pts = ctrl.map(([x, z]) => {
      const p = terrainPoint(x, z, 0.014);
      return [p.x, p.y, p.z] as [number, number, number];
    });
    const ribbon = ribbonGeometry(pts, 0.09);
    put(batches.painted, ribbon, 0xa98561, M(0, 0, 0));
  }

  // --- Village: 4 chalets around a square, clock tower behind, snowman.
  const houses: HouseSpec[] = [
    { x: -0.04, z: 0.42, ry: 0.32, scale: 1.12, wall: 0xe7d6b6, roof: 0x8c3b2c },
    { x: 0.29, z: 0.44, ry: -0.24, scale: 1.08, wall: 0xdab27f, roof: 0x6d3027 },
    { x: 0.43, z: 0.17, ry: -0.72, scale: 0.98, wall: 0xf0e4cc, roof: 0x7b3a2e },
    { x: 0.16, z: 0.61, ry: 0.06, scale: 0.94, wall: 0xe2cda6, roof: 0x87412f },
  ];
  for (const spec of houses) addHouse(batches, spec, () => undefined);
  addTower(batches, 0.065, 0.215, 1.12);

  // Snowman.
  {
    const sx = 0.38;
    const sz = 0.63;
    const sy = SHELF_Y + terrainHeight(sx, sz) - 0.002;
    const base = M(sx, sy, sz, -0.35);
    put(batches.snow, new THREE.SphereGeometry(0.062, 16, 12), SNOW_WHITE, base.clone().multiply(M(0, 0.055, 0, 0, 0, 0, 1, 0.92, 1)));
    put(batches.snow, new THREE.SphereGeometry(0.045, 16, 12), SNOW_WHITE, base.clone().multiply(M(0, 0.14, 0)));
    put(batches.snow, new THREE.SphereGeometry(0.033, 16, 12), SNOW_WHITE, base.clone().multiply(M(0, 0.2, 0)));
    for (const ex of [-0.011, 0.011]) {
      put(batches.painted, new THREE.SphereGeometry(0.0045, 6, 5), 0x16181e, base.clone().multiply(M(ex, 0.21, 0.028)));
    }
    const nose = new THREE.ConeGeometry(0.009, 0.038, 6);
    nose.rotateX(Math.PI / 2);
    put(batches.painted, nose, 0xe07a2c, base.clone().multiply(M(0, 0.2, 0.049)));
    for (const by of [0.152, 0.128, 0.104]) {
      put(batches.painted, new THREE.SphereGeometry(0.005, 6, 5), 0x1b1c22, base.clone().multiply(M(0, by, 0.045)));
    }
    const scarf = new THREE.TorusGeometry(0.03, 0.009, 6, 16);
    scarf.rotateX(Math.PI / 2);
    put(batches.painted, scarf, 0xb1322d, base.clone().multiply(M(0, 0.174, 0)));
    put(batches.painted, roundedBox(0.012, 0.055, 0.012, 0.004, 2), 0xb1322d, base.clone().multiply(M(0.028, 0.148, 0.02, 0, 0, -0.15)));
    put(batches.painted, new THREE.CylinderGeometry(0.024, 0.024, 0.032, 12), 0x20232c, base.clone().multiply(M(0, 0.246, 0)));
    put(batches.painted, new THREE.CylinderGeometry(0.038, 0.038, 0.007, 14), 0x20232c, base.clone().multiply(M(0, 0.228, 0)));
    for (const side of [-1, 1]) {
      put(batches.painted, new THREE.CylinderGeometry(0.0035, 0.003, 0.075, 5), 0x4a3323, base.clone().multiply(M(side * 0.066, 0.145, 0, 0, 0, side * 1.05)));
    }
  }

  // --- Pine forest (one InstancedMesh).
  const pineGeo = makePineGeometry();
  const pineCount = 44;
  const pineMatrices: THREE.Matrix4[] = [];
  let guard = 0;
  while (pineMatrices.length < pineCount && guard++ < 900) {
    const a = rng() * TAU;
    const r = Math.sqrt(rng()) * 0.73;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r - 0.05;
    if (Math.hypot(x - 0.14, z - 0.32) < 0.5) continue;
    if (Math.hypot(x - 0.065, z - 0.215) < 0.24) continue;
    const pd = Math.hypot((x + 0.42) / 0.225, (z - 0.33) / 0.17);
    if (pd < 1.65) continue;
    if (z > 0.42 && Math.abs(x - 0.16) < 0.35) continue;
    const h = terrainHeight(x, z);
    if (h > 0.83) continue;
    const scale = rng.range(0.68, 1.28);
    const rot = rng() * TAU;
    pineMatrices.push(M(x, SHELF_Y + h - 0.004, z, rot, 0, 0, scale, scale, scale));
  }
  const pines = new THREE.InstancedMesh(pineGeo, mats.painted, pineMatrices.length);
  pines.name = 'pineta';
  pineMatrices.forEach((m, i) => pines.setMatrixAt(i, m));
  pines.instanceMatrix.needsUpdate = true;
  pines.castShadow = true;
  pines.receiveShadow = true;
  pines.frustumCulled = false;
  group.add(pines);

  // --- Snow drifts + rocks.
  for (let i = 0; i < 9; i++) {
    const a = rng() * TAU;
    const r = rng.range(0.2, 0.72);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r - 0.02;
    if (Math.hypot(x - 0.14, z - 0.32) < 0.44) continue;
    const pd = Math.hypot((x + 0.42) / 0.225, (z - 0.33) / 0.17);
    if (pd < 1.4) continue;
    const y = SHELF_Y + terrainHeight(x, z);
    const rr = rng.range(0.055, 0.115);
    const drift = new THREE.SphereGeometry(1, 14, 10);
    put(
      batches.snow,
      drift,
      SNOW_WHITE,
      M(x, y + rr * 0.05, z, rng() * TAU, 0, 0, rr * 1.5, rr * 0.42, rr * 1.05),
    );
  }
  for (let i = 0; i < 10; i++) {
    const a = rng() * TAU;
    const r = rng.range(0.26, 0.7);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r - 0.06;
    if (Math.hypot(x - 0.14, z - 0.32) < 0.42) continue;
    const y = SHELF_Y + terrainHeight(x, z);
    const rr = rng.range(0.018, 0.04);
    const rock = loopSubdivide(new THREE.IcosahedronGeometry(rr, 0), 1);
    put(batches.painted, rock, 0x4e5668, M(x, y + rr * 0.35, z, rng() * TAU, 0, 0, 1, 0.72, 0.9));
  }

  // --- Lamp posts.
  const lampPositions: Array<[number, number]> = [
    [0.06, 0.32],
    [0.27, 0.49],
    [0.19, 0.66],
    [-0.12, 0.52],
    [0.39, 0.4],
  ];
  for (const [lx, lz] of lampPositions) {
    const y = SHELF_Y + terrainHeight(lx, lz);
    put(batches.metal, new THREE.CylinderGeometry(0.0045, 0.006, 0.145, 6), 0x2b2f3a, M(lx, y + 0.0725, lz));
    put(batches.metal, new THREE.CylinderGeometry(0.011, 0.013, 0.016, 8), 0x2b2f3a, M(lx, y + 0.008, lz));
    put(batches.metal, roundedBox(0.038, 0.006, 0.006, 0.002, 1), 0x2b2f3a, M(lx + 0.016, y + 0.14, lz));
    put(batches.metal, new THREE.ConeGeometry(0.016, 0.018, 8), 0x2b2f3a, M(lx + 0.033, y + 0.158, lz));
    batches.bulbs.push(new THREE.SphereGeometry(0.0115, 10, 8).applyMatrix4(M(lx + 0.033, y + 0.14, lz)));
  }

  // --- Railway track and the little train.
  const railPoints: THREE.Vector3[] = [];
  const trackRx = 0.85;
  const trackRz = 0.815;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    const x = Math.cos(a) * trackRx;
    const z = Math.sin(a) * trackRz;
    railPoints.push(new THREE.Vector3(x, SHELF_Y + terrainHeight(x, z) + 0.058, z));
  }
  const trackCurve = buildTrack(railPoints, batches);
  const trackLength = trackCurve.getLength();

  // Static meshes from the batches.
  const addBatch = (name: string, parts: ColoredPart[], material: THREE.Material) => {
    if (!parts.length) return;
    const mesh = new THREE.Mesh(mergeColored(parts), material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  addBatch('case-e-tetti', batches.painted, mats.painted);
  addBatch('neve-accumulata', batches.snow, mats.snow);
  addBatch('ferro-e-ottone', batches.metal, mats.metal);
  if (batches.windows.length) {
    const windows = new THREE.Mesh(mergePlain(batches.windows), mats.windows);
    windows.name = 'finestre-accese';
    group.add(windows);
  }
  if (batches.clock.length) {
    const clocks = new THREE.Mesh(mergePlain(batches.clock), mats.clockFace);
    clocks.name = 'quadranti';
    group.add(clocks);
  }
  if (batches.bulbs.length) {
    const bulbs = new THREE.Mesh(mergePlain(batches.bulbs), mats.bulbs);
    bulbs.name = 'lampioni';
    group.add(bulbs);
  }

  // Train cars.
  const trainGroup = new THREE.Group();
  trainGroup.name = 'trenino';
  const cars: TrainCar[] = [
    { group: buildTrainCar('loco'), offset: 0 },
    { group: buildTrainCar('carriageA'), offset: 0.15 },
    { group: buildTrainCar('carriageB'), offset: 0.28 },
  ];
  for (const car of cars) trainGroup.add(car.group);
  group.add(trainGroup);

  const smokeCount = Math.max(0, options.smokePuffs ?? 6);
  const puffs: TrainRig['puffs'] = [];
  for (let i = 0; i < smokeCount; i++) {
    const mat = mats.smoke.clone();
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 5), mat);
    mesh.visible = false;
    mesh.renderOrder = 7;
    group.add(mesh);
    puffs.push({ mesh, mat, seed: i * 1.37 });
  }

  // --- Storm clouds near the top inside the glass.
  const cloudGroup = new THREE.Group();
  cloudGroup.name = 'nuvole-temporalesche';
  const cloudSpecs: Array<[number, number, number, number, number, number]> = [
    [-0.24, 3.17, -0.08, 0.26, 0.14, 0.21],
    [0.02, 3.25, -0.17, 0.29, 0.17, 0.24],
    [0.25, 3.16, -0.05, 0.24, 0.13, 0.2],
    [-0.05, 3.28, 0.05, 0.24, 0.14, 0.2],
    [0.17, 3.26, 0.07, 0.2, 0.12, 0.18],
    [-0.4, 3.17, 0.0, 0.18, 0.11, 0.17],
  ];
  for (const [cx, cy, cz, sx, sy, sz] of cloudSpecs) {
    const geo = loopSubdivide(new THREE.IcosahedronGeometry(1, 2), 1);
    const blob = new THREE.Mesh(geo, mats.cloud);
    blob.position.set(cx, cy, cz);
    blob.scale.set(sx, sy, sz);
    blob.rotation.set(0.2, cx * 2.1, 0.1);
    blob.castShadow = false;
    cloudGroup.add(blob);
  }
  group.add(cloudGroup);

  // Total scene triangle count for QA.
  let triangles = 0;
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const geo = mesh.geometry;
    const count = geo.index ? geo.index.count : geo.getAttribute('position')?.count ?? 0;
    const instances = (mesh as THREE.InstancedMesh).isInstancedMesh
      ? (mesh as THREE.InstancedMesh).count
      : 1;
    triangles += (count / 3) * instances;
  });

  const chimneyLocal = new THREE.Vector3(0.052, 0.14, 0);
  const chimneyWorld = new THREE.Vector3();

  const update = (dt: number, time: number, shakeEnergy: number) => {
    // Train loops around the village.
    const speed = 0.115 + shakeEnergy * 0.02;
    const u0 = (time * speed) / trackLength;
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i]!;
      const u = (((u0 - car.offset / trackLength) % 1) + 1) % 1;
      const p = trackCurve.getPointAt(u);
      const t = trackCurve.getTangentAt(u);
      car.group.position.set(p.x, p.y + 0.004, p.z);
      car.group.rotation.y = Math.atan2(-t.z, t.x);
    }
    const loco = cars[0]!.group;
    loco.updateMatrixWorld();
    chimneyWorld.copy(chimneyLocal).applyMatrix4(loco.matrixWorld);
    const dir = loco.rotation.y;
    const backX = -Math.cos(dir);
    const backZ = Math.sin(dir);
    for (const puff of puffs) {
      const age = (time * 0.42 + puff.seed) % 1;
      const spread = 0.016 + age * 0.07;
      puff.mesh.visible = age < 0.94;
      puff.mesh.position.set(
        chimneyWorld.x + backX * age * 0.11 + Math.sin(time * 1.7 + puff.seed * 9) * 0.012 * age,
        chimneyWorld.y + age * 0.17,
        chimneyWorld.z + backZ * age * 0.11 + Math.cos(time * 1.5 + puff.seed * 7) * 0.012 * age,
      );
      puff.mesh.scale.setScalar(0.55 + age * 2.2);
      puff.mat.opacity = Math.pow(1 - age, 1.4) * 0.38 * Math.min(1, age / 0.06);
    }

    // Cloud drift + gentle wobble.
    cloudGroup.rotation.y = Math.sin(time * 0.18) * 0.12;
    cloudGroup.position.y = Math.sin(time * 0.7) * 0.012;
    for (let i = 0; i < cloudGroup.children.length; i++) {
      const blob = cloudGroup.children[i]!;
      blob.rotation.y += dt * (0.06 + i * 0.008);
    }

    // Warm light flicker of windows, clock and street lamps.
    mats.windows.emissiveIntensity = 1.55 + 0.14 * Math.sin(time * 3.1) + 0.05 * Math.sin(time * 9.3);
    mats.bulbs.emissiveIntensity = 2.05 + 0.18 * Math.sin(time * 2.4 + 0.8);
    mats.clockFace.emissiveIntensity = 0.9 + 0.07 * Math.sin(time * 1.3);
  };

  return {
    group,
    cloudMaterial: mats.cloud,
    update,
    counts: { pines: pineMatrices.length, houses: houses.length, snowParts: batches.snow.length },
  };
}
