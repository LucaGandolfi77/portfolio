/* Soft little particles: sparkles, hearts, notes, dust puffs, drifting motes. Pure (plain objects, a seeded random generator),
   so the whole thing is unit-tested; js/fx.js only draws what this module simulates. World units are metres. */
export const SHAPE = { glow: 0, star: 1, heart: 2, note: 3, puff: 4 };
export const PALETTE = { gold: [1, 0.86, 0.45], pink: [1, 0.62, 0.78], mint: [0.6, 0.95, 0.85], sky: [0.65, 0.88, 1], cream: [1, 0.95, 0.85], lilac: [0.8, 0.7, 1], peach: [1, 0.78, 0.62], white: [1, 1, 1] };

export function rng(seed = 1) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/** A particle system: a bounded list (the oldest one is dropped when it is full). */
export function createParticles(max = 600, seed = 11) { return { max, list: [], r: rng(seed), t: 0 }; }

const DEFAULT = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 1, age: 0, size: 0.1, size1: null, color: PALETTE.white, a0: 1, a1: 0, shape: SHAPE.glow, grav: 0, drag: 0, additive: true, pulse: 0, ph: 0, swirl: 0, fly: false, a: 0 };

export function emit(ps, p) {
  if (ps.list.length >= ps.max) ps.list.shift();
  const q = { ...DEFAULT, ...p }; if (!q.ph) q.ph = ps.r() * 6.283; q.size0 = q.size; q.a = 0; ps.list.push(q); return q;
}

