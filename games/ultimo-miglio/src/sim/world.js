/* Pure game simulation: no DOM, no three.js. The renderer reads `world`, the UI drains `world.events`. */
import { CITY, SIZE, CELL, NODES, RUNWAYS, BOUNDS, resolveCircle, heightBlocked, onRunway, nearestNode, path, curb, rng } from './city.js';
import { MISSIONS, CHAPTERS, PLACES, LOGBOOK } from '../data/story.js';

export const VEHICLES = {
  bike: { max: 12, accel: 6, brake: 16, turn: 2.6, r: 0.8, len: 1.2 },
  scooter: { max: 17, accel: 8, brake: 18, turn: 2.4, r: 0.85, len: 1.3 },
  car: { max: 23, accel: 9, brake: 22, turn: 2.0, r: 1.15, len: 2.6 },
  van: { max: 19, accel: 7, brake: 18, turn: 1.7, r: 1.3, len: 3.0 },
  plane: { max: 46, accel: 9, brake: 12, turn: 0.9, r: 2.2, len: 3.0 }
};
export const UPGRADES = ['engine', 'brakes', 'frame'];
export const upgradeCost = (level) => 60 + level * 90;
export const TAKEOFF_SPEED = 25;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export function newSave() {
  return { progress: 0, money: 0, planes: [], up: { engine: 0, brakes: 0, frame: 0 }, finished: false, fines: 0 };
}

/* 30 paper planes: 24 on the ground around town, 6 up in the sky */
export const PAPER = (() => {
  const rand = rng(88);
  const out = [];
  const used = new Set();
  const spots = CITY.blocks.filter((b) => b.kind !== 'warehouse');
  while (out.length < 24) {
    const b = spots[Math.floor(rand() * spots.length)];
    const key = `${b.i},${b.j}`;
    if (used.has(key)) continue;
    used.add(key);
    const open = b.kind === 'park' || b.kind === 'market';
    // open blocks hide them inside; elsewhere between the buildings, reachable on foot
    const p = open ? { x: b.x + (rand() < 0.5 ? -12 : 12), z: b.z } : curb(b.i, b.j, 'nsew'[Math.floor(rand() * 4)], 0);
    out.push({ x: p.x, z: p.z, y: 1 });
  }
  for (const [x, y, z] of [[60, 34, 60], [140, 40, 300], [300, 36, 180], [200, 60, -300], [-60, 40, 200], [200, 45, -880]]) out.push({ x, z, y });
  return out;
})();

