/* Dot, the drone companion: follow spring, torch rule and a small speech queue. Pure. */
export function createDot(x = 0, y = 1, z = 0) { return { x, y, z, vx: 0, vy: 0, vz: 0, t: 0, awake: false, talk: 0 }; }

/** Floats to the cat's right-behind shoulder. */
export function updateDot(d, cat, dt) {
  d.t += dt;
  const side = Math.cos(cat.heading), sideZ = -Math.sin(cat.heading);          // cat's right vector (x, z)
  const back = [Math.sin(cat.heading), Math.cos(cat.heading)];                   // behind the cat
  const tx = cat.x + side * 0.5 + back[0] * 0.35, tz = cat.z + sideZ * 0.5 + back[1] * 0.35, ty = cat.y + 0.95 + Math.sin(d.t * 2.2) * 0.05;
  const k = 40, c = 12;                                                          // critically damped-ish spring
  d.vx += ((tx - d.x) * k - d.vx * c) * dt; d.vy += ((ty - d.y) * k - d.vy * c) * dt; d.vz += ((tz - d.z) * k - d.vz * c) * dt;
  d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
  d.talk = Math.max(0, d.talk - dt);
  return d;
}
export const torchOn = (d, level) => !!d.awake && (!level.fog || level.fog.far < 30);

/** A message queue with durations; current() is what the bubble shows. */
export function createSpeech() {
  const q = []; let cur = null, left = 0;
  return {
    say(key, dur = 3.2) { if (cur && cur.key === key) { left = Math.max(left, dur); return; } if (!q.some((m) => m.key === key)) q.push({ key, dur }); },
    update(dt) { if (cur) { left -= dt; if (left <= 0) cur = null; } if (!cur && q.length) { cur = q.shift(); left = cur.dur; } },
    get current() { return cur ? cur.key : null; },
    clear() { q.length = 0; cur = null; },
  };
}