/** Advances every particle; returns how many are alive. Size eases from `size` to `size1`, alpha from a0 to a1 (a quick fade-in first). */
export function stepParticles(ps, dt) {
  ps.t += dt; const L = ps.list;
  for (let i = L.length - 1; i >= 0; i--) {
    const p = L[i]; p.age += dt;
    if (p.age >= p.life) { L.splice(i, 1); continue; }
    const k = p.age / p.life;
    p.vy -= p.grav * dt; const d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vy *= d; p.vz *= d;
    if (p.swirl) { const c = Math.cos(p.swirl * dt), s = Math.sin(p.swirl * dt), vx = p.vx * c - p.vz * s; p.vz = p.vx * s + p.vz * c; p.vx = vx; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.size = p.size0 + ((p.size1 ?? p.size0) - p.size0) * k;
    if (p.pulse) p.size *= 1 + p.pulse * Math.sin(ps.t * 3 + p.ph);
    p.a = Math.min(1, p.age * 8) * (p.a0 + (p.a1 - p.a0) * k);
  }
  return L.length;
}

const pick = (ps, arr) => arr[Math.floor(ps.r() * arr.length) % arr.length];
const jit = (ps, a) => (ps.r() - 0.5) * 2 * a;

/** A pop of little stars (pickups, memories, the door opening). */
export function sparkleBurst(ps, x, y, z, { n = 14, color = PALETTE.gold, speed = 1.4, size = 0.16, life = 0.9 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = ps.r() * 6.283, u = ps.r() * 2 - 1, s = Math.sqrt(1 - u * u), v = speed * (0.45 + ps.r() * 0.7);
    emit(ps, { x, y, z, vx: Math.cos(a) * s * v, vy: u * v * 0.8 + 0.8, vz: Math.sin(a) * s * v, life: life * (0.7 + ps.r() * 0.6), size: size * (0.7 + ps.r() * 0.6), size1: 0.02, color: ps.r() < 0.3 ? PALETTE.white : color, shape: SHAPE.star, grav: 2.2, drag: 1.6, a0: 1, a1: 0 });
  }
}
/** A soft round puff of dust (landing, knocking things over, footsteps). */
export function dustPuff(ps, x, y, z, { n = 5, size = 0.22, color = PALETTE.cream, spread = 0.5 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = ps.r() * 6.283, v = spread * (0.4 + ps.r() * 0.8);
    emit(ps, { x: x + jit(ps, 0.06), y: y + 0.03, z: z + jit(ps, 0.06), vx: Math.cos(a) * v, vy: 0.25 + ps.r() * 0.3, vz: Math.sin(a) * v, life: 0.55 + ps.r() * 0.3, size: size * 0.5, size1: size, color, a0: 0.5, a1: 0, shape: SHAPE.puff, drag: 3, additive: false });
  }
}
/** Hearts that float up (a meow, being talked to, a nap). */
export function hearts(ps, x, y, z, { n = 3, color = PALETTE.pink, size = 0.17 } = {}) {
  for (let i = 0; i < n; i++) emit(ps, { x: x + jit(ps, 0.12), y, z: z + jit(ps, 0.12), vx: jit(ps, 0.18), vy: 0.55 + ps.r() * 0.3, vz: jit(ps, 0.18), life: 1.5 + ps.r() * 0.5, size: size * 0.4, size1: size, color, a0: 1, a1: 0, shape: SHAPE.heart, additive: false, drag: 0.6, swirl: jit(ps, 1.4) });
}
/** Musical notes (the music box, a Tinker playing, a happy meow). */
export function notes(ps, x, y, z, { n = 2, color = PALETTE.sky, size = 0.18 } = {}) {
  for (let i = 0; i < n; i++) emit(ps, { x: x + jit(ps, 0.2), y, z: z + jit(ps, 0.2), vx: jit(ps, 0.25), vy: 0.45 + ps.r() * 0.25, vz: jit(ps, 0.25), life: 1.7, size: size * 0.6, size1: size, color: pick(ps, [color, PALETTE.pink, PALETTE.mint]), a0: 1, a1: 0, shape: SHAPE.note, additive: false, swirl: jit(ps, 1.2) });
}
/** A ring of glowing motes expanding around a point (UV light, a checkpoint nap). */
export function ring(ps, x, y, z, { n = 18, radius = 1.2, color = PALETTE.lilac, size = 0.14, life = 0.7 } = {}) {
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; emit(ps, { x, y, z, vx: Math.cos(a) * radius / life, vy: 0.1, vz: Math.sin(a) * radius / life, life, size, size1: 0.03, color, a0: 1, a1: 0, shape: SHAPE.glow, drag: 1.5 }); }
}
/** Confetti for the happy moments (a favour done, an achievement). */
export function confetti(ps, x, y, z, { n = 26, size = 0.1 } = {}) {
  const cols = [PALETTE.pink, PALETTE.gold, PALETTE.mint, PALETTE.sky, PALETTE.lilac, PALETTE.peach];
  for (let i = 0; i < n; i++) { const a = ps.r() * 6.283, v = 0.8 + ps.r() * 1.4; emit(ps, { x, y, z, vx: Math.cos(a) * v, vy: 1.8 + ps.r() * 1.4, vz: Math.sin(a) * v, life: 1.6 + ps.r() * 0.6, size, size1: size * 0.7, color: pick(ps, cols), a0: 1, a1: 0, shape: ps.r() < 0.5 ? SHAPE.star : SHAPE.heart, grav: 3.2, drag: 0.8, additive: false, swirl: jit(ps, 3) }); }
}
/** A tiny star that keeps appearing over the thing the button would use right now. */
export function marker(ps, x, y, z) { emit(ps, { x: x + jit(ps, 0.08), y: y + 0.05, z: z + jit(ps, 0.08), vy: 0.35, life: 0.55, size: 0.04, size1: 0.2, color: PALETTE.white, a0: 1, a1: 0, shape: SHAPE.star }); }
/** One glittering mote near a thing you can use (a hint that it is special). */
export function twinkle(ps, x, y, z, color = PALETTE.gold) { emit(ps, { x: x + jit(ps, 0.2), y: y + 0.1 + ps.r() * 0.35, z: z + jit(ps, 0.2), vy: 0.12, life: 0.9 + ps.r() * 0.5, size: 0.02, size1: 0.14, color, a0: 0.9, a1: 0, shape: SHAPE.star }); }

