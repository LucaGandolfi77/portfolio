import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeRng, type Rng } from '../core/rng';

export type Vec3 = [number, number, number];

export interface BoltShape {
  main: Vec3[];
  branches: Vec3[][];
}

export interface BoltOptions {
  displacement?: number;
  detail?: number;
  branchCount?: number;
  branchLength?: [number, number];
  center?: Vec3;
  radius?: number;
  rng?: Rng;
}

function insideSphere(p: Vec3, center: Vec3, radius: number): Vec3 {
  const dx = p[0] - center[0];
  const dy = p[1] - center[1];
  const dz = p[2] - center[2];
  const d = Math.hypot(dx, dy, dz);
  if (d <= radius || d < 1e-6) return p;
  const k = radius / d;
  return [center[0] + dx * k, center[1] + dy * k, center[2] + dz * k];
}

/** Jagged polyline from a to b via recursive midpoint displacement. */
function jaggedPath(
  a: Vec3,
  b: Vec3,
  detail: number,
  amplitude: number,
  rng: Rng,
  clamp?: { center: Vec3; radius: number },
): Vec3[] {
  let pts: Vec3[] = [a, b];
  let amp = amplitude;
  for (let d = 0; d < detail; d++) {
    const next: Vec3[] = [pts[0]!];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i]!;
      const p1 = pts[i + 1]!;
      const mx = (p0[0] + p1[0]) * 0.5;
      const my = (p0[1] + p1[1]) * 0.5;
      const mz = (p0[2] + p1[2]) * 0.5;
      let cand: Vec3 = [
        mx + rng.gauss() * amp,
        my + rng.gauss() * amp,
        mz + rng.gauss() * amp,
      ];
      if (clamp) cand = insideSphere(cand, clamp.center, clamp.radius);
      next.push(cand, p1);
    }
    pts = next;
    amp *= 0.56;
  }
  return pts;
}

/**
 * Procedural lightning bolt: a jagged main channel plus side branches,
 * deterministic for a given seed and clamped inside the globe sphere.
 */
