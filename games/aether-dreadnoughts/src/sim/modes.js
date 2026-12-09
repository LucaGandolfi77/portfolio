/* Match setup and rules: Sky Domination (5v5) and Zeppelin Convoy Raid (escort / intercept). */
import { World, SCORE_WIN, BEACON_PPS } from './world.js';
import { RNG } from './rng.js';
import { makeBrain, CAPTAINS } from './ai.js';
import { TIER_ALT, ARENA } from './data.js';
import { resetIds } from './ship.js';

const BEACON_R = 450, BEACON_DY = 380, CAPTURE_RATE = 0.045, TIME_LIMIT = 900;

function addIsland(w, x, z, r, bottom, top, kind) {
  w.islands.push({ x, z, r, bottom, top, kind: kind ?? w.rng.int(3), seed: w.rng.int(100000) });
}

function weightedClass(rng) {
  const r = rng.next();
  return r < 0.2 ? 'skiff' : r < 0.36 ? 'frigate' : r < 0.6 ? 'cruiser' : r < 0.76 ? 'battlecruiser' : r < 0.92 ? 'dread' : 'monitor';
}

function spawnTeam(w, team, count, classes, z, heading, opts) {
  for (let i = 0; i < count; i++) {
    const cls = classes[i] || weightedClass(w.rng);
    const x = (i - (count - 1) / 2) * 560 + w.rng.range(-80, 80);
    const brain = makeBrain(w.rng, 'captain', opts);
    const s = w.addShip({ cls, team, x, z: z + w.rng.range(-120, 120), h: heading, tier: 1, name: CAPTAINS[(i + team * 5) % CAPTAINS.length], brain, throttle: 3 });
    brain.name = s.name; s.speed = s.st.maxSpeed * 0.4;
  }
}

export function createDomination(opts = {}) {
  const w = new World(opts.seed ?? 7);
  const rng = w.rng;
  w.beacons = [
    { name: 'A', x: -1800, z: 100, y: 460, progress: 0, owner: -1, r: BEACON_R },
    { name: 'B', x: 0, z: 0, y: 520, progress: 0, owner: -1, r: BEACON_R },
    { name: 'C', x: 1800, z: -100, y: 460, progress: 0, owner: -1, r: BEACON_R }
  ];
  let tries = 0;
  while (w.islands.length < 12 && tries++ < 600) {
    const x = rng.range(-ARENA * 0.8, ARENA * 0.8), z = rng.range(-2100, 2100), r = rng.range(150, 330);
    if (w.beacons.some(b => Math.hypot(b.x - x, b.z - z) < b.r + r + 280)) continue;
    if (w.islands.some(o => Math.hypot(o.x - x, o.z - z) < o.r + r + 520)) continue;
    const top = rng.range(430, 820), thick = rng.range(180, 420);
    addIsland(w, x, z, r, top - thick, top);
  }
  const mine = [], theirs = [];
  const pc = opts.playerClass;
  if (pc) mine.push(pc);
  spawnTeam(w, 0, 5, mine, -2750, 0, { skill: opts.skill });
  spawnTeam(w, 1, 5, theirs, 2750, Math.PI, { skill: opts.skill });
  if (pc) {
    // the first allied slot becomes the player
    const idx = w.ships.findIndex(s => s.team === 0);
    const old = w.ships[idx];
    const p = w.addShip({ cls: pc, team: 0, x: 0, z: -2750, h: 0, tier: 1, up: opts.up, figurehead: opts.figurehead, isPlayer: true, name: 'You', throttle: 3 });
    p.speed = p.st.maxSpeed * 0.4;
    w.ships.splice(w.ships.indexOf(old), 1); w.map.delete(old.id);
    w.ships.splice(idx, 0, w.ships.pop());
  }
  w.mode = {
    id: 'domination',
    update(w, dt) {
      for (const b of w.beacons) {
        let c0 = 0, c1 = 0;
        for (const s of w.ships) {
          if (!s.alive || s.cls === 'zeppelin') continue;
          if (Math.hypot(s.x - b.x, s.z - b.z) < b.r && Math.abs(s.y - b.y) < BEACON_DY) { if (s.team === 0) c0++; else c1++; }
        }
        const net = Math.max(-3, Math.min(3, c0 - c1));
        if (net !== 0 && !(c0 && c1)) {
          const before = b.owner;
          b.progress = Math.max(-1, Math.min(1, b.progress + net * CAPTURE_RATE * dt));
          if (b.owner === 0 && b.progress < 0.98) b.owner = -1;
          if (b.owner === 1 && b.progress > -0.98) b.owner = -1;
          if (b.progress >= 1) b.owner = 0; else if (b.progress <= -1) b.owner = 1;
          if (b.owner !== before && b.owner >= 0) w.events.push({ t: 'captured', name: b.name, team: b.owner });
          if (b.owner !== before && b.owner < 0 && before >= 0) w.events.push({ t: 'lost', name: b.name, team: before });
        }
        if (b.owner >= 0) w.score[b.owner] += BEACON_PPS * dt;
      }
    },
    check(w) {
      if (w.score[0] >= SCORE_WIN) return { winner: 0, reason: 'points' };
      if (w.score[1] >= SCORE_WIN) return { winner: 1, reason: 'points' };
      if (!w.teamAlive(1)) return { winner: 0, reason: 'fleet' };
      if (!w.teamAlive(0)) return { winner: 1, reason: 'fleet' };
      if (w.time > TIME_LIMIT) return { winner: w.score[0] >= w.score[1] ? 0 : 1, reason: 'time' };
      return null;
    }
  };
  return w;
}