/** Drifting ambient motes per mood. Call it every frame with the time step; it spawns around (cx, cz) at a gentle, mood-specific rate. */
export const MOODS = {
  rooftop: { rate: 5, color: [PALETTE.peach, PALETTE.pink, PALETTE.cream], kind: 'petal', vy: -0.12, h: [0.5, 4] },
  alley: { rate: 4, color: [PALETTE.gold, PALETTE.peach], kind: 'firefly', vy: 0.04, h: [0.4, 3] },
  market: { rate: 6, color: [PALETTE.pink, PALETTE.gold, PALETTE.mint, PALETTE.sky], kind: 'bokeh', vy: 0.06, h: [0.6, 3.5] },
  undercroft: { rate: 6, color: [PALETTE.mint, PALETTE.lilac, PALETTE.sky], kind: 'spore', vy: 0.1, h: [0.2, 2.5] },
  tower: { rate: 4, color: [PALETTE.sky, PALETTE.white, PALETTE.lilac], kind: 'wind', vy: 0.15, h: [0.5, 4] },
  garden: { rate: 9, color: [PALETTE.gold, PALETTE.mint, PALETTE.cream], kind: 'firefly', vy: 0.05, h: [0.3, 3] },
  cafe: { rate: 3, color: [PALETTE.peach, PALETTE.cream, PALETTE.gold], kind: 'bokeh', vy: 0.03, h: [0.5, 2.8] },
  bakery: { rate: 4, color: [PALETTE.cream, PALETTE.peach, PALETTE.gold], kind: 'bokeh', vy: 0.04, h: [0.4, 2.6] },
  library: { rate: 3, color: [PALETTE.lilac, PALETTE.cream, PALETTE.gold], kind: 'bokeh', vy: 0.02, h: [0.5, 3] },
  canal: { rate: 6, color: [PALETTE.gold, PALETTE.peach, PALETTE.sky], kind: 'firefly', vy: 0.05, h: [0.3, 3] },
  sky: { rate: 5, color: [PALETTE.white, PALETTE.gold, PALETTE.sky], kind: 'star', vy: 0.1, h: [0.4, 4] },
};
export function ambient(ps, mood, cx, cy, cz, dt, rate = 1) {
  const M = MOODS[mood]; if (!M) return; ps._amb = (ps._amb || 0) + M.rate * rate * dt;
  while (ps._amb >= 1) {
    ps._amb -= 1; const a = ps.r() * 6.283, d = 1 + ps.r() * 7, c = pick(ps, M.color), y = cy + M.h[0] + ps.r() * (M.h[1] - M.h[0]);
    const base = { x: cx + Math.cos(a) * d, y, z: cz + Math.sin(a) * d, color: c };
    if (M.kind === 'petal') emit(ps, { ...base, y: cy + 3 + ps.r() * 2, vx: 0.2 + ps.r() * 0.15, vy: M.vy, vz: jit(ps, 0.1), life: 9, size: 0.09, size1: 0.07, a0: 0.9, a1: 0.9, shape: SHAPE.heart, additive: false, swirl: jit(ps, 0.8) });
    else if (M.kind === 'wind') emit(ps, { ...base, vx: 0.6 + ps.r(), vy: M.vy * ps.r(), vz: jit(ps, 0.3), life: 3.5, size: 0.05, size1: 0.1, a0: 0.8, a1: 0, shape: SHAPE.star });
    else if (M.kind === 'star') emit(ps, { ...base, vy: M.vy, life: 3, size: 0.02, size1: 0.14, a0: 0.9, a1: 0, shape: SHAPE.star, pulse: 0.4 });
    else emit(ps, { ...base, vx: jit(ps, 0.12), vy: M.vy * (0.5 + ps.r()), vz: jit(ps, 0.12), life: 4 + ps.r() * 2.5, size: M.kind === 'bokeh' ? 0.22 : 0.1, size1: M.kind === 'bokeh' ? 0.3 : 0.14, a0: M.kind === 'bokeh' ? 0.35 : 0.8, a1: 0, shape: SHAPE.glow, pulse: 0.25, swirl: jit(ps, 0.6) });
  }
}

