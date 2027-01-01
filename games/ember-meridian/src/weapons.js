/**
 * How shots look. The engine decides hits and damage at once; here each ammunition gets its own
 * shape, a short flight and an impact that differs on shields and on bare hull.
 */
import * as THREE from '../../_vendor/three.module.js';
import { rgb } from './fx.js';

const WHITE = [1, 1, 1];
// [flight time, total time] in seconds
const STYLES = { lcb10: [0.09, 0.13], mcb25: [0.05, 0.2], mcb50: [0.1, 0.16], ucb100: [0.03, 0.22], sab50: [0.02, 0.24], rsb75: [0.12, 0.24], enemy: [0.1, 0.14], beam: [0, 0.3] };

export class Shots {
  constructor() { this.list = []; }

  /** Takes over the engine's new beams; each one is picked up once. */
  collect(lasers) {
    for (const l of lasers) {
      if (l.seen) continue;
      l.seen = true;
      const kind = STYLES[l.ammo] ? l.ammo : l.life > 0.2 ? 'beam' : 'enemy';
      if (this.list.length > 90) this.list.shift();
      this.list.push({ x0: l.x0, y0: l.y0, x1: l.x1, y1: l.y1, c: rgb(l.color), color: l.color, w: 1 + (l.scale || 1) * 0.35, kind, t: 0, hit: false, seed: Math.random() * 100, mine: !!l.isPlayer });
    }
  }

  update(dt, fx, onHit) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i];
      const [fly, end] = STYLES[s.kind];
      s.t += dt;
      if (!s.hit && s.t >= fly) { s.hit = true; onHit(s); }
      if (s.t >= end) { this.list.splice(i, 1); continue; }
      this._draw(s, fx, fly, end);
    }
  }

  _draw(s, fx, fly, end) {
    const dx = s.x1 - s.x0;
    const dy = s.y1 - s.y0;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d;
    const uy = dy / d;
    const px = -uy;
    const py = ux;
    const w = s.w;
    const k = fly ? Math.min(1, s.t / fly) : 1;
    const fade = 1 - Math.max(0, s.t - fly) / (end - fly);
    const at = (f, side = 0) => [s.x0 + dx * f + px * side, s.y0 + dy * f + py * side];
    /** A bright slug of a given length whose head is at fraction f of the path. */
    const slug = (f, len, width, side = 0, c = s.c) => {
      const h = Math.min(1, f);
      const tail = Math.max(0, f - len / d);
      if (tail >= h) return;
      const [ax, ay] = at(tail, side);
      const [bx, by] = at(h, side);
      fx.beam(ax, ay, bx, by, width * 1.6, width * 2.8, c, 0.35, 1);
      fx.beam(ax, ay, bx, by, width * 0.5, width, WHITE, 0.3, 1);
    };
    if (s.t < 0.07) fx.dot(s.x0 + ux * 8, s.y0 + uy * 8, 20 * w * (1 - s.t / 0.07) + 6, s.c, 0.9, 0.5);

    if (s.kind === 'lcb10' || s.kind === 'enemy') {
      // A pair of long parallel bolts, one from each wing
      const wide = s.kind === 'enemy' ? 5 : 9;
      for (const side of [-wide, wide]) slug(k * 1.12, s.kind === 'enemy' ? 70 : 125, 2.7 * w, side);
    } else if (s.kind === 'mcb25') {
      // Two strands of water-blue light winding around each other
      const n = Math.max(8, Math.round(d / 18));
      for (const sign of [1, -1]) {
        let [ox, oy] = at(0);
        for (let i = 1; i <= n; i++) {
          const f = i / n;
          const wave = Math.sin(f * d * 0.045 - s.t * 46) * 8 * w * Math.sin(f * Math.PI) * sign;
          const [nx, ny] = at(f, wave);
          fx.beam(ox, oy, nx, ny, 3.4 * w, 3.4 * w, sign > 0 ? s.c : WHITE, fade * (sign > 0 ? 1 : 0.5));
          ox = nx; oy = ny;
        }
      }
    } else if (s.kind === 'mcb50') {
      // Three needles that open and close on the target
      for (const side of [-1, 0, 1]) slug(k * 1.1 - Math.abs(side) * 0.08, 62, 2.6 * w, side * 17 * w * Math.sin(Math.min(1, k) * Math.PI));
    } else if (s.kind === 'ucb100') {
      const g = fade * (0.8 + Math.sin(s.t * 90) * 0.2);
      fx.beam(s.x0, s.y0, s.x1, s.y1, 12 * w * fade, 12 * w * fade, [0.55, 0.75, 1], g * 0.8);
      fx.beam(s.x0, s.y0, s.x1, s.y1, 4.4 * w * fade, 4.4 * w * fade, WHITE, g);
      for (let i = 0; i < 3; i++) {
        const [rx, ry] = at((s.t * 3.4 + i / 3) % 1);
        fx.ring(rx, ry, 10 * w, 2, [0.75, 0.88, 1], g, 12, 0.5);
      }
    } else if (s.kind === 'sab50') {
      // Lightning that crawls back to the ship
      const n = Math.max(6, Math.round(d / 26));
      const step = Math.floor(s.t * 45);
      let [ox, oy] = at(0);
      for (let i = 1; i <= n; i++) {
        const j = i === n ? 0 : (((Math.sin((i + step) * 91.7 + s.seed) * 43758.5) % 1) * 2 - Math.sign(Math.sin((i + step) * 91.7 + s.seed))) * 13 * w;
        const [nx, ny] = at(i / n, j);
        fx.beam(ox, oy, nx, ny, 4.6 * w, 4.6 * w, s.c, fade);
        fx.beam(ox, oy, nx, ny, 1.4 * w, 1.4 * w, WHITE, fade);
        ox = nx; oy = ny;
      }
      for (let i = 0; i < 4; i++) {
        const [bx, by] = at(1 - ((s.t * 4.4 + i / 4) % 1));
        fx.dot(bx, by, 10 * w, [0.85, 0.6, 1], fade, 0.5);
      }
    } else if (s.kind === 'rsb75') {
      for (let i = 0; i < 3; i++) {
        const f = k * 1.35 - i * 0.16;
        if (f <= 0 || f > 1.05) continue;
        slug(f, 95, 6.5 * w, 0);
        const [bx, by] = at(Math.min(1, f));
        fx.dot(bx, by, 26 * w, [1, 0.55, 0.35], 0.9, 0.5);
      }
    } else {
      fx.laser(s.x0, s.y0, s.x1, s.y1, 2 + w, s.c, fade);
    }
  }
}

