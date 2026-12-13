/* Pocket Tails: mini-game rules. Pure logic with no rendering: the views read `state` and feed pointer input in.
   World units are metres; z is the depth axis (towards the camera), y is up. All games are timed and last 40-60 seconds. */

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/* =============================================================================================================================== */
/* Frisbee: swipe to throw, the dog chases and catches. 10 throws. Catching in the air is worth more than a bounce.                */
export const FRISBEE = { throws: 10, field: { x: 3.2, zMin: -9, zMax: 1.5 }, g: 5.5, dogSpeed: 5.2, jumpReach: 1.5, catchR: 0.65 };

export function frisbeeNew() {
  return { name: 'frisbee', phase: 'ready', throws: 0, score: 0, caught: 0, disc: null, dog: { x: 0, z: 0, y: 0, vy: 0, state: 'wait', carry: false }, msg: '', t: 0, done: false, combo: 0 };
}
/** swipe: normalised throw from a pointer swipe. power 0..1 (swipe length), angle in radians (0 = straight ahead, + = to the right). */
export function frisbeeThrow(g, power, angle, curve = 0) {
  if (g.phase !== 'ready' || g.done) return false;
  const p = clamp(power, 0.18, 1);
  const sp = 4 + p * 8;                       // forward speed
  g.disc = { x: 0, y: 1.1, z: -0.4, vx: Math.sin(angle) * sp, vz: -Math.cos(angle) * sp, vy: 2.2 + p * 1.6, curve: clamp(curve, -1, 1) * 1.6, age: 0, landed: false, bounced: false };
  g.dog = { ...g.dog, state: 'chase', carry: false };
  g.phase = 'flying'; g.throws++; g.msg = '';
  return true;
}
function bounds(g, x, z) { return [clamp(x, -FRISBEE.field.x, FRISBEE.field.x), clamp(z, FRISBEE.field.zMin, FRISBEE.field.zMax)]; }

/** Predicts where the disc will land (the dog heads there). */
export function frisbeeLanding(d) {
  const G = FRISBEE.g;
  const tl = (d.vy + Math.sqrt(d.vy * d.vy + 2 * G * d.y)) / G;
  const x = d.x + d.vx * tl + 0.5 * d.curve * tl * tl * 0.4, z = d.z + d.vz * tl;
  const [cx, cz] = bounds(null, x, z);
  return { x: cx, z: cz, t: tl };
}