export function createWorld(save = newSave(), { seed = 5, traffic = true } = {}) {
  const rand = rng(seed);
  const w = {
    save, time: 0, events: [],
    player: { mode: 'drive', x: 0, z: 0, h: 0, v: 0 },
    car: { kind: 'bike', x: 0, z: 0, y: 0, h: 0, v: 0, vy: 0, air: false, steer: 0 },
    mission: null, whistles: 0, hidden: 0, wardens: [], traffic: [], walkers: [], rival: null, cooldown: 0
  };
  const emit = (type, data = {}) => w.events.push({ type, ...data });

  w.nextMission = () => MISSIONS[w.save.progress] || null;
  w.chapter = () => (w.nextMission() ? w.nextMission().chapter : CHAPTERS.length - 1);
  w.owned = () => {
    if (w.save.finished) return ['bike', 'scooter', 'car', 'van', 'plane'];
    return [...new Set(CHAPTERS.slice(0, w.chapter() + 1).map((c) => c.vehicle))];
  };

  w.placeVehicle = (kind, at, h = 0) => {
    Object.assign(w.car, { kind, x: at.x, z: at.z, y: 0, h, v: 0, vy: 0, air: false });
    Object.assign(w.player, { mode: 'drive', x: at.x, z: at.z, h, v: 0 });
  };

  /* park the chapter vehicle on the road next to a place */
  w.spawnFor = (kind, at, back = 0) => {
    if (kind === 'plane') return w.placeVehicle('plane', { x: RUNWAYS.home.x, z: RUNWAYS.home.z + RUNWAYS.home.len / 2 - 14 }, Math.PI);
    if (at.x > SIZE) return w.placeVehicle(kind, { x: at.x + 12, z: at.z + 4 }, Math.PI / 2);
    const road = { x: at.x, z: Math.round(at.z / CELL) * CELL };
    if (Math.abs(road.z - at.z) > 7) { road.x = Math.round(at.x / CELL) * CELL; road.z = at.z; return w.placeVehicle(kind, road, 0); }
    return w.placeVehicle(kind, { x: road.x - back, z: road.z }, Math.PI / 2);
  };

  /* between missions you drive to the giver: an aeroplane cannot reach the club door */
  const waitFor = (next) => {
    const kind = CHAPTERS[next.chapter].vehicle;
    w.spawnFor(kind === 'plane' ? 'car' : kind, next.at, 14);
  };

  w.switchVehicle = (kind) => {
    if (w.mission || !w.owned().includes(kind) || w.car.air) return false;
    w.spawnFor(kind, w.player.x > SIZE ? PLACES.club : { x: w.player.x, z: w.player.z });
    return true;
  };

  w.unstick = () => {
    if (w.car.kind === 'plane') return w.spawnFor('plane', PLACES.club);
    const n = NODES[nearestNode(w.player.x, w.player.z)];
    if (w.player.x > SIZE + 6) return w.placeVehicle(w.car.kind, { x: 412, z: 160 }, Math.PI / 2);
    w.placeVehicle(w.car.kind, n, n.links.length ? Math.atan2(NODES[n.links[0]].x - n.x, NODES[n.links[0]].z - n.z) : 0);
  };

  /* ---- missions ---- */
  w.marker = () => {
    const m = w.mission;
    if (!m) { const n = w.nextMission(); return n ? { x: n.at.x, z: n.at.z, y: 0, r: 5, start: true } : null; }
    const s = m.def.steps[m.step];
    if (s.type === 'go') return { x: s.at.x, z: s.at.z, y: 0, r: s.r };
    if (s.type === 'race') return { ...s.points[m.index], y: 0, r: 7 };
    if (s.type === 'items') {
      const left = s.points.filter((_, k) => !m.got.has(k)).sort((a, b) => dist(a, w.player) - dist(b, w.player))[0];
      return left ? { ...left, y: 0, r: 4 } : null;
    }
    if (s.type === 'rings') { const [x, y, z] = s.rings[m.index]; return { x, y, z, r: 11, ring: true }; }
    if (s.type === 'land') { const r = RUNWAYS[s.runway]; return { x: r.x, z: r.z, y: 0, r: r.w, land: true }; }
    return null;
  };

  const enterStep = () => {
    const m = w.mission, s = m.def.steps[m.step];
    m.index = 0; m.got = new Set();
    if (s.type === 'lose') { w.whistles = 2; w.hidden = 0; emit('whistle'); spawnWardens(); }
    if (s.type === 'race') {
      const from = { x: w.car.x, z: w.car.z };
      w.rival = { x: from.x, z: from.z + 3, h: 0, k: 0, route: [], speed: s.speed };
      for (const p of s.points) {
        const prev = w.rival.route.length ? w.rival.route[w.rival.route.length - 1] : from;
        const nodes = path(nearestNode(prev.x, prev.z), nearestNode(p.x, p.z)).map((n) => ({ x: NODES[n].x, z: NODES[n].z }));
        w.rival.route.push(...nodes, { x: p.x, z: p.z, gate: true });
      }
      w.rival.gates = 0;
    }
  };

  w.startMission = () => {
    const def = w.nextMission();
    if (!def || w.mission) return false;
    w.mission = { def, step: 0, t: 0, damage: 0, index: 0, got: new Set() };
    w.whistles = 0; w.wardens = [];
    w.spawnFor(CHAPTERS[def.chapter].vehicle, def.at);
    enterStep();
    emit('start', { mission: def });
    return true;
  };

  const endMission = () => { w.mission = null; w.rival = null; w.cooldown = 2.5; };
  w.abort = () => { if (w.mission) { endMission(); w.whistles = 0; w.wardens = []; w.unstick(); } };
  const fail = (reason) => {
    const def = w.mission.def;
    endMission(); w.whistles = 0; w.wardens = [];
    emit('fail', { reason, mission: def });
  };

  const advance = () => {
    const m = w.mission;
    m.step += 1;
    w.rival = null;
    if (m.step < m.def.steps.length) { emit('step'); enterStep(); return; }
    const def = m.def;
    endMission();
    w.whistles = 0; w.wardens = [];
    const chapterBefore = def.chapter;
    w.save.progress += 1;
    w.save.money += def.pay;
    if (w.save.progress >= MISSIONS.length) w.save.finished = true;
    emit('win', { mission: def, pay: def.pay, chapter: w.nextMission() && w.nextMission().chapter !== chapterBefore ? w.nextMission().chapter : null, ending: w.save.progress === MISSIONS.length });
    const next = w.nextMission();
    if (next && (next.chapter !== chapterBefore || w.car.kind === 'plane')) waitFor(next);
    else if (!next && w.car.kind === 'plane') w.spawnFor('car', PLACES.club);
  };

  /* ---- authorities ---- */
  const whistle = (why) => {
    if (w.cooldown > 0 || w.car.kind === 'plane' || w.player.mode !== 'drive') return;
    w.cooldown = 3;
    w.whistles = Math.min(3, w.whistles + 1);
    w.hidden = 0;
    emit('whistle', { why });
    if (w.mission?.def.noWhistle) return fail('whistle');
    spawnWardens();
  };
  function spawnWardens() {
    while (w.wardens.length < w.whistles) {
      const far = NODES.filter((n) => { const d = dist(n, w.player); return d > 90 && d < 160; });
      const n = far[Math.floor(rand() * far.length)] || NODES[0];
      w.wardens.push({ x: n.x, z: n.z, h: 0, v: 0, route: [], think: 0, touch: 0 });
    }
  }

  const driveAlong = (a, speed, dt) => {
    const t = a.route[0];
    if (!t) return;
    const dx = t.x - a.x, dz = t.z - a.z, d = Math.hypot(dx, dz);
    const step = speed * dt;
    if (d <= step + 0.5) { a.route.shift(); if (t.gate) a.gates = (a.gates || 0) + 1; return; }
    a.x += (dx / d) * step; a.z += (dz / d) * step;
    a.h += angleDiff(Math.atan2(dx, dz), a.h) * Math.min(1, dt * 8);
  };

  function stepWardens(dt) {
    if (!w.whistles) { w.wardens = []; return; }
    const target = w.player;
    let nearest = Infinity;
    for (const a of w.wardens) {
      a.think -= dt;
      const d = dist(a, target);
      nearest = Math.min(nearest, d);
      if (d < 30) a.route = [{ x: target.x, z: target.z }];
      else if (a.think <= 0 || !a.route.length) {
        a.think = 1.2;
        a.route = path(nearestNode(a.x, a.z), nearestNode(target.x, target.z)).slice(1).map((n) => ({ x: NODES[n].x, z: NODES[n].z }));
      }
      driveAlong(a, 8.5 + w.whistles * 1.5, dt);
      a.touch = d < 2.8 && Math.abs(w.player.v) < 4 ? a.touch + dt : 0;
      if (a.touch > 1.1) {
        const fine = Math.min(w.save.money, 8 + w.whistles * 6);
        w.save.money -= fine; w.save.fines += 1;
        w.whistles = 0; w.wardens = [];
        w.car.v = 0; w.player.v = 0;
        emit('fined', { fine });
        if (w.mission?.def.steps[w.mission.step].type === 'lose') fail('caught');
        return;
      }
    }
    // out of sight, or home safe in Oreste's yard
    const safe = dist(target, PLACES.garage) < 9 && w.mission?.def.steps[w.mission.step].type !== 'lose';
    w.hidden = nearest > 55 ? w.hidden + dt : Math.max(0, w.hidden - dt);
    if (w.hidden > 7 || safe) {
      w.whistles = 0; w.wardens = []; w.hidden = 0;
      emit('escaped');
      if (w.mission?.def.steps[w.mission.step].type === 'lose') advance();
    }
  }

  /* ---- traffic and passers-by ---- */
  const laneTarget = (from, to) => {
    const a = NODES[from], b = NODES[to];
    const dx = Math.sign(b.x - a.x), dz = Math.sign(b.z - a.z);
    return { ox: -dz * 3, oz: dx * 3 };
  };
  if (traffic) {
    for (let k = 0; k < 22; k++) {
      const from = Math.floor(rand() * NODES.length);
      const to = NODES[from].links[Math.floor(rand() * NODES[from].links.length)];
      w.traffic.push({ from, to, t: rand(), x: 0, z: 0, h: 0, v: 0, speed: 6 + rand() * 3, model: k % 9 === 0 ? 'bus' : ['traffic_a', 'traffic_b', 'traffic_c'][k % 3] });
    }
    for (let k = 0; k < 40; k++) {
      const b = CITY.blocks[Math.floor(rand() * CITY.blocks.length)];
      w.walkers.push({ bx: b.x, bz: b.z, s: rand() * 104, dir: rand() < 0.5 ? 1 : -1, x: 0, z: 0, h: 0, hop: 0, model: ['walker_a', 'walker_b', 'walker_c'][k % 3] });
    }
  }

  function stepTraffic(dt) {
    for (const c of w.traffic) {
      const a = NODES[c.from], b = NODES[c.to];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
      const px = w.player.mode === 'drive' ? w.car.x : w.player.x, pz = w.player.mode === 'drive' ? w.car.z : w.player.z;
      const ahead = (px - c.x) * dx + (pz - c.z) * dz, side = Math.abs((px - c.x) * dz - (pz - c.z) * dx);
      const blocked = !w.car.air && ahead > 0 && ahead < 8 && side < 2.4;
      c.v += ((blocked ? 0 : c.speed) - c.v) * Math.min(1, dt * 4);
      c.t += (c.v * dt) / len;
      if (c.t >= 1) {
        const options = b.links.filter((n) => n !== c.from);
        c.from = c.to; c.to = options.length ? options[Math.floor(rand() * options.length)] : a === b ? c.from : NODES.indexOf(a);
        c.t = 0;
        continue;
      }
      const o = laneTarget(c.from, c.to);
      const tx = a.x + (b.x - a.x) * c.t + o.ox, tz = a.z + (b.z - a.z) * c.t + o.oz;
      // ease round corners
      const k = c.x === 0 && c.z === 0 ? 1 : Math.min(1, dt * 6);
      c.x += (tx - c.x) * k; c.z += (tz - c.z) * k;
      c.h += angleDiff(Math.atan2(dx, dz), c.h) * Math.min(1, dt * 7);
    }
    for (const p of w.walkers) {
      p.s = (p.s + p.dir * 1.3 * dt + 104) % 104;
      const side = Math.floor(p.s / 26), u = (p.s % 26) - 13;
      const q = [[u, -13], [13, u], [-u, 13], [-13, -u]][side];
      p.hop = Math.max(0, p.hop - dt);
      let ox = 0, oz = 0;
      if (p.hop > 0) { const k = Math.sin((p.hop / 0.8) * Math.PI) * 2; ox = p.ox * k; oz = p.oz * k; }
      p.x = p.bx + q[0] + ox; p.z = p.bz + q[1] + oz;
      p.h = Math.atan2([1, 0, -1, 0][side] * p.dir, [0, 1, 0, -1][side] * p.dir);
    }
  }

  /* ---- movement ---- */
  const damage = (amount) => {
    const m = w.mission;
    if (!m) return;
    if (m.def.fragile) {
      m.damage += amount / (1 + 0.25 * w.save.up.frame);
      if (m.damage >= 100) fail('broken');
    }
  };

  function stepGround(dt, input) {
    const c = w.car, spec = VEHICLES[c.kind];
    const max = spec.max * (1 + 0.08 * w.save.up.engine);
    const brake = spec.brake * (1 + 0.12 * w.save.up.brakes);
    const before = c.v;
    if (input.gas) c.v += (c.v < 0 ? brake : spec.accel * (1 - Math.max(0, c.v) / (max * 1.15))) * dt;
    if (input.brake) c.v -= (c.v > 0.3 ? brake : spec.accel * 0.6) * dt;
    if (!input.gas && !input.brake) c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 3 * dt);
    c.v = clamp(c.v, -5, max);
    if (input.brake && before > 14) damage(14 * dt);
    c.steer += (input.steer - c.steer) * Math.min(1, dt * 10);
    const grip = Math.min(1, Math.abs(c.v) / 5) * (1 - 0.35 * Math.min(1, Math.abs(c.v) / max));
    c.h -= c.steer * spec.turn * grip * Math.sign(c.v || 1) * dt;
    if (Math.abs(c.steer) * Math.abs(c.v) > 14) damage(10 * dt);
    let x = c.x + Math.sin(c.h) * c.v * dt, z = c.z + Math.cos(c.h) * c.v * dt;
    // two circles: nose and tail
    for (const off of [spec.len / 2, -spec.len / 2]) {
      const px = x + Math.sin(c.h) * off, pz = z + Math.cos(c.h) * off;
      const r = resolveCircle(px, pz, spec.r);
      if (!r.hit) continue;
      x += r.x - px; z += r.z - pz;
      const into = Math.abs(Math.sin(c.h) * r.nx + Math.cos(c.h) * r.nz) * Math.abs(c.v);
      if (into > 3) { emit('crash', { force: into }); damage(into * 3); }
      c.v *= 1 - Math.min(0.9, (into / (Math.abs(c.v) + 0.01)) * 0.7);
    }
    c.x = clamp(x, -140, 500); c.z = clamp(z, -140, 495);

    for (const t of w.traffic) {
      const d = Math.hypot(t.x - c.x, t.z - c.z), min = spec.r + 1.5;
      if (d >= min || d < 1e-4) continue;
      c.x += ((c.x - t.x) / d) * (min - d); c.z += ((c.z - t.z) / d) * (min - d);
      if (Math.abs(c.v) > 6) { emit('crash', { force: Math.abs(c.v) }); damage(Math.abs(c.v) * 2.5); whistle('crash'); }
      c.v *= 0.4;
    }
    for (const p of w.walkers) {
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      if (d < 2.6 && p.hop === 0 && Math.abs(c.v) > 4) {
        // nobody gets hurt: they always leap clear, but a fast pass is reported
        p.hop = 0.8; p.ox = (p.x - c.x) / (d || 1); p.oz = (p.z - c.z) / (d || 1);
        emit('hop');
        if (Math.abs(c.v) > 9 && d < 2) whistle('walker');
      }
    }
    w.player.x = c.x; w.player.z = c.z; w.player.h = c.h; w.player.v = c.v;
  }

  function stepFlight(dt, input) {
    const c = w.car, spec = VEHICLES.plane;
    const max = spec.max * (1 + 0.05 * w.save.up.engine);
    if (input.gas) c.v += spec.accel * dt;
    if (input.brake) c.v -= spec.brake * (c.air ? 0.8 : 1.4) * dt;
    if (!input.gas && !input.brake) c.v += c.air ? (30 - c.v) * 0.15 * dt : -Math.min(c.v, 2 * dt);
    c.v = clamp(c.v, 0, max);
    c.steer += (input.steer - c.steer) * Math.min(1, dt * 6);
    const storm = w.mission?.def.storm && c.air ? Math.sin(w.time * 1.7) * 0.12 + Math.sin(w.time * 0.6) * 0.1 : 0;
    c.h -= (c.steer * spec.turn * (c.air ? 1 : Math.min(1, c.v / 8)) + storm * 0.5) * dt;
    if (!c.air) {
      c.y = 0; c.vy = 0;
      if (c.v >= TAKEOFF_SPEED && input.pitch > 0.3) { c.air = true; c.vy = 5; emit('takeoff'); }
    } else {
      let vy = input.pitch * 13;
      if (c.v < 22) vy = Math.min(vy, -(22 - c.v) * 0.5);
      c.vy += (vy + storm * 8 - c.vy) * Math.min(1, dt * 3);
      c.y = Math.min(120, c.y + c.vy * dt);
    }
    c.x += Math.sin(c.h) * c.v * dt; c.z += Math.cos(c.h) * c.v * dt;
    if (c.x < BOUNDS.x0 || c.x > BOUNDS.x1 || c.z < BOUNDS.z0 || c.z > BOUNDS.z1) {
      // the wind turns the aircraft back toward town
      c.x = clamp(c.x, BOUNDS.x0, BOUNDS.x1); c.z = clamp(c.z, BOUNDS.z0, BOUNDS.z1);
      c.h += angleDiff(Math.atan2(200 - c.x, -200 - c.z), c.h) * Math.min(1, dt * 3);
    }
    if (c.air && c.y <= 0) {
      const strip = onRunway(c.x, c.z);
      if (strip && c.vy > -7.5 && c.v < 36) { c.air = false; c.y = 0; emit('touchdown'); }
      else {
        c.y = 14; c.vy = 6; c.v = Math.max(c.v, 28);
        emit('bounce', { why: strip ? 'hard' : 'offfield' });
      }
    } else if (!c.air && c.v > 12 && !onRunway(c.x, c.z)) {
      c.v -= 14 * dt;
    }
    if (heightBlocked(c.x, c.y, c.z, c.air ? 3 : 1.5)) {
      emit('crash', { force: c.v });
      if (c.air) { c.y += 22; c.vy = 4; c.v = Math.max(24, c.v * 0.7); }
      else { c.x -= Math.sin(c.h) * 4; c.z -= Math.cos(c.h) * 4; c.v = 0; }
    }
    w.player.x = c.x; w.player.z = c.z; w.player.h = c.h; w.player.v = c.v;
  }

  function stepFoot(dt, input) {
    const p = w.player, m = input.move || { x: 0, z: 0 };
    const mag = Math.min(1, Math.hypot(m.x, m.z));
    p.v = mag * 6.5;
    if (mag < 0.05) return;
    p.h = Math.atan2(m.x, m.z);
    const r = resolveCircle(p.x + Math.sin(p.h) * p.v * dt, p.z + Math.cos(p.h) * p.v * dt, 0.45);
    const strip = r.z < -600; // Colle Alto
    p.x = clamp(r.x, -140, 500); p.z = strip ? r.z : clamp(r.z, -140, 495);
  }

  /* what the context button would do right now */
  w.action = () => {
    if (w.player.mode === 'drive') return Math.abs(w.car.v) < 3 && !w.car.air ? 'exit' : null;
    return dist(w.player, w.car) < 4.5 ? 'enter' : null;
  };
  w.doAction = () => {
    const a = w.action();
    if (a === 'exit') {
      const c = w.car;
      const out = resolveCircle(c.x + Math.cos(c.h) * 2.2, c.z - Math.sin(c.h) * 2.2, 0.45);
      c.v = 0;
      Object.assign(w.player, { mode: 'foot', x: out.x, z: out.z, v: 0 });
    } else if (a === 'enter') {
      Object.assign(w.player, { mode: 'drive', x: w.car.x, z: w.car.z, h: w.car.h });
    }
    return a;
  };

  function collect() {
    const p = w.player, y = p.mode === 'drive' ? w.car.y : 0;
    PAPER.forEach((q, k) => {
      if (w.save.planes.includes(k)) return;
      const high = q.y > 5;
      if (Math.hypot(q.x - p.x, q.z - p.z) > (high ? 9 : 2.6) || Math.abs(q.y - y) > (high ? 8 : 2.5)) return;
      w.save.planes.push(k);
      w.save.money += 5;
      const n = w.save.planes.length;
      emit('paper', { count: n, page: n % 5 === 0 ? LOGBOOK[n / 5 - 1] : null });
    });
  }

  function stepMission(dt) {
    const m = w.mission;
    const p = w.player;
    if (!m) {
      const next = w.nextMission();
      if (next && w.cooldown <= 0 && !w.car.air && Math.abs(p.v) < 14 && dist(p, next.at) < 6) emit('offer', { mission: next });
      return;
    }
    m.t += dt;
    if (m.def.time && m.t > m.def.time) return fail('time');
    const s = m.def.steps[m.step], mark = w.marker();
    const near = mark && dist(p, mark) < mark.r;
    if (s.type === 'go') {
      if (near && (!s.foot || p.mode === 'foot') && (p.mode === 'foot' || Math.abs(p.v) < 14)) advance();
    } else if (s.type === 'items') {
      s.points.forEach((q, k) => { if (!m.got.has(k) && dist(p, q) < 4) { m.got.add(k); emit('item', { got: m.got.size, of: s.points.length }); } });
      if (m.got.size === s.points.length) advance();
    } else if (s.type === 'race') {
      const r = w.rival;
      driveAlong(r, r.speed, dt);
      if (near) { m.index += 1; emit('gate'); if (m.index >= s.points.length) return advance(); }
      if (r.gates >= s.points.length) fail('race');
    } else if (s.type === 'takeoff') {
      if (w.car.air && w.car.y > 12) advance();
    } else if (s.type === 'rings') {
      if (near && Math.abs(w.car.y - mark.y) < 11) { m.index += 1; emit('gate'); if (m.index >= s.rings.length) advance(); }
    } else if (s.type === 'land') {
      if (!w.car.air && w.car.v < 7 && onRunway(w.car.x, w.car.z) === s.runway) advance();
    }
  }

  w.step = (dt, input) => {
    w.time += dt;
    w.cooldown = Math.max(0, w.cooldown - dt);
    if (w.player.mode === 'drive') (w.car.kind === 'plane' ? stepFlight : stepGround)(dt, input);
    else stepFoot(dt, input);
    stepTraffic(dt);
    stepWardens(dt);
    collect();
    stepMission(dt);
  };

  w.buyUpgrade = (id) => {
    const level = w.save.up[id], cost = upgradeCost(level);
    if (level >= 3 || w.save.money < cost) return false;
    w.save.money -= cost; w.save.up[id] += 1;
    return true;
  };

  const next = w.nextMission();
  if (next) waitFor(next);
  else w.spawnFor('car', PLACES.trattoria);
  // do not open the first briefing before the player has seen the town
  w.cooldown = 1.5;
  return w;
}