const BUBBLES = 9;

/** Shield ripples: a wave that spreads over the dome from the point that was hit. */
export class ShieldRipples {
  constructor(scene, scale) {
    this.k = scale;
    const geo = new THREE.SphereGeometry(1, 28, 18);
    this.pool = Array.from({ length: BUBBLES }, () => {
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uT: { value: 1 }, uDir: { value: new THREE.Vector3(1, 0, 0) }, uCol: { value: new THREE.Color() } },
        vertexShader: `varying vec3 vP, vN, vV; void main() { vP = position; vec4 w = modelMatrix * vec4(position, 1.0);
          vN = normalize(mat3(modelMatrix) * position); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `varying vec3 vP, vN, vV; uniform float uT; uniform vec3 uDir, uCol;
          float cell(vec2 p) { p.x *= 1.1547; p.y += mod(floor(p.x), 2.0) * 0.5; p = abs(fract(p) - 0.5);
            return smoothstep(0.02, 0.1, abs(max(p.x * 1.5 + p.y, p.y * 2.0) - 1.0)); }
          void main() {
            float d = acos(clamp(dot(vP, uDir), -1.0, 1.0));
            float wave = exp(-pow((d - uT * 2.6) * 5.0, 2.0)), spot = exp(-d * d * 5.0) * (1.0 - uT);
            float rim = pow(1.0 - abs(dot(vN, vV)), 2.2);
            float hex = 1.0 - cell(vec2(atan(vP.z, vP.x) * 3.2, vP.y * 5.0));
            float a = (wave * (0.4 + hex * 0.9) + spot * (0.9 + hex) + rim * 0.95 * exp(-d * 0.22)) * (1.0 - uT);
            gl_FragColor = vec4(uCol * a, 1.0);
          }`,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.renderOrder = 4;
      scene.add(mesh);
      return { mesh, unit: null, life: 0 };
    });
  }

  /** `ang` points from the unit to where the shot came from. */
  hit(unit, radius, ang, color) {
    let b = this.pool.find((o) => o.unit === unit && o.life > 0);
    if (b && b.life > 0.34) return; // one ripple at a time is readable, ten are noise
    b = b || this.pool.find((o) => o.life <= 0) || this.pool[0];
    b.unit = unit;
    b.life = 0.45;
    b.mesh.scale.setScalar(radius * this.k);
    b.mesh.material.uniforms.uDir.value.set(Math.cos(ang), 0.25, Math.sin(ang)).normalize();
    b.mesh.material.uniforms.uCol.value.set(color);
  }

  update(dt) {
    for (const b of this.pool) {
      if (b.life <= 0) continue;
      b.life -= dt;
      b.mesh.visible = b.life > 0;
      if (!b.mesh.visible) { b.unit = null; continue; }
      b.mesh.position.set(b.unit.x * this.k, 0.2, b.unit.y * this.k);
      b.mesh.material.uniforms.uT.value = 1 - b.life / 0.45;
    }
  }

  clear() { for (const b of this.pool) { b.life = 0; b.unit = null; b.mesh.visible = false; } }
}