export function frisbeeStep(g, dt) {
  if (g.done) return g;
  g.t += dt;
  const dog = g.dog, d = g.disc;
  if (g.phase === 'flying' && d) {
    d.age += dt;
    d.vy -= FRISBEE.g * 0.55 * dt;               // a frisbee glides: gravity is reduced while it spins
    d.vx += d.curve * dt;
    d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
    if (d.x > FRISBEE.field.x || d.x < -FRISBEE.field.x) { d.x = clamp(d.x, -FRISBEE.field.x, FRISBEE.field.x); d.vx *= -0.3; }
    if (d.z < FRISBEE.field.zMin) { d.z = FRISBEE.field.zMin; d.vz = 0; d.vx *= 0.5; }
    const land = frisbeeLanding({ ...d, y: Math.max(0.05, d.y) });
    // the dog runs for the landing spot (or follows the disc if it is already low)
    const tx = d.y > 0.5 ? land.x : d.x, tz = d.y > 0.5 ? land.z : d.z;
    const dx = tx - dog.x, dz = tz - dog.z, dl = Math.hypot(dx, dz) || 1, sp = Math.min(FRISBEE.dogSpeed, dl / Math.max(dt, 1e-3));
    dog.x += (dx / dl) * sp * dt; dog.z += (dz / dl) * sp * dt;
    dog.face = Math.atan2(dx, -dz);
    const near = Math.hypot(d.x - dog.x, d.z - dog.z) < FRISBEE.catchR;
    if (near && d.y <= FRISBEE.jumpReach && d.y > 0.2) {          // caught in mid air: the dog jumps
      return frisbeeCatch(g, true);
    }
    if (d.y <= 0.05) {
      d.y = 0.05; d.landed = true;
      if (near) return frisbeeCatch(g, false);
      g.phase = 'chase';
      d.vy = 0; d.vx *= 0.2; d.vz *= 0.2;
    }
  } else if (g.phase === 'chase' && d) {
    d.x += d.vx * dt; d.z += d.vz * dt; d.vx *= 0.9; d.vz *= 0.9;
    const dx = d.x - dog.x, dz = d.z - dog.z, dl = Math.hypot(dx, dz) || 1;
    dog.x += (dx / dl) * FRISBEE.dogSpeed * dt; dog.z += (dz / dl) * FRISBEE.dogSpeed * dt; dog.face = Math.atan2(dx, -dz);
    if (dl < FRISBEE.catchR * 0.8) return frisbeeCatch(g, false);
    if (g.t - (d.landedAt || (d.landedAt = g.t)) > 4) { g.combo = 0; g.msg = 'miss'; return frisbeeReturnDone(g); }
  } else if (g.phase === 'return') {
    const dx = 0 - dog.x, dz = 0.2 - dog.z, dl = Math.hypot(dx, dz) || 1;
    if (dl < 0.4) return frisbeeReturnDone(g);
    const sp = FRISBEE.dogSpeed * 0.8;
    dog.x += (dx / dl) * sp * dt; dog.z += (dz / dl) * sp * dt; dog.face = Math.atan2(dx, -dz);
    if (d) { d.x = dog.x; d.z = dog.z - 0.2; d.y = 0.5; }
  }
  return g;
}
function frisbeeCatch(g, air) {
  const d = g.disc;
  const dist = Math.hypot(d.x, d.z);
  g.combo = air ? g.combo + 1 : 0;
  const pts = (air ? 2 : 1) + (dist > 5 ? 1 : 0) + (g.combo >= 3 ? 1 : 0);
  g.score += pts; g.caught++; g.msg = air ? 'air' : 'catch'; g.lastPts = pts;
  g.dog.carry = true; g.dog.state = 'return'; g.phase = 'return';
  return g;
}
function frisbeeReturnDone(g) {
  g.disc = null; g.dog.carry = false; g.dog.state = 'wait';
  if (g.throws >= FRISBEE.throws) { g.done = true; g.phase = 'done'; } else g.phase = 'ready';
  return g;
}

/* =============================================================================================================================== */
/* Laser chase (cats, but anyone can play): drag the dot; the cat stalks it and pounces when it holds still, scoring a catch.       */
export const LASER = { time: 45, field: { x: 1.5, zMin: -1.7, zMax: 1.5 }, catSpeed: 3.2 };
export function laserNew() { return { name: 'laser', time: LASER.time, score: 0, dot: { x: 0, z: 0, vx: 0, vz: 0, still: 0 }, cat: { x: 0, z: 1.2, state: 'idle', t: 0, face: 0 }, done: false, msg: '', combo: 0, cooldown: 0 }; }
export function laserSetDot(g, x, z) {
  const f = LASER.field, nx = clamp(x, -f.x, f.x), nz = clamp(z, f.zMin, f.zMax);
  g.dot.vx = nx - g.dot.x; g.dot.vz = nz - g.dot.z; g.dot.x = nx; g.dot.z = nz;
}
export function laserStep(g, dt) {
  if (g.done) return g;
  g.time -= dt;
  if (g.time <= 0) { g.time = 0; g.done = true; return g; }
  const dot = g.dot, cat = g.cat;
  const moved = Math.hypot(dot.vx, dot.vz);
  dot.still = moved < 0.004 ? dot.still + dt : 0; dot.vx = dot.vz = 0;
  g.cooldown = Math.max(0, g.cooldown - dt);
  cat.t += dt;
  const dx = dot.x - cat.x, dz = dot.z - cat.z, dl = Math.hypot(dx, dz);
  if (cat.state === 'pounce') {
    // a quick leap towards where the dot was
    const sp = (cat.pd || 0.5) / 0.45;
    if (cat.t < 0.45) { cat.x += cat.px * sp * dt; cat.z += cat.pz * sp * dt; } else {
      const caught = Math.hypot(dot.x - cat.x, dot.z - cat.z) < 0.3;
      if (caught && g.cooldown <= 0) { g.score++; g.combo++; g.msg = 'got'; g.cooldown = 0.8; } else { g.combo = 0; g.msg = 'oops'; }
      cat.state = 'idle'; cat.t = 0;
    }
  } else {
    if (dl > 0.35) { const sp = Math.min(LASER.catSpeed, dl * 3); cat.x += (dx / dl) * sp * dt; cat.z += (dz / dl) * sp * dt; cat.face = Math.atan2(dx, -dz); cat.state = 'stalk'; } else cat.state = 'idle';
    if (dl < 0.9 && dot.still > 0.35 && g.cooldown <= 0 && cat.state !== 'pounce') {
      cat.state = 'pounce'; cat.t = 0; cat.pd = dl; cat.px = dx / (dl || 1); cat.pz = dz / (dl || 1); cat.face = Math.atan2(dx, -dz);
    }
  }
  const f = LASER.field;
  cat.x = clamp(cat.x, -f.x, f.x); cat.z = clamp(cat.z, f.zMin, f.zMax);
  return g;
}

