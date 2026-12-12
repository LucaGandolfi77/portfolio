/* Four tiny games for the nook. Pure state machines (no DOM, no time): the screen (gameui.js) feeds them dt and pointer taps.
   Field size is W x H; every game ends with over = true and won = true/false. */
export const W = 640, H = 400;
export const GAME_IDS = ['fireflies', 'fishing', 'piano', 'yarn'];
export const NOTES = [60, 62, 64, 65, 67, 69, 71, 72];      // a C major scale for the toy piano

export function rng(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---- fireflies: tap them before the jar's time is up ---- */
export const FIREFLIES = { time: 30, count: 10, need: 6, radius: 36 };
export function createFireflies(seed = 1) {
  const r = rng(seed), flies = Array.from({ length: FIREFLIES.count }, () => ({ x: 40 + r() * (W - 80), y: 40 + r() * (H - 120), a: r() * 6.28, sp: 30 + r() * 40, ph: r() * 6.28 }));
  return { id: 'fireflies', t: FIREFLIES.time, flies, caught: 0, over: false, won: false };
}
export function stepFireflies(g, dt) {
  if (g.over) return g; g.t = Math.max(0, g.t - dt);
  for (const f of g.flies) { f.ph += dt * 2.2; f.a += Math.sin(f.ph) * dt * 1.6; f.x += Math.cos(f.a) * f.sp * dt; f.y += Math.sin(f.a) * f.sp * dt * 0.8; if (f.x < 20 || f.x > W - 20) { f.a = Math.PI - f.a; f.x = clamp(f.x, 20, W - 20); } if (f.y < 20 || f.y > H - 60) { f.a = -f.a; f.y = clamp(f.y, 20, H - 60); } }
  if (g.t <= 0 || !g.flies.length) { g.over = true; g.won = g.caught >= FIREFLIES.need; }
  return g;
}
export function tapFireflies(g, x, y) {
  if (g.over) return false; let best = -1, bd = FIREFLIES.radius;
  g.flies.forEach((f, i) => { const d = Math.hypot(f.x - x, f.y - y); if (d < bd) { bd = d; best = i; } });
  if (best < 0) return false; g.flies.splice(best, 1); g.caught++; if (!g.flies.length) { g.over = true; g.won = true; } return true;
}

/* ---- fishing: hold to raise the net, keep it around the fish ---- */
export const FISHING = { time: 40, zone: 0.26 };
export function createFishing(seed = 1) { const r = rng(seed); return { id: 'fishing', r, t: FISHING.time, pos: 0.5, vel: 0, fish: 0.5, target: 0.7, retarget: 1, progress: 0.3, over: false, won: false }; }
export function stepFishing(g, dt, holding) {
  if (g.over) return g; g.t = Math.max(0, g.t - dt);
  g.vel = clamp(g.vel + (holding ? 2.2 : -1.8) * dt, -0.9, 0.9); g.pos += g.vel * dt;
  if (g.pos < FISHING.zone / 2) { g.pos = FISHING.zone / 2; g.vel = Math.max(0, g.vel) * 0.3; } if (g.pos > 1 - FISHING.zone / 2) { g.pos = 1 - FISHING.zone / 2; g.vel = Math.min(0, g.vel) * 0.3; }
  g.retarget -= dt; if (g.retarget <= 0) { g.target = 0.08 + g.r() * 0.84; g.retarget = 0.8 + g.r() * 1.4; }
  g.fish += clamp(g.target - g.fish, -0.55 * dt, 0.55 * dt);
  const inside = Math.abs(g.fish - g.pos) <= FISHING.zone / 2; g.inside = inside;
  g.progress = clamp(g.progress + (inside ? 0.2 : -0.1) * dt, 0, 1);
  if (g.progress >= 1) { g.over = true; g.won = true; } else if (g.t <= 0) { g.over = true; g.won = false; }
  return g;
}

/* ---- piano: listen, then play the little tune back. Wrong notes only repeat it. ---- */
export const PIANO = { rounds: 5, start: 2, step: 0.55 };
export function createPiano(seed = 1) { const r = rng(seed), g = { id: 'piano', r, round: 1, seq: [], phase: 'show', i: 0, timer: 0.8, lit: null, mistakes: 0, over: false, won: false }; g.seq = Array.from({ length: PIANO.start }, () => Math.floor(r() * 8)); return g; }
export function stepPiano(g, dt) {
  if (g.over || g.phase !== 'show') return g; g.timer -= dt;
  if (g.timer <= 0) { if (g.lit === null) { if (g.i >= g.seq.length) { g.phase = 'input'; g.i = 0; g.lit = null; return g; } g.lit = g.seq[g.i]; g.timer = PIANO.step * 0.7; g.just = g.lit; } else { g.lit = null; g.i++; g.timer = PIANO.step * 0.3; } }
  return g;
}
export function pressPiano(g, k) {
  if (g.over || g.phase !== 'input') return 'free';
  if (k === g.seq[g.i]) { g.i++; if (g.i >= g.seq.length) { if (g.round >= PIANO.rounds) { g.over = true; g.won = true; return 'won'; } g.round++; g.seq.push(Math.floor(g.r() * 8)); g.phase = 'show'; g.i = 0; g.timer = 1; g.lit = null; return 'round'; } return 'ok'; }
  g.mistakes++; g.phase = 'show'; g.i = 0; g.timer = 1; g.lit = null; return 'wrong';
}

/* ---- yarn: tap near the ball to nudge it away from your paw, roll it into the basket ---- */
export const YARN = { time: 35, r: 16, push: 150, basket: { x: 560, y: 330, r: 36 } };
export function createYarn(seed = 1) { const r = rng(seed); return { id: 'yarn', t: YARN.time, ball: { x: 70 + r() * 80, y: 90 + r() * 200, vx: 0, vy: 0 }, over: false, won: false, pushes: 0 }; }
export function stepYarn(g, dt) {
  if (g.over) return g; g.t = Math.max(0, g.t - dt); const b = g.ball, f = Math.pow(0.55, dt);
  b.vx *= f; b.vy *= f; b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.x < YARN.r) { b.x = YARN.r; b.vx = Math.abs(b.vx) * 0.7; } if (b.x > W - YARN.r) { b.x = W - YARN.r; b.vx = -Math.abs(b.vx) * 0.7; }
  if (b.y < YARN.r) { b.y = YARN.r; b.vy = Math.abs(b.vy) * 0.7; } if (b.y > H - YARN.r) { b.y = H - YARN.r; b.vy = -Math.abs(b.vy) * 0.7; }
  const k = YARN.basket; if (Math.hypot(b.x - k.x, b.y - k.y) < k.r - 6 && Math.hypot(b.vx, b.vy) < 330) { g.over = true; g.won = true; } else if (g.t <= 0) { g.over = true; }
  return g;
}
export function tapYarn(g, x, y) {
  if (g.over) return false; const b = g.ball, dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy); if (d > YARN.push) return false;
  const k = (1 - d / YARN.push) * 430 + 110, n = d || 1; b.vx += (dx / n) * k; b.vy += (dy / n) * k; g.pushes++; return true;
}

export const create = (id, seed) => ({ fireflies: createFireflies, fishing: createFishing, piano: createPiano, yarn: createYarn }[id] || createFireflies)(seed);
