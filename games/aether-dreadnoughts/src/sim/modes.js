/* Match setup and rules: Sky Domination (5v5) and Zeppelin Convoy Raid (escort / intercept). */
import { World, SCORE_WIN, BEACON_PPS } from './world.js';
import { RNG } from './rng.js';
import { makeBrain, CAPTAINS } from './ai.js';
import { TIER_ALT, ARENA, SEA_Y } from './data.js';
import { resetIds } from './ship.js';
import { applyTheater } from './theaters.js';

const BEACON_R = 450, BEACON_DY = 380, CAPTURE_RATE = 0.045, TIME_LIMIT = 900;

function addIsland(w, x, z, r, bottom, top, kind) {
  w.islands.push({ x, z, r, bottom, top, kind: kind ?? w.rng.int(3), seed: w.rng.int(100000) });
}

function weightedClass(rng) {
  const r = rng.next();
  return r < 0.2 ? 'skiff' : r < 0.36 ? 'frigate' : r < 0.6 ? 'cruiser' : r < 0.76 ? 'battlecruiser' : r < 0.92 ? 'dread' : 'monitor';
}

function weightedNaval(rng) {
  const r = rng.next();
  return r < 0.3 ? 'destroyer' : r < 0.6 ? 'lcruiser' : r < 0.86 ? 'hcruiser' : 'battleship';
}

function spawnTeam(w, team, count, classes, z, heading, opts) {
  for (let i = 0; i < count; i++) {
    const cls = classes[i] || (w.sea ? weightedNaval(w.rng) : weightedClass(w.rng));
    const x = (i - (count - 1) / 2) * 560 + w.rng.range(-80, 80);
    const brain = makeBrain(w.rng, 'captain', opts);
    const s = w.addShip({ cls, team, x, z: z + w.rng.range(-120, 120), h: heading, tier: 1, name: CAPTAINS[(i + team * 5) % CAPTAINS.length], brain, throttle: 3 });
    brain.name = s.name; s.speed = s.st.maxSpeed * 0.4;
  }
}

/* Naval Command is Domination on the sea (`opts.sea`): sea-level hulls, low rocky islets that block line of sight and scrape keels,
 * and three Anchorage buoys at the waterline. The scoring is the same, so one set of rules serves both. */