/* =============================================================================================================================== */
/* Track runner: used by Agility (hurdles, tunnels, weave poles) and the Park walk (coins, bones, friends). 3 lanes, forward auto-run. */
export const TRACK = { lanes: [-1.1, 0, 1.1], length: 120, speed0: 5.5, speedMax: 8.5 };

export function trackNew(kind, seed = 1) {
  const g = {
    name: kind, kind, lane: 1, laneX: 0, x: 0, z: 0, speed: TRACK.speed0, time: 0, score: 0, hits: 0, combo: 0, jump: 0, crawl: 0, done: false,
    items: [], msg: '', passed: 0, friends: 0, hitCd: 0, seed: seed >>> 0, finishZ: TRACK.length, lives: 3,
  };
  let r = seed >>> 0;
  const rnd = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; };
  let z = 14, lastFriend = 0;
  if (kind === 'agility') {
    while (z < TRACK.length - 8) {
      const kindO = rnd() < 0.45 ? 'hurdle' : rnd() < 0.5 ? 'tunnel' : 'weave';
      const lane = Math.floor(rnd() * 3);
      if (kindO === 'weave') { for (let i = 0; i < 3; i++) g.items.push({ type: 'pole', lane: i === 1 ? 0 : 2, z: z + i * 2.4, hit: false, done: false }); z += 7.5; } else { g.items.push({ type: kindO, lane: kindO === 'hurdle' ? lane : 99, z, hit: false, done: false }); z += 8 + rnd() * 3; }
      if (rnd() < 0.5) g.items.push({ type: 'coin', lane: Math.floor(rnd() * 3), z: z - 4, done: false });
    }
  } else {
    while (z < TRACK.length - 6) {
      const lane = Math.floor(rnd() * 3);
      const r2 = rnd();
      if (r2 < 0.14 || z - lastFriend > 30) { lastFriend = z; g.items.push({ type: 'friend', lane, z, done: false, greeted: false, id: Math.floor(rnd() * 100) }); }
      else if (r2 < 0.3) g.items.push({ type: 'puddle', lane, z, done: false });
      else { const n = 3 + Math.floor(rnd() * 3); for (let i = 0; i < n; i++) g.items.push({ type: rnd() < 0.2 ? 'bone' : 'coin', lane, z: z + i * 1.3, done: false }); z += n * 1.3; }
      z += 5 + rnd() * 4;
    }
  }
  g.items.sort((a, b) => a.z - b.z);
  return g;
}
export const trackLane = (g, dir) => { if (!g.done) g.lane = clamp(g.lane + dir, 0, 2); };
export const trackJump = (g) => { if (!g.done && g.jump <= 0 && g.crawl <= 0) g.jump = 0.62; };
export const trackCrawl = (g) => { if (!g.done && g.crawl <= 0 && g.jump <= 0) g.crawl = 0.7; };
/** Tap on a friend that is close: greet it. */
export function trackGreet(g) {
  for (const it of g.items) if (it.type === 'friend' && !it.greeted && it.z > g.z - 0.5 && it.z < g.z + 4.5) { it.greeted = true; g.friends++; g.score += 3; g.msg = 'friend'; return it; }
  return null;
}

