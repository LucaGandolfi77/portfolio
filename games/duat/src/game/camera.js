/* Third-person camera: circles the hero, keeps clear of walls, leans over the shoulder, holds a
   locked enemy in frame. First person is the same camera moved into the head. */
import * as T from '../../vendor/three.js';
import { clipBox } from '../sim/world.js';
import { wrap } from '../sim/combat.js';

export function createCamera(settings) {
  const cam = new T.PerspectiveCamera(60, 1, 0.12, 140);
  const s = { yaw: 0, pitch: 0.2, dist: 4.6, want: 4.6, x: 0, y: 0, z: 0, shake: 0, kick: 0, idle: 0, fov: 60, look: new T.Vector3() };
  let lastLook = 9;
  function snap(p) { s.yaw = p.yaw; s.pitch = 0.2; s.x = p.x; s.y = p.y; s.z = p.z; s.dist = 4; }
  /* how far the eye can go before a wall or a column stops it */
  function clear(w, x, z, dx, dz, D, y, yEnd) {
    let t = 1;
    for (const b of w.boxes) { if (b.off || b.low) continue; const g = { minX: b.minX - 0.25, maxX: b.maxX + 0.25, minZ: b.minZ - 0.25, maxZ: b.maxZ + 0.25 }, u = clipBox(g, x, z, dx * D, dz * D); if (u > 0 && u < t) t = u; }
    for (const c of w.circles) { if (c.off || c.r < 0.7 || String(c.id).startsWith('npc') || c.id === 'brazier') continue; const r = c.r + 0.2, k = (c.x - x) * dx + (c.z - z) * dz; if (k <= 0 || k > D + r) continue; const q = (c.x - x - dx * k) ** 2 + (c.z - z - dz * k) ** 2; if (q < r * r) { const u = (k - Math.sqrt(r * r - q)) / D; if (u > 0 && u < t) t = u; } }
    void y; void yEnd;
    return t;
  }
  function update(dt, J, inp, view, ceil) {
    const p = J.p, first = view === 'first', portrait = cam.aspect < 1;
    lastLook += dt; if (Math.abs(inp.lx) + Math.abs(inp.ly) > 0.0005) lastLook = 0;
    s.yaw -= inp.lx; s.pitch = Math.max(first ? -1.2 : -0.55, Math.min(1.15, s.pitch + inp.ly));
    const lock = p.lock;
    if (lock && lock.alive) {
      const a = Math.atan2(lock.x - p.x, lock.z - p.z); s.yaw += wrap(a - s.yaw) * Math.min(1, dt * (first ? 12 : 5.5));
      if (lastLook > 0.6) { const d = Math.hypot(lock.x - p.x, lock.z - p.z); s.pitch += ((first ? -0.02 : lock.radius > 1 ? 0.36 : d < 3.5 ? 0.34 : 0.22) - s.pitch) * Math.min(1, dt * 2.5); }
    } else if (lastLook > 1.1 && !first) {
      /* drift behind the hero while walking, never while standing still */
      const mv = Math.hypot(inp.x, inp.y); if (mv > 0.3) { s.yaw += Math.max(-1.3 * dt, Math.min(1.3 * dt, -inp.x * 0.9 * dt)); s.pitch += (0.2 - s.pitch) * dt * 0.7; }
    }
    s.yaw = wrap(s.yaw);
    const jump = Math.hypot(p.x - s.x, p.z - s.z) > 4, k = jump ? 1 : 1 - Math.exp(-dt * 16);
    s.x += (p.x - s.x) * k; s.z += (p.z - s.z) * k; s.y += (p.y - s.y) * (jump ? 1 : 1 - Math.exp(-dt * 9));
    const boss = J.boss?.isBoss ? Math.min(2.4, J.boss.radius * 1.1) : 0;
    s.want = (portrait ? 5.0 : 4.3) + boss + (p.state === 'guard' ? -0.3 : 0);
    const cp = Math.cos(s.pitch), sp = Math.sin(s.pitch), fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), hx = s.x, hy = s.y + 1.5, hz = s.z;
    s.shake = Math.max(0, s.shake - dt * 2.6); s.kick = Math.max(0, s.kick - dt * 7);
    const sh = s.shake * s.shake * settings.shake, n = performance.now() * 0.001, jx = Math.sin(n * 71) * sh * 0.22, jy = Math.sin(n * 93 + 1) * sh * 0.2;
    if (first) { cam.position.set(hx + fx * 0.12 + jx, s.y + 1.66 + jy, hz + fz * 0.12); s.look.set(cam.position.x + fx * cp, cam.position.y - sp, cam.position.z + fz * cp); } else {
      const side = (portrait ? 0.45 : 1) * (lock ? (lock.radius > 1 ? 1.15 : 0.75) : portrait ? 0 : 0.4), sx = -fz * side, sz = fx * side; // screen right is -X at yaw 0
      const bx = hx + sx, bz = hz + sz, D = s.want * cp + 0.35, t = clear(J.world, hx, hz, -fx, -fz, D);
      const want = Math.max(0.7, s.want * t); s.dist += (want - s.dist) * (want < s.dist ? 1 - Math.exp(-dt * 22) : 1 - Math.exp(-dt * 3.2));
      const d = s.dist, tight = Math.min(1, d / 2.4); let y = hy + 0.25 + sp * d + (1 - tight) * 0.5; if (ceil) y = Math.min(ceil - 0.35, y);
      const g = s.y + 0.3; if (y < g) y = g;
      cam.position.set(hx + (bx - hx) * tight - fx * cp * d + jx, y + jy, hz + (bz - hz) * tight - fz * cp * d);
      s.look.set(hx + sx * tight * 0.8 + fx * 3.2, hy + (portrait ? -0.15 : 0.12) - sp * 1.6, hz + sz * tight * 0.8 + fz * 3.2);
      if (lock && lock.alive) { const m = 0.32; s.look.x += (lock.x - s.look.x) * m; s.look.z += (lock.z - s.look.z) * m; s.look.y += (lock.y + 1.1 + Math.min(1.4, lock.radius) - s.look.y) * m; }
    }
    cam.lookAt(s.look);
    const base = portrait ? 70 : 58, run = p.state === 'dodge' ? 3 : 0; s.fov += (base + run - s.kick * 5 - s.fov) * Math.min(1, dt * 9);
    if (Math.abs(cam.fov - s.fov) > 0.02) { cam.fov = s.fov; cam.updateProjectionMatrix(); }
  }
  return { cam, s, snap, update, shake(v) { s.shake = Math.min(1.2, s.shake + v); }, kick() { s.kick = 1; }, resize(a, far) { cam.aspect = a; if (far) cam.far = far; cam.updateProjectionMatrix(); } };
}