/** What the season lets fall or drift outdoors: blossom petals, golden pollen, tumbling leaves, snow (with gold sparkles at the festive time). */
export function seasonal(ps, kind, cx, cy, cz, dt, rate = 1, sparkle = false) {
  const R = { blossom: 6, pollen: 4, leaf: 6, snow: 14 }[kind]; if (!R) return; ps._sea = (ps._sea || 0) + R * rate * dt;
  while (ps._sea >= 1) {
    ps._sea -= 1; const a = ps.r() * 6.283, d = ps.r() * 8, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, top = cy + 3.2 + ps.r() * 2.2;
    if (kind === 'blossom') emit(ps, { x, y: top, z, vx: 0.25 + ps.r() * 0.2, vy: -0.32 - ps.r() * 0.15, vz: jit(ps, 0.15), life: 11, size: 0.11, size1: 0.1, color: pick(ps, [PALETTE.pink, PALETTE.white, PALETTE.peach]), a0: 0.95, a1: 0.9, shape: SHAPE.glow, additive: false, swirl: 0.5 });
    else if (kind === 'leaf') emit(ps, { x, y: top, z, vx: 0.3 + ps.r() * 0.3, vy: -0.45 - ps.r() * 0.2, vz: jit(ps, 0.2), life: 10, size: 0.15, size1: 0.14, color: pick(ps, [[1, 0.55, 0.22], [0.92, 0.32, 0.2], [1, 0.8, 0.3], [0.78, 0.45, 0.2]]), a0: 0.95, a1: 0.9, shape: SHAPE.glow, additive: false, swirl: 1.1 });
    else if (kind === 'snow') {
      emit(ps, { x, y: top, z, vx: jit(ps, 0.12), vy: -0.4 - ps.r() * 0.2, vz: jit(ps, 0.12), life: 11, size: 0.1, size1: 0.09, color: PALETTE.white, a0: 0.95, a1: 0.85, shape: SHAPE.glow, additive: false });
      if (sparkle && ps.r() < 0.25) emit(ps, { x, y: cy + 0.4 + ps.r() * 2.4, z, vy: 0.08, life: 1.6, size: 0.02, size1: 0.14, color: PALETTE.gold, a0: 1, a1: 0, shape: SHAPE.star, pulse: 0.4 });
    } else emit(ps, { x, y: cy + 0.4 + ps.r() * 2.6, z, vx: jit(ps, 0.1), vy: 0.05, vz: jit(ps, 0.1), life: 5, size: 0.09, size1: 0.12, color: pick(ps, [PALETTE.gold, PALETTE.cream]), a0: 0.55, a1: 0, shape: SHAPE.glow, pulse: 0.3 });
  }
}

/** Pulls every particle of a kind towards a point (the pickup flying into Dot's bag). Returns nothing; call each frame while it plays. */
export function attract(ps, x, y, z, dt, k = 14) {
  for (const p of ps.list) if (p.fly) { p.vx += (x - p.x) * k * dt; p.vy += (y - p.y) * k * dt; p.vz += (z - p.z) * k * dt; p.drag = 5; }
}

/** The breath of a place: steam from the grates and drops from the gutters near the cat. steam and drips are flat lists x, y, z; calm = less motion. */
export function breath(ps, steam, drips, cx, cz, dt, calm = false) {
  for (let i = 0; i < steam.length; i += 3) if (Math.hypot(steam[i] - cx, steam[i + 2] - cz) < 14 && ps.r() < dt * (calm ? 0.8 : 3.2)) emit(ps, { x: steam[i] + jit(ps, 0.18), y: steam[i + 1], z: steam[i + 2] + jit(ps, 0.18), vx: jit(ps, 0.05) + 0.05, vy: 0.42, life: 2.6 + ps.r(), size: 0.25, size1: 1.15, color: [0.78, 0.74, 0.92], a0: 0.13, a1: 0, shape: SHAPE.puff });
  if (calm) return;
  for (let i = 0; i < drips.length; i += 3) if (Math.hypot(drips[i] - cx, drips[i + 2] - cz) < 9 && ps.r() < dt * 1.6) for (let k = 0; k < 3; k++) emit(ps, { x: drips[i], y: drips[i + 1] * 0.2 + 0.02, z: drips[i + 2], vx: jit(ps, 0.7), vy: 0.7 + ps.r() * 0.5, vz: jit(ps, 0.7), grav: 5, life: 0.28, size: 0.035, size1: 0.015, color: PALETTE.sky, a0: 0.8, a1: 0.1, shape: SHAPE.glow });
}