export function trackStep(g, dt) {
  if (g.done) return g;
  g.time += dt;
  g.hitCd = Math.max(0, g.hitCd - dt);
  const targetX = TRACK.lanes[g.lane];
  g.laneX += (targetX - g.laneX) * Math.min(1, dt * 12);
  g.jump = Math.max(0, g.jump - dt); g.crawl = Math.max(0, g.crawl - dt);
  g.speed = Math.min(TRACK.speedMax, TRACK.speed0 + g.time * 0.05);
  const nz = g.z + g.speed * dt;
  for (const it of g.items) {
    if (it.done) continue;
    const near = it.z > g.z - 0.01 && it.z <= nz + 0.01;
    const sameLane = Math.abs(TRACK.lanes[it.lane] - g.laneX) < 0.7;
    if (it.type === 'coin' || it.type === 'bone') { if (it.z <= nz + 0.4 && it.z >= g.z - 0.4 && sameLane) { it.done = true; g.score += it.type === 'bone' ? 3 : 1; g.msg = 'coin'; } else if (it.z < g.z - 1) it.done = true; continue; }
    if (!near && it.z > g.z) continue;
    if (it.z < g.z - 1.2) { it.done = true; continue; }
    if (!near) continue;
    if (it.type === 'hurdle') { if (sameLane) { if (g.jump > 0.12) { it.done = true; g.score += 2; g.combo++; g.msg = 'clean'; } else { it.done = true; stumble(g); } } else { it.done = true; } }
    else if (it.type === 'tunnel') { if (g.crawl > 0.1) { it.done = true; g.score += 2; g.combo++; g.msg = 'clean'; } else { it.done = true; stumble(g); } }
    else if (it.type === 'pole') { if (Math.abs(TRACK.lanes[it.lane] - g.laneX) < 0.9) { it.done = true; stumble(g); } else { it.done = true; g.score += 1; g.msg = 'weave'; } }
    else if (it.type === 'puddle') { if (sameLane && g.jump <= 0.1) { it.done = true; g.speed *= 0.8; g.msg = 'splash'; } else { it.done = true; if (sameLane) g.score += 1; } }
    else if (it.type === 'friend') { it.done = true; }
  }
  g.z = nz;
  if (g.z >= g.finishZ) { g.done = true; g.msg = 'finish'; if (g.kind === 'agility') g.score += Math.max(0, 6 - g.hits * 2); }
  if (g.kind === 'agility' && g.hits >= 3) g.done = true;
  return g;
}
function stumble(g) { if (g.hitCd > 0) return; g.hits++; g.combo = 0; g.hitCd = 0.6; g.speed *= 0.5; g.msg = 'stumble'; g.lastHit = g.time; }

/* =============================================================================================================================== */
/* Hide and seek: the pet hides behind one of `n` spots. Tap spots to find it. Fewer taps = more points. 5 rounds.                  */
export function hideNew(seed = 1, n = 5, rounds = 5) {
  const g = { name: 'hide', n, rounds, round: 0, score: 0, spot: 0, taps: 0, found: false, tried: [], done: false, msg: '', seed: seed >>> 0 };
  hideNext(g);
  return g;
}
function nextRnd(g) { g.seed = (Math.imul(g.seed, 1664525) + 1013904223) >>> 0; return g.seed / 4294967296; }
export function hideNext(g) {
  if (g.round >= g.rounds) { g.done = true; return g; }
  g.round++; g.spot = Math.floor(nextRnd(g) * g.n); g.tapsLeft = 3; g.found = false; g.tried = []; g.msg = '';
  return g;
}
export function hideTap(g, i) {
  if (g.done || g.found || g.tried.includes(i)) return g;
  g.tried.push(i);
  if (i === g.spot) { g.found = true; g.score += g.tried.length === 1 ? 3 : g.tried.length === 2 ? 2 : 1; g.msg = 'found'; }
  else { g.tapsLeft--; g.msg = g.tapsLeft > 0 ? 'cold' : 'out'; if (g.tapsLeft <= 0) g.found = true; }
  return g;
}

