// All projectiles and effects come from fixed pools: nothing is allocated while a battle runs.
import * as THREE from 'three';
import type { World } from '../sim/world.ts';

/** One draw call of soft round particles, recycled in a ring. */
class Particles {
  readonly points: THREE.Points;
  private readonly size: number;
  private next = 0;
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly look: Float32Array;   // point size, alpha
  private readonly data: Float32Array;   // vx, vy, vz, age, life, size0, size1, gravity, alpha0
  private readonly material: THREE.ShaderMaterial;

  constructor(count: number, additive: boolean) {
    this.size = count;
    this.pos = new Float32Array(count * 3);
    this.col = new Float32Array(count * 3);
    this.look = new Float32Array(count * 2);
    this.data = new Float32Array(count * 9);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aLook', new THREE.BufferAttribute(this.look, 2).setUsage(THREE.DynamicDrawUsage));
    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uScale: { value: 600 } },
      vertexShader: /* glsl */ `
        uniform float uScale;
        attribute vec3 aColor;
        attribute vec2 aLook;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = min(aLook.x * uScale / max(1.0, -mv.z), 256.0);
          vColor = aColor;
          vAlpha = aLook.y;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = smoothstep(1.0, 0.25, d) * vAlpha;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vColor, a);
        }`,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 4 : 3;
  }

  setScale(pixels: number): void {
    this.material.uniforms.uScale.value = pixels;
  }

  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size0: number, size1: number, color: THREE.Color, alpha = 1, gravity = 0): void {
    const i = this.next;
    this.next = (this.next + 1) % this.size;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.col[i * 3] = color.r; this.col[i * 3 + 1] = color.g; this.col[i * 3 + 2] = color.b;
    const d = i * 9;
    const a = this.data;
    a[d] = vx; a[d + 1] = vy; a[d + 2] = vz; a[d + 3] = 0; a[d + 4] = life;
    a[d + 5] = size0; a[d + 6] = size1; a[d + 7] = gravity; a[d + 8] = alpha;
  }

  update(dt: number): void {
    const a = this.data;
    for (let i = 0; i < this.size; i++) {
      const d = i * 9;
      if (a[d + 3] >= a[d + 4]) {
        this.look[i * 2 + 1] = 0;
        this.look[i * 2] = 0;
        continue;
      }
      a[d + 3] += dt;
      const t = Math.min(1, a[d + 3] / a[d + 4]);
      a[d + 1] -= a[d + 7] * dt;
      this.pos[i * 3] += a[d] * dt;
      this.pos[i * 3 + 1] += a[d + 1] * dt;
      this.pos[i * 3 + 2] += a[d + 2] * dt;
      this.look[i * 2] = a[d + 5] + (a[d + 6] - a[d + 5]) * t;
      this.look[i * 2 + 1] = a[d + 8] * (1 - t * t);
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.aColor.needsUpdate = true;
    g.attributes.aLook.needsUpdate = true;
  }

  clear(): void {
    for (let i = 0; i < this.size; i++) this.data[i * 9 + 4] = 0;
  }
}

const C = {
  fire: new THREE.Color('#ff9a2e'),
  hot: new THREE.Color('#fff0b0'),
  red: new THREE.Color('#e4461c'),
  smoke: new THREE.Color('#4b4f54'),
  steam: new THREE.Color('#d9dde0'),
  water: new THREE.Color('#e8f4f8'),
  rock: new THREE.Color('#8b7c66'),
  flare: new THREE.Color('#ffd9a0'),
};

export class Effects {
  readonly group = new THREE.Group();
  private readonly soft = new Particles(900, false);
  private readonly glow = new Particles(500, true);
  private readonly shells: THREE.InstancedMesh;
  private readonly missiles: THREE.Group[] = [];
  private readonly tracers: THREE.LineSegments;
  private readonly tracerPos = new Float32Array(8 * 6);
  private readonly tracerLife = new Float32Array(8);
  private nextTracer = 0;
  private readonly dummy = new THREE.Object3D();
  private readonly dir = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private trailClock = 0;
  /** 1 = full detail; lowered by the quality manager. */
  density = 1;

