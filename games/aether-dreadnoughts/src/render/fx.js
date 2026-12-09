/* Effects: steam plumes, fire, Tesla plasma, muzzle flashes, explosions. Reacts to sim events; no per-frame allocation. */
import * as T from '../../vendor/three.js';
import { CLOUD_TOP, SEA_Y } from '../sim/data.js';

const _p = new T.Vector3();
const rnd = () => Math.random() - 0.5;

export class Fx {
  constructor(soft, add) { this.soft = soft; this.add = add; this.k = 1; this.shake = 0; this.flash = 0; }

  burst(x, y, z, n, speed, life, s0, s1, r, g, b, a, additive, drag = 1.2, grav = 0) {
    const sys = additive ? this.add : this.soft;
    n = Math.max(1, Math.round(n * this.k));
    for (let i = 0; i < n; i++) sys.emit(x, y, z, rnd() * speed, rnd() * speed + speed * 0.15, rnd() * speed, life * (0.6 + Math.random() * 0.8), s0, s1, r, g, b, a, drag, grav);
  }
  puff(x, y, z, vx, vy, vz, life, s0, s1, shade, a) { this.soft.emit(x, y, z, vx, vy, vz, life, s0, s1, shade, shade * 0.97, shade * 0.93, a, 0.4, 0.5); }

  boom(x, y, z, scale = 1) {
    this.burst(x, y, z, 26, 90 * scale, 0.6, 22 * scale, 6, 1, 0.55, 0.15, 1, true, 2.2);
    this.burst(x, y, z, 12, 120 * scale, 0.35, 14 * scale, 2, 1, 0.9, 0.5, 1, true, 3);
    this.burst(x, y, z, 14, 50 * scale, 2.4, 20 * scale, 70 * scale, 0.16, 0.14, 0.13, 0.7, false, 0.9, 18);
  }