/* =============================================================================================================================== */
/* Pond fishing: things float across the pond. Tap one and the pet swims out, grabs it and paddles back. 45 seconds.                */
export const POND = { time: 45, x: 3.2, zMin: -7.5, zMax: -1.2, shore: { x: 0, z: 0 }, swim: 3.0, back: 3.4, reach: 1.0, spawn: 1.5 };
const POND_ITEMS = [['stick', 1, 0.42], ['duck', 3, 0.26], ['fish', 2, 0.18], ['boot', 1, 0.1], ['gold', 8, 0.04]];
function pondRnd(g) { g.seed = (Math.imul(g.seed, 1664525) + 1013904223) >>> 0; return g.seed / 4294967296; }
export function pondNew(seed = 1) {
  const g = { name: 'pond', time: POND.time, score: 0, seed: seed >>> 0, items: [], nextId: 1, spawnT: 0.2, caught: 0, fish: 0, msg: '', lastItem: null, done: false,
    dog: { x: 0, z: 0, state: 'idle', target: null, carry: null, t: 0 } };
  for (let i = 0; i < 3; i++) pondSpawn(g, true);
  return g;
}
export function pondSpawn(g, anywhere = false) {
  let r = pondRnd(g), type = 'stick', value = 1, acc = 0;
  for (const [t, v, w] of POND_ITEMS) { acc += w; if (r <= acc) { type = t; value = v; break; } }
  const dir = pondRnd(g) < 0.5 ? 1 : -1, speed = 0.45 + pondRnd(g) * 0.5;
  const x = anywhere ? (pondRnd(g) - 0.5) * 2 * (POND.x - 0.6) : -dir * (POND.x + 0.2), z = POND.zMin + 0.6 + pondRnd(g) * (POND.zMax - POND.zMin - 1.2);
  g.items.push({ id: g.nextId++, type, value, x, z, vx: dir * speed, bob: pondRnd(g) * 6.28 });
}
/** A tap at world (x, z). Returns the item the pet goes for, or null. */
export function pondTap(g, x, z) {
  if (g.done || g.dog.state !== 'idle') return null;
  let best = null, bd = POND.reach * POND.reach;
  for (const it of g.items) { const d = (it.x - x) ** 2 + (it.z - z) ** 2; if (d < bd) { bd = d; best = it; } }
  if (!best) { g.msg = 'nothing'; return null; }
  g.dog.state = 'swim'; g.dog.target = best.id; g.dog.t = 0; g.msg = '';
  return best;
}
export function pondStep(g, dt) {
  if (g.done) return g;
  g.time = Math.max(0, g.time - dt);
  for (const it of g.items) { it.x += it.vx * dt; it.bob += dt * 2.2; }
  g.items = g.items.filter((it) => Math.abs(it.x) < POND.x + 0.6 || (g.dog.target === it.id && g.dog.state === 'swim'));
  g.spawnT -= dt;
  if (g.spawnT <= 0 && g.time > 4) { g.spawnT = POND.spawn * (0.7 + pondRnd(g) * 0.7); if (g.items.length < 6) pondSpawn(g); }
  const d = g.dog; d.t += dt;
  if (d.state === 'swim') {
    const it = g.items.find((i) => i.id === d.target);
    if (!it) { d.state = 'back'; d.carry = null; g.msg = 'lost'; }
    else {
      const dx = it.x - d.x, dz = it.z - d.z, dl = Math.hypot(dx, dz) || 1, sp = POND.swim * dt;
      if (dl <= Math.max(0.2, sp)) { d.state = 'back'; d.carry = it; g.items = g.items.filter((i) => i !== it); g.msg = ''; }
      else { d.x += (dx / dl) * sp; d.z += (dz / dl) * sp; d.face = Math.atan2(dx, -dz); }
    }
  } else if (d.state === 'back') {
    const dx = POND.shore.x - d.x, dz = POND.shore.z - d.z, dl = Math.hypot(dx, dz) || 1, sp = POND.back * dt;
    if (dl <= Math.max(0.15, sp)) {
      d.x = POND.shore.x; d.z = POND.shore.z; d.state = 'idle';
      if (d.carry) { g.score += d.carry.value; g.caught++; if (d.carry.type === 'fish') g.fish++; g.lastItem = d.carry; g.msg = 'got'; d.carry = null; }
    } else { d.x += (dx / dl) * sp; d.z += (dz / dl) * sp; d.face = Math.atan2(dx, -dz); }
  }
  if (g.time <= 0 && d.state === 'idle') g.done = true;
  if (g.time <= 0 && g.timeOver === undefined) g.timeOver = 0;
  if (g.time <= 0) { g.timeOver += dt; if (g.timeOver > 5) g.done = true; }
  return g;
}