  constructor() {
    const shellGeo = new THREE.SphereGeometry(0.42, 6, 4);
    shellGeo.scale(1, 1, 4);
    this.shells = new THREE.InstancedMesh(shellGeo, new THREE.MeshBasicMaterial({ color: '#ffe08a', toneMapped: false }), 96);
    this.shells.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shells.frustumCulled = false;

    const body = new THREE.CylinderGeometry(0.34, 0.34, 3.4, 8);
    const nose = new THREE.ConeGeometry(0.34, 0.9, 8);
    const fin = new THREE.BoxGeometry(1.4, 0.6, 0.08);
    const white = new THREE.MeshStandardMaterial({ color: '#e8ebee', roughness: 0.5 });
    const red = new THREE.MeshStandardMaterial({ color: '#c4382c', roughness: 0.5 });
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Group();
      const b = new THREE.Mesh(body, white);
      const n = new THREE.Mesh(nose, red);
      n.position.y = 2.1;
      const f1 = new THREE.Mesh(fin, red);
      f1.position.y = -1.35;
      const f2 = f1.clone();
      f2.rotation.y = Math.PI / 2;
      m.add(b, n, f1, f2);
      m.visible = false;
      this.missiles.push(m);
      this.group.add(m);
    }

    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(this.tracerPos, 3).setUsage(THREE.DynamicDrawUsage));
    this.tracers = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ color: '#ffd24a', toneMapped: false }));
    this.tracers.frustumCulled = false;
    this.group.add(this.shells, this.tracers, this.soft.points, this.glow.points);
  }

  setViewport(heightPx: number, fovDeg: number): void {
    const scale = heightPx / (2 * Math.tan((fovDeg * Math.PI) / 360));
    this.soft.setScale(scale);
    this.glow.setScale(scale);
  }

  private count(n: number): number {
    return Math.max(1, Math.round(n * this.density));
  }

  muzzle(x: number, y: number, z: number): void {
    this.glow.spawn(x, y, z, 0, 0, 0, 0.14, 7, 3, C.hot);
    for (let i = 0; i < this.count(7); i++) {
      this.soft.spawn(x, y, z, rnd(5), rnd(2) + 1.5, rnd(5), 0.9 + Math.random() * 0.6, 2, 7, C.steam, 0.55);
    }
  }

  launch(x: number, y: number, z: number): void {
    for (let i = 0; i < this.count(14); i++) {
      this.soft.spawn(x + rnd(2), y + rnd(1), z + rnd(2), rnd(9), Math.random() * 3, rnd(9), 1.4 + Math.random(), 2.5, 9, C.steam, 0.7);
    }
    this.glow.spawn(x, y, z, 0, 4, 0, 0.35, 8, 2, C.fire);
  }

  explosion(x: number, y: number, z: number, power = 1): void {
    this.glow.spawn(x, y, z, 0, 0, 0, 0.2, 16 * power, 22 * power, C.hot, 0.9);
    for (let i = 0; i < this.count(14 * power); i++) {
      this.glow.spawn(x, y, z, rnd(16) * power, Math.random() * 12 * power, rnd(16) * power, 0.35 + Math.random() * 0.45, 4 * power, 1, Math.random() < 0.5 ? C.fire : C.red);
    }
    for (let i = 0; i < this.count(9 * power); i++) {
      this.soft.spawn(x + rnd(3), y + rnd(2), z + rnd(3), rnd(4), 2 + Math.random() * 5, rnd(4), 1.6 + Math.random() * 1.6, 3 * power, 11 * power, C.smoke, 0.75);
    }
  }

  splash(x: number, z: number, power = 1): void {
    for (let i = 0; i < this.count(14 * power); i++) {
      this.soft.spawn(x + rnd(1.5), 0.4, z + rnd(1.5), rnd(5), 7 + Math.random() * 13 * power, rnd(5), 0.8 + Math.random() * 0.6, 2.4, 3.6, C.water, 0.85, 22);
    }
  }

  dust(x: number, y: number, z: number): void {
    for (let i = 0; i < this.count(9); i++) {
      this.soft.spawn(x, y, z, rnd(7), Math.random() * 7, rnd(7), 1 + Math.random(), 2, 7, C.rock, 0.8, 6);
    }
    this.glow.spawn(x, y, z, 0, 0, 0, 0.18, 8, 3, C.fire);
  }

  smokePlume(x: number, y: number, z: number, heavy: boolean): void {
    this.soft.spawn(x + rnd(3), y, z + rnd(3), 1.5 + rnd(1), 4 + Math.random() * 2, rnd(1), 2.6 + Math.random(), 2, heavy ? 12 : 7, C.smoke, heavy ? 0.7 : 0.45);
    if (heavy && Math.random() < 0.5) this.glow.spawn(x + rnd(2), y - 0.5, z + rnd(2), 0, 2, 0, 0.4, 3.5, 1, C.fire);
  }

  ciwsBurst(fromX: number, fromY: number, fromZ: number, toX: number, toY: number, toZ: number): void {
    for (let k = 0; k < 4; k++) {
      const i = this.nextTracer;
      this.nextTracer = (this.nextTracer + 1) % 8;
      const p = this.tracerPos;
      p[i * 6] = fromX; p[i * 6 + 1] = fromY; p[i * 6 + 2] = fromZ;
      p[i * 6 + 3] = toX + rnd(5); p[i * 6 + 4] = toY + rnd(4); p[i * 6 + 5] = toZ + rnd(5);
      this.tracerLife[i] = 0.18 + k * 0.07;
    }
  }

  /** Mirrors the simulation's projectiles and leaves their trails. */
  update(w: World, dt: number): void {
    this.trailClock += dt;
    const trail = this.trailClock >= 0.033 / Math.max(0.4, this.density);
    if (trail) this.trailClock = 0;

    let n = 0;
    for (const s of w.shells) {
      if (!s.active) continue;
      this.dummy.position.set(s.x, s.y, s.z);
      this.dummy.lookAt(s.x + s.vx, s.y + s.vy, s.z + s.vz);
      this.dummy.updateMatrix();
      this.shells.setMatrixAt(n++, this.dummy.matrix);
    }
    this.shells.count = n;
    this.shells.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < w.missiles.length; i++) {
      const m = w.missiles[i];
      const view = this.missiles[i];
      view.visible = m.active && m.age >= 0;
      if (!view.visible) continue;
      this.dir.set(m.vx, m.vy, m.vz).normalize();
      view.position.set(m.x, m.y, m.z);
      view.quaternion.setFromUnitVectors(this.up, this.dir);
      const bx = m.x - this.dir.x * 2.4;
      const by = m.y - this.dir.y * 2.4;
      const bz = m.z - this.dir.z * 2.4;
      this.glow.spawn(bx, by, bz, 0, 0, 0, 0.07, 4.5, 2, C.fire);
      if (trail) this.soft.spawn(bx, by, bz, rnd(1), rnd(1) + 0.5, rnd(1), 1.7, 1.4, 5, C.steam, 0.65);
    }

    for (const f of w.flares) {
      if (!f.active) continue;
      this.glow.spawn(f.x, f.y, f.z, 0, 0, 0, 0.09, 5.5, 3, C.flare);
      if (trail) this.soft.spawn(f.x, f.y, f.z, rnd(1), 1, rnd(1), 1.1, 0.9, 3.5, C.steam, 0.5);
    }

    for (let i = 0; i < 8; i++) {
      if (this.tracerLife[i] <= 0) continue;
      this.tracerLife[i] -= dt;
      if (this.tracerLife[i] <= 0) this.tracerPos.fill(0, i * 6, i * 6 + 6);
    }
    this.tracers.geometry.attributes.position.needsUpdate = true;

    this.soft.update(dt);
    this.glow.update(dt);
  }

  clear(): void {
    this.soft.clear();
    this.glow.clear();
    this.tracerPos.fill(0);
    for (const m of this.missiles) m.visible = false;
    this.shells.count = 0;
  }
}

function rnd(spread: number): number {
  return (Math.random() - 0.5) * spread;
}
