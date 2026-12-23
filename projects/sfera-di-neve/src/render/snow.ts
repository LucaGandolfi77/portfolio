import * as THREE from 'three';
import { makeRng, TAU, clamp } from '../core/rng';

export type Vec3Tuple = [number, number, number];

export interface SnowStats {
  count: number;
  meanSpeed: number;
  minY: number;
  maxY: number;
  maxRadius: number;
  energy: number;
}

/**
 * Pure snow simulation inside a sphere. Kept independent from Three.js so
 * the physics, containment and shake behaviour can be unit tested in Node.
 */
export class SnowSim {
  readonly count: number;
  readonly positions: Float32Array;
  readonly velocities: Float32Array;
  readonly phases: Float32Array;
  readonly sizes: Float32Array;
  readonly center: Vec3Tuple;
  readonly radius: number;
  readonly floorY: number;
  private readonly rng: ReturnType<typeof makeRng>;
  energy = 0;

  constructor(
    count: number,
    seed = 1234,
    center: Vec3Tuple = [0, 2.28, 0],
    radius = 1.34,
    floorY = 1.16,
  ) {
    this.count = Math.max(1, Math.floor(count));
    this.center = center;
    this.radius = radius;
    this.floorY = floorY;
    this.rng = makeRng(seed);
    this.positions = new Float32Array(this.count * 3);
    this.velocities = new Float32Array(this.count * 3);
    this.phases = new Float32Array(this.count);
    this.sizes = new Float32Array(this.count);
    for (let i = 0; i < this.count; i++) {
      this.phases[i] = this.rng();
      this.sizes[i] = 1.3 + Math.pow(this.rng(), 1.8) * 2.9;
      this.spawnInSphere(i, true);
    }
  }

  private spawnInSphere(i: number, anyHeight: boolean): void {
    const [cx, cy, cz] = this.center;
    for (let attempt = 0; attempt < 24; attempt++) {
      const u = this.rng() * 2 - 1;
      const a = this.rng() * TAU;
      const r = Math.cbrt(this.rng()) * this.radius * 0.9;
      const s = Math.sqrt(Math.max(0, 1 - u * u));
      const x = cx + Math.cos(a) * s * r;
      const y = cy + u * r;
      const z = cz + Math.sin(a) * s * r;
      if (y < this.floorY + 0.03) continue;
      if (!anyHeight && y < cy - 0.25) continue;
      this.positions[i * 3] = x;
      this.positions[i * 3 + 1] = y;
      this.positions[i * 3 + 2] = z;
      this.velocities[i * 3] = 0;
      this.velocities[i * 3 + 1] = -0.1;
      this.velocities[i * 3 + 2] = 0;
      return;
    }
    this.positions[i * 3] = cx + this.rng.range(-0.3, 0.3);
    this.positions[i * 3 + 1] = cy + this.rng.range(0.3, 0.8);
    this.positions[i * 3 + 2] = cz + this.rng.range(-0.3, 0.3);
  }

  /** Scuote la sfera: sveglia la neve sul fondo e dà un impulso vorticoso. */
  impulse(strength = 1): void {
    const s = clamp(strength, 0, 1.6);
    this.energy = Math.min(1.6, Math.max(this.energy, s));
    const [cx, , cz] = this.center;
    for (let i = 0; i < this.count; i++) {
      const x = this.positions[i * 3]!;
      const z = this.positions[i * 3 + 2]!;
      const dx = x - cx;
      const dz = z - cz;
      const swirl = 2.9 * s;
      this.velocities[i * 3] += -dz * swirl + this.rng.range(-0.9, 0.9) * s;
      this.velocities[i * 3 + 1] += this.rng.range(0.7, 2.4) * s;
      this.velocities[i * 3 + 2] += dx * swirl + this.rng.range(-0.9, 0.9) * s;
    }
  }