/* =============================================================================================================================== */
/* Concert: notes fall towards a line; tap the lane when one reaches it and the pet sings that note. About 40 seconds.              */
export const CONCERT = { bpm: 96, beats: 64, lanes: 3, fall: 1.7, perfect: 0.1, good: 0.2, ok: 0.3 };
/** Three songs that get quicker and busier; the game picks one from how many concerts you have played (`concertLevel`). */
export const SONGS = [
  { id: 'lullaby', bpm: 96, rest: 0.45, double: 0.18, jump: 0 },
  { id: 'polka', bpm: 108, rest: 0.3, double: 0.3, jump: 0.2 },
  { id: 'galop', bpm: 120, rest: 0.18, double: 0.42, jump: 0.4 },
];
export const concertLevel = (plays = 0) => Math.min(SONGS.length - 1, Math.floor(plays / 3));
/** opts: level (0..2), relaxed (wider timing windows and slower notes), offset (seconds the player's taps run late; negative = early) */
export function concertNew(seed = 1, opts = {}) {
  const level = clamp(opts.level | 0, 0, SONGS.length - 1), song = SONGS[level], relaxed = !!opts.relaxed;
  const spb = 60 / song.bpm, beats = Math.round(song.bpm * 40 / 60); let r = seed >>> 0;
  const rnd = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; };
  const notes = []; let lane = 1;
  for (let b = 4; b < beats - 2; b++) {
    if (b % 2 === 1 && rnd() < song.rest) continue;             // rests on some off beats
    const step = rnd(); lane = clamp(lane + (step < 0.34 ? -1 : step < 0.67 ? 0 : 1), 0, CONCERT.lanes - 1);
    if (song.jump && rnd() < song.jump) lane = Math.floor(rnd() * CONCERT.lanes);       // leaps across the lanes
    notes.push({ t: b * spb, lane, state: 'pending' });
    if (rnd() < song.double && b < beats - 3) { lane = clamp(lane + (rnd() < 0.5 ? -1 : 1), 0, CONCERT.lanes - 1); notes.push({ t: (b + 0.5) * spb, lane, state: 'pending' }); }
  }
  const k = relaxed ? 1.6 : 1;
  return { name: 'concert', level, song: song.id, relaxed, offset: opts.offset || 0, win: { perfect: CONCERT.perfect * k, good: CONCERT.good * k, ok: CONCERT.ok * k }, fall: CONCERT.fall * (relaxed ? 1.25 : 1),
    time: 0, spb, notes, score: 0, combo: 0, best: 0, perfect: 0, good: 0, miss: 0, msg: '', lastLane: 1, done: false, end: beats * spb };
}
/** Score on a common scale: a flawless run is worth about the same on every song, and harder songs pay a little more. */
export const concertFinal = (g) => Math.round(g.score * (44 / Math.max(1, g.notes.length)) * (1 + 0.2 * g.level));
export function concertTap(g, lane) {
  if (g.done) return null;
  const now = g.time - (g.offset || 0), W = g.win || CONCERT;
  let best = null, bd = W.ok + 1e-9;
  for (const n of g.notes) { if (n.state !== 'pending' || n.lane !== lane) continue; const d = Math.abs(n.t - now); if (d < bd) { bd = d; best = n; } }
  g.lastLane = lane;
  if (!best) { g.combo = 0; g.msg = 'stray'; return null; }
  const grade = bd <= W.perfect ? 'perfect' : bd <= W.good ? 'good' : 'ok';
  best.state = grade; g.combo++; g.best = Math.max(g.best, g.combo);
  g.score += (grade === 'perfect' ? 3 : grade === 'good' ? 2 : 1) + (g.combo >= 10 ? 1 : 0);
  if (grade === 'perfect') g.perfect++; else if (grade === 'good') g.good++;
  g.msg = grade; g.lastNote = best;
  return best;
}
export function concertStep(g, dt) {
  if (g.done) return g;
  g.time += dt;
  for (const n of g.notes) if (n.state === 'pending' && g.time - (g.offset || 0) - n.t > (g.win || CONCERT).ok) { n.state = 'miss'; g.miss++; g.combo = 0; g.msg = 'miss'; }
  if (g.time >= g.end) g.done = true;
  return g;
}