  handle(e, views, world) {
    switch (e.t) {
      case 'shot': {
        this.burst(e.x, e.y, e.z, e.big ? 10 : 5, e.big ? 60 : 36, 0.25, e.big ? 26 : 14, 2, 1, 0.8, 0.4, 1, true, 3);
        this.burst(e.x, e.y, e.z, e.big ? 8 : 4, 22, 1.8, e.big ? 28 : 14, e.big ? 60 : 32, 0.7, 0.66, 0.62, 0.5, false, 0.8, 8);
        const v = views.get(e.id); if (v) for (let i = 0; i < v.turrets.length; i++) v.recoil(i);
        break;
      }
      case 'hit': {
        const k = e.kind;
        if (k === 'he') { this.burst(e.x, e.y, e.z, 14, 70, 0.4, 14, 2, 1, 0.5, 0.12, 1, true, 2); this.burst(e.x, e.y, e.z, 6, 30, 1.6, 12, 40, 0.2, 0.18, 0.16, 0.6, false); }
        else if (k === 'citadel') { this.boom(e.x, e.y, e.z, 1.6); this.burst(e.x, e.y, e.z, 30, 140, 0.8, 12, 1, 1, 0.1, 0.1, 1, true, 1.5); this.shake = Math.max(this.shake, 0.9); }
        else if (k === 'ric') this.burst(e.x, e.y, e.z, 10, 160, 0.35, 6, 1, 1, 0.9, 0.5, 1, true, 3);
        else if (k === 'shatter') this.burst(e.x, e.y, e.z, 6, 50, 0.3, 8, 1, 0.8, 0.7, 0.3, 1, true, 3);
        else this.burst(e.x, e.y, e.z, 16, 90, 0.5, 14, 2, 1, 0.7, 0.3, 1, true, 2);
        this.shake = Math.max(this.shake, k === 'citadel' ? 0.9 : 0.25);
        break;
      }
      case 'splash':
        if (world && world.sea) {                                                    // a shell striking the sea: a white column that rises and collapses
          this.burst(e.x, SEA_Y + 6, e.z, 16, 26, 1.7, 9, 26, 0.94, 0.97, 1, 0.62, false, 0.9, -22);
          this.burst(e.x, SEA_Y + 2, e.z, 8, 64, 1.9, 14, 46, 0.9, 0.94, 1, 0.34, false, 1.3, 2);
          for (let i = 0; i < 6; i++) this.soft.emit(e.x, SEA_Y + 14 + i * 7, e.z, rnd() * 5, 18 + i * 3, rnd() * 5, 1.5, 11, 22, 0.97, 0.99, 1, 0.6, 0.8, -18);
        } else this.burst(e.x, e.y, e.z, 8, 40, 1.4, 20, 60, 0.95, 0.8, 0.65, 0.5, false, 1, 10);
        break;
      case 'rock': this.burst(e.x, e.y, e.z, 10, 60, 0.6, 12, 2, 0.6, 0.5, 0.35, 1, true); this.burst(e.x, e.y, e.z, 6, 20, 2, 18, 50, 0.4, 0.34, 0.3, 0.6, false); break;
      case 'downed': this.boom(e.x, e.y, e.z, 4); this.shake = Math.max(this.shake, 1.2); break;
      case 'crash': this.boom(e.x, e.y, e.z, 1.2); this.shake = Math.max(this.shake, 0.7); break;
      case 'blowout': this.burst(e.x, e.y, e.z, 60, 120, 2.4, 40, 160, 0.98, 0.98, 0.98, 0.7, false, 0.5, 10); this.shake = Math.max(this.shake, 0.6); break;
      case 'vent': this.burst(e.x, e.y + 14, e.z, 24, 70, 1.8, 22, 90, 0.95, 0.95, 0.95, 0.5, false, 0.7, 6); break;
      case 'torphit': this.boom(e.x, e.y, e.z, 2); this.burst(e.x, e.y, e.z, 20, 80, 1.5, 30, 90, 0.9, 0.9, 0.95, 0.6, false); this.shake = Math.max(this.shake, 0.8); break;
      case 'torpkill': this.boom(e.x, e.y, e.z, 0.7); break;
      case 'smoke': this.burst(e.x, e.y, e.z, 14, 40, 6, 90, 170, 0.82, 0.8, 0.78, 0.55, false, 0.2); break;
      case 'arc': this.lightning(e.pts); break;
      case 'archit': { const v = views.get(e.id); if (v) this.burst(v.sim.x, v.sim.y, v.sim.z, 22, 120, 0.4, 14, 1, 0.5, 0.8, 1, 1, true, 3); break; }
      case 'dc': { const v = views.get(e.id); if (v) this.burst(v.sim.x, v.sim.y + 10, v.sim.z, 24, 70, 0.8, 10, 1, 0.5, 1, 0.6, 1, true); break; }
      case 'util': { const v = views.get(e.id); if (v && e.what === 'radar') this.burst(v.sim.x, v.sim.y + 20, v.sim.z, 30, 160, 1.2, 12, 2, 0.4, 1, 0.8, 1, true, 0.5); break; }
      case 'fire': { const v = views.get(e.id); if (v) this.burst(v.sim.x, v.sim.y + 8, v.sim.z, 10, 40, 0.8, 16, 4, 1, 0.5, 0.1, 1, true); break; }
      case 'strike': {
        if (e.k === 'bolt') {
          for (let k = 0; k < 2; k++) {
            const pts = []; const n = 9;
            for (let i = 0; i <= n; i++) { const t = i / n, j = (1 - t) * 70 * (k + 1) * 0.6; pts.push(e.x + rnd() * j, e.y + (1750 - e.y) * (1 - t), e.z + rnd() * j); }
            this.lightning(pts);
            if (k === 0) for (let i = 0; i + 5 < pts.length; i += 3) {                // a thick white core along the main stroke
              const dx = pts[i + 3] - pts[i], dy = pts[i + 4] - pts[i + 1], dz = pts[i + 5] - pts[i + 2], n = 14;
              for (let q = 0; q < n; q++) this.add.emit(pts[i] + dx * q / n, pts[i + 1] + dy * q / n, pts[i + 2] + dz * q / n, 0, 0, 0, 0.32, 34, 14, 0.85, 0.92, 1, 0.9, 0);
            }
          }
          this.burst(e.x, e.y, e.z, 26, 150, 0.5, 30, 2, 0.8, 0.9, 1, 1, true, 2.5);
          this.burst(e.x, CLOUD_TOP + 10, e.z, 12, 90, 1.4, 40, 120, 0.9, 0.9, 1, 0.5, false, 1.2, 6);
        } else if (e.k === 'pulse') {                          // an expanding ring of Aether light
          for (let i = 0; i < 72; i++) { const a = i / 72 * 6.283, sp = e.r / 0.9; this.add.emit(e.x + Math.cos(a) * 60, e.y, e.z + Math.sin(a) * 60, Math.cos(a) * sp, 0, Math.sin(a) * sp, 0.9, 46, 14, 1, 0.42, 0.2, 0.9, 0.25); }
          this.boom(e.x, e.y - 30, e.z, 4); this.burst(e.x, e.y, e.z, 30, 260, 1.2, 40, 160, 1, 0.55, 0.3, 0.5, false, 1);
        } else {
          this.boom(e.x, e.y, e.z, 5 + e.r / 60); this.burst(e.x, CLOUD_TOP + 20, e.z, 34, 200, 2.6, 60, 260, 0.95, 0.75, 0.6, 0.6, false, 0.8, 8);
          this.burst(e.x, e.y, e.z, 40, 260, 0.9, 20, 1, 1, 0.6, 0.15, 1, true, 1.6);
        }
        this.shake = Math.max(this.shake, e.hits ? 1 : 0.4); break;
      }
      case 'absorb': { const v = views.get(e.id); if (v) this.burst(v.sim.x, v.sim.y + v.sim.H, v.sim.z, 40, 160, 0.7, 18, 1, 0.5, 0.8, 1, 1, true, 2); break; }
    }
  }