export function generateBolt(seed: number, start: Vec3, end: Vec3, options: BoltOptions = {}): BoltShape {
  const rng = options.rng ?? makeRng(seed);
  const detail = options.detail ?? 4;
  const displacement = options.displacement ?? 0.11;
  const clamp = options.center && options.radius
    ? { center: options.center, radius: options.radius }
    : undefined;
  const main = jaggedPath(start, end, detail, displacement, rng, clamp);

  const branches: Vec3[][] = [];
  const branchCount = options.branchCount ?? 2 + Math.floor(rng() * 2);
  const [minLen, maxLen] = options.branchLength ?? [0.12, 0.3];
  for (let b = 0; b < branchCount; b++) {
    const at = 1 + Math.floor(rng() * Math.max(1, main.length - 3));
    const from = main[Math.min(main.length - 2, at)]!;
    const prev = main[Math.max(0, at - 1)]!;
    const dx = from[0] - prev[0];
    const dy = from[1] - prev[1];
    const dz = from[2] - prev[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const side = rng.sign();
    const length = minLen + rng() * (maxLen - minLen);
    let to: Vec3 = [
      from[0] + (dx / len) * length * 0.55 + side * rng.range(0.06, 0.22) * length,
      from[1] - length * rng.range(0.15, 0.55),
      from[2] + (dz / len) * length * 0.55 + rng.gauss() * 0.2 * length,
    ];
    if (clamp) to = insideSphere(to, clamp.center, clamp.radius);
    branches.push(jaggedPath(from, to, 2, displacement * 0.6, rng, clamp));
  }
  return { main, branches };
}

/** Strobing brightness envelope of a strike (0..1) used by lights, bloom, cloud and audio. */
export function boltEnergy(age: number, dur = 0.42): number {
  if (age <= 0 || age >= dur) return 0;
  const t = age / dur;
  const pulses: Array<[number, number, number]> = [
    [0.1, 0.055, 0.55],
    [0.32, 0.085, 1],
    [0.62, 0.1, 0.42],
  ];
  let e = 0;
  for (const [center, width, amp] of pulses) {
    const x = (t - center) / width;
    e = Math.max(e, amp * Math.exp(-x * x));
  }
  return Math.max(0, Math.min(1, e));
}

function pathToVector(points: Vec3[]): THREE.Vector3[] {
  return points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
}

export interface LightningOptions {
  center?: Vec3;
  radius?: number;
  targets?: Vec3[];
  onStrike?: (manual: boolean) => void;
}

/**
 * Visible storm inside the glass: emissive tube + hot core lines, a cold
 * point light that flashes, cloud under-lighting and automatic strikes.
 */
export class LightningSystem {
  readonly group = new THREE.Group();
  readonly light: THREE.PointLight;
  private readonly coreMat: THREE.LineBasicMaterial;
  private readonly glowMat: THREE.MeshBasicMaterial;
  private readonly core: THREE.LineSegments;
  private readonly glow: THREE.Mesh;
  private readonly rng = makeRng(0xb017);
  private readonly center: Vec3;
  private readonly radius: number;
  private readonly targets: Vec3[];
  private readonly onStrike?: (manual: boolean) => void;
  private bolt: BoltShape | null = null;
  private age = 0;
  private dur = 0;
  private nextIn = 3.2;
  private seed = 1;
  strikes = 0;
  private cloudMat: THREE.MeshStandardMaterial | null = null;

  constructor(parent: THREE.Object3D, options: LightningOptions = {}) {
    this.group.name = 'fulmini';
    this.center = options.center ?? [0, 2.28, 0];
    this.radius = options.radius ?? 1.34;
    this.targets = options.targets ?? [
      [-0.34, 2.16, -0.34],
      [0.08, 1.96, 0.1],
      [0.32, 1.42, 0.36],
      [-0.52, 1.58, 0.18],
    ];
    this.onStrike = options.onStrike;

    this.coreMat = new THREE.LineBasicMaterial({
      color: 0xf4f9ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.glowMat = new THREE.MeshBasicMaterial({
      color: 0x9ccaff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.core = new THREE.LineSegments(new THREE.BufferGeometry(), this.coreMat);
    this.core.frustumCulled = false;
    this.core.renderOrder = 9;
    this.glow = new THREE.Mesh(new THREE.BufferGeometry(), this.glowMat);
    this.glow.frustumCulled = false;
    this.glow.renderOrder = 8;
    this.core.visible = false;
    this.glow.visible = false;
    this.light = new THREE.PointLight(0xbfdcff, 0, 4.8, 1.8);
    this.light.position.set(0, 2.8, 0);
    this.group.add(this.core, this.glow, this.light);
    parent.add(this.group);
  }

  attachCloud(material: THREE.MeshStandardMaterial): void {
    this.cloudMat = material;
  }

  private buildMesh(shape: BoltShape): void {
    const lines: number[] = [];
    const tubes: THREE.BufferGeometry[] = [];
    const addPath = (points: Vec3[], radius: number) => {
      for (let i = 0; i < points.length - 1; i++) {
        const a = points[i]!;
        const b = points[i + 1]!;
        lines.push(a[0], a[1], a[2], b[0], b[1], b[2]);
      }
      if (points.length >= 2) {
        const curve = new THREE.CatmullRomCurve3(pathToVector(points), false, 'catmullrom', 0.15);
        const tube = new THREE.TubeGeometry(curve, Math.max(6, points.length * 2), radius, 5, false);
        tubes.push(tube);
      }
    };
    addPath(shape.main, 0.015);
    for (const branch of shape.branches) addPath(branch, 0.008);

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
    this.core.geometry.dispose();
    this.core.geometry = lineGeo;
    this.coreMat.needsUpdate = true;

    const merged = tubes.length ? mergeGeometries(tubes, false) : new THREE.BufferGeometry();
    for (const t of tubes) t.dispose();
    this.glow.geometry.dispose();
    this.glow.geometry = merged ?? new THREE.BufferGeometry();
    this.glowMat.needsUpdate = true;
  }

  /** Triggers an immediate strike (manual or automatic). */
  strike(manual = true): void {
    const rng = makeRng((this.seed++ * 2654435761) >>> 0);
    const start: Vec3 = [
      rng.range(-0.26, 0.26),
      rng.range(3.12, 3.4),
      rng.range(-0.22, 0.12),
    ];
    const target = this.targets[Math.floor(this.rng() * this.targets.length)]!;
    const end: Vec3 = [
      target[0] + rng.range(-0.08, 0.08),
      target[1] + rng.range(-0.05, 0.05),
      target[2] + rng.range(-0.08, 0.08),
    ];
    this.bolt = generateBolt(1000 + this.seed, start, end, {
      center: this.center,
      radius: this.radius,
      displacement: 0.098,
    });
    this.buildMesh(this.bolt);
    this.age = 0;
    this.dur = 0.42 + rng() * 0.12;
    this.strikes++;
    this.nextIn = 4.8 + rng() * 4.4;
    this.light.position.set(
      (start[0] + end[0]) * 0.5,
      (start[1] + end[1]) * 0.55,
      (start[2] + end[2]) * 0.5,
    );
    this.onStrike?.(manual);
  }

  update(dt: number): number {
    let energy = 0;
    if (this.bolt) {
      this.age += dt;
      energy = boltEnergy(this.age, this.dur);
      if (this.age >= this.dur) {
        this.bolt = null;
        this.core.visible = false;
        this.glow.visible = false;
      } else {
        const visible = energy > 0.012;
        this.core.visible = visible;
        this.glow.visible = visible;
        this.coreMat.opacity = Math.min(1, energy * 1.2);
        this.glowMat.opacity = energy * (0.8 + 0.08 * Math.sin(this.age * 90));
        this.glowMat.color.setRGB(0.55 + energy * 0.4, 0.74 + energy * 0.22, 1);
      }
    }
    this.nextIn -= dt;
    if (this.nextIn <= 0) {
      this.strike(false);
    }
    this.light.intensity = energy * 7.5;
    if (this.cloudMat) {
      this.cloudMat.emissiveIntensity = 0.07 + energy * 1.5;
    }
    return energy;
  }

  dispose(): void {
    this.core.geometry.dispose();
    this.glow.geometry.dispose();
    this.coreMat.dispose();
    this.glowMat.dispose();
    this.light.dispose();
  }
}