export function pathX(z) { return 430 * Math.sin(z / 950) + 160 * Math.sin(z / 410 + 1); }

export function createConvoy(opts = {}) {
  const kind = opts.kind || 'escort';
  const w = new World(opts.seed ?? 11);
  const rng = w.rng;
  for (let z = -2900; z <= 3000; z += 300) {
    for (const side of [-1, 1]) {
      const off = rng.range(620, 820), r = rng.range(170, 290), top = rng.range(560, 840);
      addIsland(w, pathX(z) + side * off + rng.range(-40, 40), z + rng.range(-70, 70), r, top - rng.range(320, 460), top);
    }
    if (rng.next() < 0.5) {                                   // low stalactite: fly over it, or around
      const side = rng.sign();
      addIsland(w, pathX(z) + side * rng.range(260, 380), z + 150, rng.range(110, 160), 100, rng.range(300, 370));
    }
  }
  const cargoTeam = kind === 'escort' ? 0 : 1;
  const cargo = w.addShip({ cls: 'zeppelin', team: cargoTeam, x: pathX(-3000), z: -3000, h: 0, tier: 1, name: 'Bullion Zeppelin', brain: { type: 'cargo' }, throttle: 5 });
  cargo.speed = cargo.st.maxSpeed;
  w.cargo = cargo;
  const pc = opts.playerClass || 'cruiser';
  if (opts.playerClass !== null) {
    if (kind === 'escort') w.addShip({ cls: pc, team: 0, x: pathX(-3150) + 120, z: -3150, h: 0, tier: 1, up: opts.up, figurehead: opts.figurehead, isPlayer: true, name: 'You', throttle: 3 });
    else w.addShip({ cls: pc, team: 0, x: pathX(-900), z: -900, h: 0, tier: 1, up: opts.up, figurehead: opts.figurehead, isPlayer: true, name: 'You', throttle: 3 });
  }
  const addAI = (cls, team, x, z, over) => {
    const b = makeBrain(rng, 'captain', over);
    const s = w.addShip({ cls, team, x, z, h: team === 1 && kind === 'escort' ? Math.PI : 0, tier: 1, brain: b, name: CAPTAINS[rng.int(CAPTAINS.length)], throttle: 4 });
    b.name = s.name; s.speed = s.st.maxSpeed * 0.5;
    return s;
  };
  if (kind === 'intercept') {
    addAI('cruiser', 1, pathX(-2800) + 160, -2820, { aggr: 0.5, role: 'escort', skill: opts.skill });
    addAI('skiff', 1, pathX(-2800) - 180, -2850, { aggr: 0.7, role: 'escort', skill: opts.skill });
    addAI('skiff', 1, pathX(-3000) + 60, -3200, { aggr: 0.6, role: 'escort', skill: opts.skill });
  }
  const waves = kind === 'escort' ? [
    { t: 12, ships: ['skiff', 'skiff'] }, { t: 55, ships: ['cruiser', 'skiff'] }, { t: 105, ships: ['dread', 'skiff'] }, { t: 150, ships: ['cruiser', 'cruiser', 'skiff'] }
  ] : [];
  let wave = 0;
  w.mode = {
    id: kind, kind, dir: 1, pathX, hunt: kind === 'intercept', waves,
    goal(w, s, b, out) {
      if (!w.cargo.alive) return false;
      if (s.team === w.cargo.team) {                            // escort: hold station ahead-side of the cargo
        out.x = w.cargo.x + b.side * 420; out.z = w.cargo.z + 350; return true;
      }
      if (b.raider) { out.x = w.cargo.x; out.z = w.cargo.z; return true; }
      out.x = w.cargo.x - b.side * 400; out.z = w.cargo.z + 250; return true;
    },
    update(w, dt) {
      if (kind === 'escort' && wave < waves.length && w.time > waves[wave].t && w.cargo.z < 2300) {
        const wv = waves[wave++];
        wv.ships.forEach((cls, i) => {
          const z = Math.min(3050, w.cargo.z + 2100 + i * 220);
          const s = addAI(cls, 1, pathX(z) + (i % 2 ? 260 : -260), z, { aggr: 0.85, raider: true, skill: opts.skill });
          s.brain.raider = true;
        });
        w.events.push({ t: 'wave', n: wave });
      }
    },
    check(w) {
      const p = w.player;
      if (p && !p.alive) return { winner: 1, reason: 'ship lost' };
      if (!w.cargo.alive) return { winner: kind === 'escort' ? 1 : 0, reason: 'cargo destroyed' };
      if (w.cargo.z > 3050) return { winner: kind === 'escort' ? 0 : 1, reason: 'cargo escaped the canyon' };
      if (w.time > 700) return { winner: kind === 'escort' ? 1 : 1, reason: 'time' };
      return null;
    }
  };
  return w;
}

export function createMatch(mode, opts = {}) {
  resetIds();
  return mode === 'domination' ? createDomination(opts) : createConvoy({ ...opts, kind: mode === 'intercept' ? 'intercept' : 'escort' });
}
