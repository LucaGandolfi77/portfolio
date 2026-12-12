/* Small animal friends. Pure behaviour (no three): sparrows that hop and scatter, frogs that come out in the rain, and a kitten
   that follows Pip once you have purred beside it. critterview.js draws them. */
const rng = (seed) => { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const KITTEN = { follow: 1.4, speed: 3.6, joinRange: 2.2, joinSeconds: 4, warp: 14 };
export const BIRD = { scare: 2.6, calm: 5, fly: 2.4 };
export const FROG = { scare: 1.5 };

/** Free ground spots inside the level bounds: not inside any tall box, not close to `avoid` points. Deterministic for a seed. */
export function freeSpots(L, n, seed = 1, avoid = [], clear = 1.2) {
  const r = rng(seed), b = L.bounds || { minx: -5, maxx: 5, minz: -5, maxz: 5 }, out = []; let guard = 0;
  while (out.length < n && guard++ < 400) {
    const x = b.minx + 0.8 + r() * (b.maxx - b.minx - 1.6), z = b.minz + 0.8 + r() * (b.maxz - b.minz - 1.6);
    if ((L.boxes || []).some((k) => k.top > 0.3 && x > k.minx - clear && x < k.maxx + clear && z > k.minz - clear && z < k.maxz + clear)) continue;
    if ([...avoid, ...out].some((p) => Math.hypot(p.x - x, p.z - z) < clear * 1.6)) continue;
    out.push({ x, y: 0, z });
  }
  return out;
}

export function createBird(spot, seed = 1) { const r = rng(seed); return { home: { x: spot.x, y: spot.y || 0, z: spot.z }, x: spot.x, y: spot.y || 0, z: spot.z, state: 'perch', t: r() * 3, heading: r() * 6.28, hop: 0, fly: 0, vx: 0, vz: 0, r }; }
export function stepBird(b, cat, dt) {
  const d = dist(b, cat);
  if (b.state === 'perch') {
    b.t -= dt; b.hop = Math.max(0, b.hop - dt * 4);
    if (b.t <= 0) { b.t = 1 + b.r() * 3; b.hop = 1; b.heading += (b.r() - 0.5) * 2; b.x = b.home.x + (b.r() - 0.5) * 0.5; b.z = b.home.z + (b.r() - 0.5) * 0.5; }
    if (d < BIRD.scare) { const a = Math.atan2(b.x - cat.x, b.z - cat.z); b.state = 'fly'; b.fly = BIRD.fly; b.vx = Math.sin(a) * 3.2; b.vz = Math.cos(a) * 3.2; b.heading = a; }
  } else if (b.state === 'fly') {
    b.fly -= dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y = Math.min(2.4, b.y + 3.2 * dt);
    if (b.fly <= 0) b.state = 'away';
  } else {                                                           // away: circle high until the cat is far, then glide home
    if (d > BIRD.calm) { const dx = b.home.x - b.x, dz = b.home.z - b.z, l = Math.hypot(dx, dz); if (l > 0.3) { b.x += (dx / l) * 3 * dt; b.z += (dz / l) * 3 * dt; b.heading = Math.atan2(dx, dz); } b.y = Math.max(b.home.y, b.y - 1.6 * dt * (l < 3 ? 1.5 : 0.4)); if (l <= 0.3 && b.y <= b.home.y + 0.01) { b.state = 'perch'; b.y = b.home.y; b.t = 1; } }
  }
  return b;
}

export function createFrog(spot, seed = 1) { const r = rng(seed); return { home: { x: spot.x, y: spot.y || 0, z: spot.z }, x: spot.x, y: spot.y || 0, z: spot.z, t: 1 + r() * 3, hop: 0, from: null, to: null, heading: r() * 6.28, r }; }
export function stepFrog(f, cat, dt) {
  if (f.hop > 0) { f.hop = Math.max(0, f.hop - dt / 0.45); const k = 1 - f.hop; f.x = f.from.x + (f.to.x - f.from.x) * k; f.z = f.from.z + (f.to.z - f.from.z) * k; f.y = f.home.y + Math.sin(k * Math.PI) * 0.35; if (f.hop === 0) f.y = f.home.y; return f; }
  f.t -= dt; const near = dist(f, cat) < FROG.scare;
  if (f.t <= 0 || near) {
    const a = near ? Math.atan2(f.x - cat.x, f.z - cat.z) : f.r() * 6.28, d = near ? 1 : 0.4 + f.r() * 0.5;
    let nx = f.x + Math.sin(a) * d, nz = f.z + Math.cos(a) * d; if (Math.hypot(nx - f.home.x, nz - f.home.z) > 2.2) { nx = f.home.x; nz = f.home.z; }   // stay near home
    f.from = { x: f.x, z: f.z }; f.to = { x: nx, z: nz }; f.hop = 1; f.heading = Math.atan2(nx - f.x, nz - f.z); f.t = 1.5 + f.r() * 3.5;
  }
  return f;
}

export function createKitten(spot, joined = false) { return { x: spot.x, y: spot.y || 0, z: spot.z, heading: 0, speed: 0, joined, bond: 0, anim: 'sit', hinted: false }; }
/** One step. Returns an event string: 'joined' the moment it decides to come along, 'near' once when Pip first gets close. */
export function stepKitten(k, cat, dt, purring = false) {
  const d = dist(k, cat); let ev = null;
  if (!k.joined) {
    if (d < KITTEN.joinRange * 2 && !k.hinted) { k.hinted = true; ev = 'near'; }
    if (purring && d < KITTEN.joinRange) { k.bond += dt; if (k.bond >= KITTEN.joinSeconds) { k.joined = true; ev = 'joined'; } } else k.bond = Math.max(0, k.bond - dt * 0.5);
    k.speed = 0; k.anim = 'sit'; k.heading = Math.atan2(cat.x - k.x, cat.z - k.z);
    return ev;
  }
  if (d > KITTEN.warp) { const a = cat.heading + Math.PI; k.x = cat.x + Math.sin(a) * 1.4; k.z = cat.z + Math.cos(a) * 1.4; k.y = cat.y; return ev; }
  k.y += (cat.y - k.y) * Math.min(1, dt * 6);
  if (d > KITTEN.follow) { const sp = Math.min(KITTEN.speed, 0.8 + (d - KITTEN.follow) * 2.2), dx = cat.x - k.x, dz = cat.z - k.z; k.x += (dx / d) * sp * dt; k.z += (dz / d) * sp * dt; k.heading = Math.atan2(dx, dz); k.speed = sp; k.anim = sp > 2.2 ? 'trot' : 'walk'; }
  else { k.speed = 0; k.anim = cat.speed < 0.2 ? 'sit' : 'idle'; k.heading = Math.atan2(cat.x - k.x, cat.z - k.z); }
  return ev;
}