export function createDomination(opts = {}) {
  const w = new World(opts.seed ?? (opts.sea ? 9 : 7));
  const rng = w.rng;
  const sea = w.sea = !!opts.sea;
  if (sea) w.teamName = ['Meridian Fleet', 'Corsair Navy'];
  w.beacons = sea ? [
    { name: 'A', x: -1900, z: 140, y: SEA_Y + 26, progress: 0, owner: -1, r: BEACON_R },
    { name: 'B', x: 0, z: -60, y: SEA_Y + 26, progress: 0, owner: -1, r: BEACON_R },
    { name: 'C', x: 1900, z: -120, y: SEA_Y + 26, progress: 0, owner: -1, r: BEACON_R }
  ] : [
    { name: 'A', x: -1800, z: 100, y: 460, progress: 0, owner: -1, r: BEACON_R },
    { name: 'B', x: 0, z: 0, y: 520, progress: 0, owner: -1, r: BEACON_R },
    { name: 'C', x: 1800, z: -100, y: 460, progress: 0, owner: -1, r: BEACON_R }
  ];
  let tries = 0;
  while (w.islands.length < (sea ? 10 : 12) && tries++ < 600) {
    const x = rng.range(-ARENA * 0.8, ARENA * 0.8), z = rng.range(-2100, 2100), r = sea ? rng.range(90, 230) : rng.range(150, 330);
    if (w.beacons.some(b => Math.hypot(b.x - x, b.z - z) < b.r + r + (sea ? 380 : 280))) continue;
    if (w.islands.some(o => Math.hypot(o.x - x, o.z - z) < o.r + r + (sea ? 700 : 520))) continue;
    if (sea) { addIsland(w, x, z, r, SEA_Y - 60, SEA_Y + rng.range(55, 95)); continue; }
    const top = rng.range(430, 820), thick = rng.range(180, 420);
    addIsland(w, x, z, r, top - thick, top);
  }
  const mine = [], theirs = opts.foes ? opts.foes.slice() : [];
  const pc = opts.playerClass;
  if (pc) mine.push(pc);
  const allyN = opts.allies ? opts.allies.length + 1 : 5, foeN = opts.foes ? opts.foes.length : 5;
  if (opts.allies) mine.push(...opts.allies);
  spawnTeam(w, 0, allyN, mine, -2750, 0, { skill: opts.skill, personality: opts.personality });
  spawnTeam(w, 1, foeN, theirs, 2750, Math.PI, { skill: opts.foeSkill ?? opts.skill, personality: opts.foePersonality });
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

/* Shared set-up of the boss matches: an open centre, four allies (or five AI if nobody plays) and a boss with a drone launcher. */
function bossSetup(opts, bossCls, bossName, bossZ, personality, droneMul = 1) {
  const w = new World(opts.seed ?? 13);
  const rng = w.rng;
  let tries = 0;
  while (w.islands.length < 9 && tries++ < 600) {
    const x = rng.range(-ARENA * 0.75, ARENA * 0.75), z = rng.range(-1900, 1900), r = rng.range(150, 320);
    if (Math.hypot(x, z) < 700) continue;                                         // keep the centre of the arena open for the fight
    if (w.islands.some(o => Math.hypot(o.x - x, o.z - z) < o.r + r + 520)) continue;
    const top = rng.range(430, 820), thick = rng.range(180, 420);
    addIsland(w, x, z, r, top - thick, top);
  }
  const mates = opts.allies || ['cruiser', 'frigate', 'battlecruiser', 'skiff'];
  const pc = opts.playerClass;
  const mineClasses = pc ? mates.slice(0, 4) : [...mates.slice(0, 4), 'dread'];
  mineClasses.forEach((cls, i) => {
    const b = makeBrain(rng, 'captain', { skill: opts.skill, aggr: 0.45, personality: opts.personality });
    const s = w.addShip({ cls, team: 0, x: (i - 1.5) * 420 + (pc ? 300 : 0), z: -2700 + rng.range(-100, 100), h: 0, tier: 1, name: CAPTAINS[i], brain: b, throttle: 3 });
    b.name = s.name; s.speed = s.st.maxSpeed * 0.4;
  });
  if (pc) w.addShip({ cls: pc, team: 0, x: -300, z: -2750, h: 0, tier: 1, up: opts.up, figurehead: opts.figurehead, isPlayer: true, name: 'You', throttle: 3 });
  const bb = makeBrain(rng, 'captain', { aggr: 0.55, skill: 0.85, personality });
  const boss = w.addShip({ cls: bossCls, team: 1, x: 0, z: bossZ, h: Math.PI, tier: 1, name: bossName, brain: bb, throttle: 3 });
  bb.name = boss.name; boss.speed = boss.st.maxSpeed * 0.3; w.boss = boss;
  const addDrone = (cls, n) => {
    const a = rng.range(0, 6.283);
    const b = makeBrain(rng, 'captain', { aggr: 0.8, skill: opts.skill, personality: opts.foePersonality });
    const s = w.addShip({ cls, team: 1, x: boss.x + Math.cos(a) * 520, z: boss.z + Math.sin(a) * 520, h: Math.PI, tier: 1, brain: b, name: CAPTAINS[(rng.int(CAPTAINS.length) + n) % CAPTAINS.length], throttle: 4 });
    b.name = s.name; s.speed = s.st.maxSpeed * 0.5; b.drone = true; s.st.dmgMul *= droneMul;
    return s;
  };
  const live = () => { let n = 0; for (const s of w.ships) if (s.alive && s.team === 1 && s !== boss) n++; return n; };
  return { w, rng, boss, addDrone, live };
}

/* Colossus Hunt: five ships against the Brass Leviathan. Drone waves, three phases, a ring-shaped Aether pulse. */
export function createColossus(opts = {}) {
  const { w, boss, addDrone, live } = bossSetup(opts, 'colossus', 'Brass Leviathan', 2300);
  const PHASES = [{ at: 0.66, pulse: 20, wave: ['cruiser', 'skiff'], rl: 0.88 }, { at: 0.33, pulse: 13, wave: ['battlecruiser', 'frigate', 'skiff'], rl: 0.8 }];
  let nextWave = 25, nextPulse = 20, phase = 0, pulseEvery = 28;
  w.mode = {
    id: 'colossus', boss, bonus: { sov: 700, xp: 350 }, drones: addDrone,
    goal(w, s, b, out) {
      if (!boss.alive) return false;
      if (s === boss) {                                        // lumber round the centre, angling to whoever is closest
        const a = Math.atan2(boss.z, boss.x) + 0.55;
        out.x = Math.cos(a) * 1300; out.z = Math.sin(a) * 1300; return true;
      }
      if (s.team === 1) { let best = null, bd = 1e18; for (const e of w.ships) { if (!e.alive || e.team === 1) continue; const d = Math.hypot(e.x - s.x, e.z - s.z); if (d < bd) { bd = d; best = e; } } if (!best) return false; out.x = best.x; out.z = best.z; return true; }
      out.x = boss.x + b.side * 500; out.z = boss.z - 1250; return true;
    },
    update(w, dt) {
      if (!boss.alive) return;
      const hpf = boss.hp / boss.maxHp;
      if (phase < PHASES.length && hpf < PHASES[phase].at) {
        const P = PHASES[phase++];
        pulseEvery = P.pulse; boss.st.reload *= P.rl; boss.st.maxSpeed *= 1.12;
        P.wave.forEach(c => addDrone(c, phase));
        w.events.push({ t: 'phase', n: phase + 1 });
      }
      nextWave -= dt;
      if (nextWave <= 0) { nextWave = 44 - phase * 6; if (live() < 3 + phase * 2) { addDrone('skiff', 0); addDrone(phase ? 'frigate' : 'skiff', 1); w.events.push({ t: 'wave', n: 0 }); } }
      nextPulse -= dt;
      if (nextPulse <= 0) { nextPulse = pulseEvery; w.hazards.push({ k: 'pulse', x: boss.x, y: boss.y, z: boss.z, t: 0, T: 2.6, r: 820, dmg: 0.05, team: 1, follow: boss.id, ax: 0, az: 0 }); w.events.push({ t: 'warn', k: 'pulse', x: boss.x, y: 330, z: boss.z }); }
    },
    check(w) {
      const p = w.player;
      if (!boss.alive) return { winner: 0, reason: 'The Brass Leviathan is down' };
      if (p && !p.alive) return { winner: 1, reason: 'Your flagship was downed' };
      if (!w.teamAlive(0)) return { winner: 1, reason: 'The fleet is lost' };
      if (w.time > 1200) return { winner: 1, reason: 'The Leviathan endures' };
      return null;
    }
  };
  return w;
}

/* Carrier Siege: the Halcyon Matriarch keeps launching drones; its Aegis field (70% damage reduction) holds while three or more fly. */
export function createCarrier(opts = {}) {
  const { w, boss, addDrone, live } = bossSetup(opts, 'carrier', 'Halcyon Matriarch', 2200, undefined, 0.5);
  let nextLaunch = 20, phase = 0, aegisOn = false, vent = 0;
  boss.aegis = 0;
  w.mode = {
    id: 'carrier', boss, bonus: { sov: 550, xp: 280 }, drones: addDrone, aegisMin: 3,
    goal(w, s, b, out) {
      if (!boss.alive) return false;
      if (s === boss) { const a = Math.atan2(boss.z, boss.x) - 0.5; out.x = Math.cos(a) * 1500; out.z = Math.sin(a) * 1500; return true; }
      if (s.team === 1) { let best = null, bd = 1e18; for (const e of w.ships) { if (!e.alive || e.team === 1) continue; const d = Math.hypot(e.x - s.x, e.z - s.z); if (d < bd) { bd = d; best = e; } } if (!best) return false; out.x = best.x; out.z = best.z; return true; }
      out.x = boss.x + b.side * 600; out.z = boss.z - 1150; return true;
    },
    update(w, dt) {
      if (!boss.alive) { boss.aegis = 0; return; }
      const n = live();
      const on = n >= 3;
      boss.aegis = on ? 0.7 : 0;
      if (on !== aegisOn) { aegisOn = on; w.events.push({ t: 'aegis', on, x: boss.x, y: boss.y, z: boss.z }); }
      if (phase === 0 && boss.hp / boss.maxHp < 0.5) { phase = 1; boss.st.reload *= 0.85; w.events.push({ t: 'phase', n: 2 }); for (let i = 0; i < 3; i++) addDrone(i ? 'skiff' : 'frigate', i); }
      nextLaunch -= dt;
      if (nextLaunch <= 0) {
        nextLaunch = phase ? 17 : 22;
        if (n < 3 + phase * 2) { addDrone('skiff', 0); addDrone(phase ? 'frigate' : 'skiff', 1); w.events.push({ t: 'wave', n: 0 }); }
      }
    },
    check(w) {
      const p = w.player;
      if (!boss.alive) return { winner: 0, reason: 'The Halcyon Matriarch is down' };
      if (p && !p.alive) return { winner: 1, reason: 'Your flagship was downed' };
      if (!w.teamAlive(0)) return { winner: 1, reason: 'The fleet is lost' };
      if (w.time > 1100) return { winner: 1, reason: 'The Matriarch endures' };
      return null;
    }
  };
  return w;
}

/* Training Flight: a calm sky and one moored target. Nothing shoots back, the flagship cannot sink. */
export function createTraining(opts = {}) {
  const w = new World(opts.seed ?? 5);
  addIsland(w, -1500, 700, 240, 420, 700); addIsland(w, 1700, -300, 260, 380, 680);
  const pc = opts.playerClass || 'cruiser';
  const p = w.addShip({ cls: pc, team: 0, x: 0, z: -1800, h: 0, tier: 1, up: opts.up, figurehead: opts.figurehead, isPlayer: true, name: 'You', throttle: 1 });
  p.invulnerable = true;
  const target = w.addShip({ cls: 'skiff', team: 1, x: 120, z: 200, h: Math.PI, tier: 1, name: 'Target Skiff', throttle: 0 });
  target.speed = 0; target.drill = true; target.revealedUntil = 1e9; w.target = target;
  w.mode = {
    id: 'training', target,
    update() { p.fireT[0] = p.fireT[1] = 0; p.leak = 0; },
    check(w) {
      if (!target.alive) return { winner: 0, reason: 'The target is sunk. Training complete' };
      if (w.time > 1500) return { winner: 0, reason: 'Training flight over' };
      return null;
    }
  };
  return w;
}

export function createMatch(mode, opts = {}) {
  resetIds();
  const w = mode === 'domination' ? createDomination(opts) : mode === 'naval' ? createDomination({ ...opts, sea: true }) : mode === 'colossus' ? createColossus(opts) : mode === 'carrier' ? createCarrier(opts) : mode === 'training' ? createTraining(opts) : createConvoy({ ...opts, kind: mode === 'intercept' ? 'intercept' : 'escort' });
  applyTheater(w, opts.theater, mode);
  return w;
}