  /* Blue-white plasma along a jagged path through the points. */
  lightning(pts) {
    for (let i = 0; i + 5 < pts.length; i += 3) {
      const x0 = pts[i], y0 = pts[i + 1], z0 = pts[i + 2], x1 = pts[i + 3], y1 = pts[i + 4], z1 = pts[i + 5];
      const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0), n = Math.max(10, Math.floor(len / 14));
      for (let k = 0; k <= n; k++) {
        const t = k / n, j = Math.sin(t * Math.PI) * len * 0.05;
        const x = x0 + (x1 - x0) * t + rnd() * j * 2, y = y0 + (y1 - y0) * t + rnd() * j * 2, z = z0 + (z1 - z0) * t + rnd() * j * 2;
        this.add.emit(x, y, z, rnd() * 20, rnd() * 20, rnd() * 20, 0.45, 12, 3, 0.55, 0.85, 1, 1, 2);
        this.add.emit(x, y, z, 0, 0, 0, 0.18, 5, 2, 1, 1, 1, 1, 0);
        if (k % 3 === 0) this.add.emit(x, y, z, rnd() * 60, rnd() * 60, rnd() * 60, 0.8, 8, 1, 0.4, 0.7, 1, 0.9, 1.5);   // plasma trail
      }
    }
  }

  /* Continuous per-ship effects. view.obj positions are read from the model's world matrices. */
  ship(v, s, dt, t) {
    const acc = v.acc || (v.acc = [0, 0, 0, 0, 0]);
    const k = this.k;
    const thr = Math.max(0, s.speed) / s.st.maxSpeed;
    const sx = Math.sin(s.h), sz = Math.cos(s.h);
    const drift = -s.speed * 0.25;
    if (s.alive) {
      acc[0] += dt * (4 + 10 * thr + (s.stall > 0 ? 40 : 0) + (s.redline ? 12 : 0)) * k;
      while (acc[0] >= 1) {
        acc[0] -= 1;
        const ch = v.chimneys[(Math.random() * v.chimneys.length) | 0];
        if (ch) {
          ch.getWorldPosition(_p);
          const dark = s.stall > 0 ? 0.95 : s.redline ? 0.45 : 0.78;
          this.puff(_p.x, _p.y, _p.z, sx * drift + rnd() * 6, 14 + Math.random() * 8, sz * drift + rnd() * 6, 2.4, 5, 24 + (s.stall > 0 ? 20 : 0), dark, s.stall > 0 ? 0.6 : 0.36);
          if (s.redline && Math.random() < 0.5) this.add.emit(_p.x, _p.y, _p.z, rnd() * 14, 20 + Math.random() * 16, rnd() * 14, 0.6, 5, 1, 1, 0.5, 0.1, 1, 1);
        }
      }
      if (s.fireT[0] > 0 || s.fireT[1] > 0) {
        acc[1] += dt * 26 * k;
        while (acc[1] >= 1) {
          acc[1] -= 1;
          const slot = Math.random() < 0.5 ? 0 : 1; if (s.fireT[slot] <= 0) continue;
          const off = (slot ? -0.22 : 0.18) * s.L, ox = s.x + sx * off + rnd() * s.W * 0.5 * sz, oz = s.z + sz * off - rnd() * s.W * 0.5 * sx, oy = s.y + s.H * 0.05;
          this.add.emit(ox, oy, oz, rnd() * 5, 14 + Math.random() * 10, rnd() * 5, 0.7, 9, 2, 1, 0.45, 0.08, 1, 1);
          this.soft.emit(ox, oy + 4, oz, sx * drift + rnd() * 6, 12, sz * drift + rnd() * 6, 2.6, 8, 34, 0.12, 0.11, 0.1, 0.55, 0.5, 2);
        }
      }
      if (s.leak > 0) {
        acc[2] += dt * 18 * k;
        while (acc[2] >= 1) { acc[2] -= 1; this.puff(s.x + sx * s.L * 0.05 + rnd() * 6, s.y - s.H * 0.38, s.z + sz * s.L * 0.05 + rnd() * 6, rnd() * 8, -16, rnd() * 8, 1.6, 6, 22, 0.95, 0.55); }
      }
      if (v.naval) {                                                                   // bow wave and a lingering stern wake of foam
        const wd = s.W * 0.55;
        acc[3] += dt * (1.5 + 14 * thr) * k;
        while (acc[3] >= 1) {
          acc[3] -= 1;
          const sk = Math.random() - 0.5;
          this.soft.emit(s.x - sx * s.L * 0.44 + sz * sk * wd, SEA_Y + 1.1, s.z - sz * s.L * 0.44 - sx * sk * wd, sx * drift * 0.2, 0.4, sz * drift * 0.2, 7 + 5 * thr, wd * 0.9, wd * 2.7, 0.94, 0.98, 1, 0.3 + 0.28 * thr, 0.25);
          if (thr > 0.25) this.soft.emit(s.x + sx * s.L * 0.46 + sz * (sk > 0 ? 1 : -1) * s.W * 0.4, SEA_Y + 1.6, s.z + sz * s.L * 0.46 - sx * (sk > 0 ? 1 : -1) * s.W * 0.4, sz * (sk > 0 ? 7 : -7), 0.8, -sx * (sk > 0 ? 7 : -7), 2.2, wd * 0.5, wd * 1.4, 0.97, 0.99, 1, 0.42 * thr, 0.8);
        }
      }
      if (s.tier === 0 && thr > 0.1 && !v.naval) {
        acc[3] += dt * 10 * thr * k;
        while (acc[3] >= 1) { acc[3] -= 1; this.soft.emit(s.x - sx * s.L * 0.4 + rnd() * s.W, s.y - s.H * 0.4, s.z - sz * s.L * 0.4 + rnd() * s.W, rnd() * 4, 1, rnd() * 4, 2.8, 24, 70, 0.95, 0.86, 0.78, 0.22, 0.3); }
      }
      if (v.coil && v.arcTip) {
        acc[4] += dt * (6 + 14 * s.pressure / 100) * k;
        while (acc[4] >= 1) { acc[4] -= 1; v.arcTip.getWorldPosition(_p); this.add.emit(_p.x + rnd() * 3, _p.y + rnd() * 3, _p.z + rnd() * 3, rnd() * 30, rnd() * 30, rnd() * 30, 0.35, 5, 1, 0.55, 0.85, 1, 1, 2); }
      }
      if (s.dcFlash > 0 && Math.random() < 0.5) this.add.emit(s.x + rnd() * s.W, s.y + s.H * 0.2, s.z + rnd() * s.L * 0.5, rnd() * 10, 20, rnd() * 10, 0.7, 5, 1, 0.6, 1, 0.6, 1, 1);
      if (s.radarT > 0 && Math.random() < 0.15) this.add.emit(s.x, s.y + s.H, s.z, 0, 0, 0, 1.2, 40, 400, 0.4, 1, 0.7, 0.5, 0);
    } else {
      acc[1] += dt * 60 * k;
      while (acc[1] >= 1) {
        acc[1] -= 1;
        this.add.emit(s.x + rnd() * s.W, s.y + rnd() * s.H * 0.5, s.z + rnd() * s.L * 0.6, rnd() * 20, 20, rnd() * 20, 0.8, 16, 2, 1, 0.4, 0.08, 1, 1);
        this.soft.emit(s.x + rnd() * s.W, s.y + s.H * 0.3, s.z + rnd() * s.L * 0.6, rnd() * 10, 18, rnd() * 10, 3.2, 18, 70, 0.1, 0.09, 0.08, 0.7, 0.4, 3);
      }
    }
  }
}