  step(dt: number, time: number): void {
    const safeDt = Math.min(0.05, Math.max(0, dt));
    if (safeDt <= 0) return;
    const [cx, cy, cz] = this.center;
    const R = this.radius * 0.94;
    this.energy = Math.max(0, this.energy - safeDt * 0.82);
    const energy = this.energy;
    const swirl = 0.62 + energy * 2.6;
    const react = 1.5 + energy * 2.4;

    for (let i = 0; i < this.count; i++) {
      const k = i * 3;
      let x = this.positions[k]!;
      let y = this.positions[k + 1]!;
      let z = this.positions[k + 2]!;
      const phase = this.phases[i]!;

      const dx = x - cx;
      const dz = z - cz;
      const fall = 0.2 + phase * 0.24;
      const windX = -dz * swirl;
      const windZ = dx * swirl;
      const turbX = Math.sin(time * 1.7 + phase * 17 + y * 2.3) * (0.42 + energy * 1.5);
      const turbZ = Math.cos(time * 1.3 + phase * 29 + y * 1.9) * (0.42 + energy * 1.5);
      const turbY = Math.sin(time * 2.1 + phase * 11) * (0.22 + energy * 1.4);

      let vx = this.velocities[k]!;
      let vy = this.velocities[k + 1]!;
      let vz = this.velocities[k + 2]!;
      vx += (windX + turbX - vx) * react * safeDt;
      vz += (windZ + turbZ - vz) * react * safeDt;
      vy += (-fall - vy) * (1.1 + energy) * safeDt + turbY * safeDt;

      const drag = Math.exp(-0.55 * safeDt);
      vx *= drag;
      vy *= drag;
      vz *= drag;

      x += vx * safeDt;
      y += vy * safeDt;
      z += vz * safeDt;

      // Contenimento nella sfera di vetro.
      const rx = x - cx;
      const ry = y - cy;
      const rz = z - cz;
      const dist = Math.hypot(rx, ry, rz);
      if (dist > R) {
        const nx = rx / dist;
        const ny = ry / dist;
        const nz = rz / dist;
        x = cx + nx * R;
        y = cy + ny * R;
        z = cz + nz * R;
        const vn = vx * nx + vy * ny + vz * nz;
        if (vn > 0) {
          vx -= nx * vn * 1.55;
          vy -= ny * vn * 1.55;
          vz -= nz * vn * 1.55;
        }
      }

      // Fondo innevato: con la sfera ferma il fiocco rinasce in alto;
      // scuotendo, la neve posata torna a vorticare dal basso.
      if (y < this.floorY) {
        if (energy > 0.22 && this.rng() < 0.74) {
          y = this.floorY + 0.02;
          vx += -dz * 1.8 * energy + this.rng.range(-0.6, 0.6);
          vy = 0.9 + this.rng() * 1.7 * energy;
          vz += dx * 1.8 * energy + this.rng.range(-0.6, 0.6);
        } else {
          this.spawnInSphere(i, true);
          const n = this.positions[i * 3 + 1]!;
          if (n < this.floorY + 0.08) {
            this.positions[i * 3 + 1] = cy + this.rng.range(0.2, 0.95);
          }
          x = this.positions[i * 3]!;
          y = this.positions[i * 3 + 1]!;
          z = this.positions[i * 3 + 2]!;
          vx = this.rng.range(-0.15, 0.15);
          vy = -this.rng.range(0.05, 0.2);
          vz = this.rng.range(-0.15, 0.15);
        }
      }

      this.positions[k] = x;
      this.positions[k + 1] = y;
      this.positions[k + 2] = z;
      this.velocities[k] = vx;
      this.velocities[k + 1] = vy;
      this.velocities[k + 2] = vz;
    }
  }

  stats(): SnowStats {
    const [cx, cy, cz] = this.center;
    let speed = 0;
    let minY = Infinity;
    let maxY = -Infinity;
    let maxR = 0;
    for (let i = 0; i < this.count; i++) {
      const k = i * 3;
      const vx = this.velocities[k]!;
      const vy = this.velocities[k + 1]!;
      const vz = this.velocities[k + 2]!;
      speed += Math.hypot(vx, vy, vz);
      const x = this.positions[k]!;
      const y = this.positions[k + 1]!;
      const z = this.positions[k + 2]!;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      const r = Math.hypot(x - cx, y - cy, z - cz);
      if (r > maxR) maxR = r;
    }
    return {
      count: this.count,
      meanSpeed: speed / this.count,
      minY,
      maxY,
      maxRadius: maxR,
      energy: this.energy,
    };
  }
}

const VERTEX = /* glsl */ `
attribute float aSize;
attribute float aPhase;
uniform float uPixelRatio;
uniform float uSize;
uniform float uTime;
varying float vTwinkle;
varying float vPhase;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float tw = 0.78 + 0.22 * sin(uTime * 2.6 + aPhase * 6.2831);
  vTwinkle = tw;
  vPhase = aPhase;
  gl_PointSize = aSize * uSize * uPixelRatio * tw * (6.0 / max(0.8, -mv.z));
}
`;

const FRAGMENT = /* glsl */ `
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uOpacity;
varying float vTwinkle;
varying float vPhase;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  float alpha = smoothstep(0.5, 0.1, d);
  float core = smoothstep(0.24, 0.0, d);
  vec3 col = mix(uColorA, uColorB, vPhase) + core * 0.32;
  gl_FragColor = vec4(col, alpha * uOpacity * vTwinkle);
}
`;

/** Three.js renderer for the snow simulation: one Points draw call. */
export class SnowSystem {
  readonly group = new THREE.Group();
  readonly material: THREE.ShaderMaterial;
  private points: THREE.Points;
  private geometry: THREE.BufferGeometry;
  sim: SnowSim;

  constructor(count: number, seed = 1234) {
    this.group.name = 'neve';
    this.sim = new SnowSim(count, seed);
    this.geometry = this.buildGeometry();
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uSize: { value: 2.35 },
        uTime: { value: 0 },
        uOpacity: { value: 0.94 },
        uColorA: { value: new THREE.Color(0xf4f9ff) },
        uColorB: { value: new THREE.Color(0xcfe4ff) },
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.NormalBlending,
    });
    this.points = new THREE.Points(this.geometry, this.material);
    this.points.name = 'fiocchi-di-neve';
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    this.group.add(this.points);
  }

  private buildGeometry(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.sim.positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.sim.sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(this.sim.phases, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.28, 0), 1.5);
    return geo;
  }

  setCount(count: number): void {
    if (count === this.sim.count) return;
    this.sim = new SnowSim(count, 4321 + count);
    this.points.geometry.dispose();
    this.geometry = this.buildGeometry();
    this.points.geometry = this.geometry;
  }

  setPixelRatio(pr: number): void {
    this.material.uniforms.uPixelRatio!.value = pr;
  }

  impulse(strength = 1): void {
    this.sim.impulse(strength);
  }

  update(dt: number, time: number): void {
    this.sim.step(dt, time);
    this.material.uniforms.uTime!.value = time;
    (this.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.points.geometry = this.geometry;
  }
}