/* =============================================================================================================================== */
/* Treasure hunt: tap the ground to send the pet sniffing there. The trail is cold, warm or hot; when it is right on top it digs.   */
export const SCENT = { rounds: 5, sniffs: 6, x: 3.0, zMin: -6, zMax: -0.8, found: 0.7, hot: 1.6, warm: 3.0 };
function scentRnd(g) { g.seed = (Math.imul(g.seed, 1664525) + 1013904223) >>> 0; return g.seed / 4294967296; }
export function scentNew(seed = 1) {
  const g = { name: 'scent', seed: seed >>> 0, round: 0, rounds: SCENT.rounds, score: 0, found: 0, sniffsLeft: SCENT.sniffs, trail: [], treasure: { x: 0, z: -3 }, msg: '', done: false, last: null };
  scentNext(g); return g;
}
export function scentNext(g) {
  if (g.round >= g.rounds) { g.done = true; return g; }
  g.round++; g.sniffsLeft = SCENT.sniffs; g.trail = []; g.msg = ''; g.last = null; g.over = false;
  let x, z, k = 0;
  do { x = (scentRnd(g) - 0.5) * 2 * (SCENT.x - 0.4); z = SCENT.zMin + 0.4 + scentRnd(g) * (SCENT.zMax - SCENT.zMin - 0.8); k++; } while (k < 20 && Math.hypot(x, z + 0.8) < 1.8);
  g.treasure = { x, z };
  return g;
}
export const scentHeat = (d) => (d < SCENT.found ? 'found' : d < SCENT.hot ? 'hot' : d < SCENT.warm ? 'warm' : 'cold');
export function scentSniff(g, x, z) {
  if (g.done || g.over || g.sniffsLeft <= 0) return null;
  const px = clamp(x, -SCENT.x, SCENT.x), pz = clamp(z, SCENT.zMin, SCENT.zMax), d = Math.hypot(px - g.treasure.x, pz - g.treasure.z), heat = scentHeat(d);
  g.sniffsLeft--; const s = { x: px, z: pz, heat, d, warmth: clamp(1 - d / 4.5, 0, 1) }; g.trail.push(s); g.last = s;
  if (heat === 'found') { g.score += 1 + g.sniffsLeft; g.found++; g.msg = 'found'; g.over = true; }
  else if (g.sniffsLeft <= 0) { g.msg = 'out'; g.over = true; }
  else g.msg = heat;
  return s;
}
