// Pure simulation: no DOM, no Three.js, no wall clock. Advance it with
// step(world) at a fixed TICK; mutate it only through act(world, action).
import { TICK, RULES, ENEMIES, GLYPHS, DIFFICULTIES, NIGHTS, ISLANDS } from './data.js';
import { makeRng } from './rng.js';
import { dist, distToSegment, pointInTriangle, clamp } from './geom.js';

const DEG = Math.PI / 180;

export function createWorld(opts = {}) {
  const {
    seed = 1, difficulty = 'wind', night = 0, endless = false,
    pylons = 3, glyphTier = 0, startCharge = RULES.startCharge, beaconBonus = 0, rerolls = 0,
  } = opts;
  const diff = DIFFICULTIES[difficulty] || DIFFICULTIES.wind;
  const rng = makeRng(seed);
  const nightDef = endless ? { island: rng.int(0, ISLANDS.length - 1), waves: [], endless: true } : NIGHTS[night];
  const island = ISLANDS[nightDef.island];
  const w = {
    seed, difficulty, diff, nightIndex: night, endless, nightDef, island,
    rng, t: 0, tick: 0,
    phase: 'prep', prepLeft: RULES.prepTime + (night === 0 && !endless ? 2 : 0),
    waveIndex: 0, waveCount: endless ? Infinity : nightDef.waves.length,
    beacon: { hp: diff.beacon + beaconBonus, max: diff.beacon + beaconBonus, flash: 0 },
    charge: startCharge,
    pylons: [], links: [], cages: [], enemies: [], strikes: [], queue: [],
    glyphs: [], glyphTier, offer: [], rerolls,
    events: [], nextId: 1, holdPrep: false, waveT: 0, nextGates: [],
    stats: { kills: 0, strikes: 0, moves: 0, thunders: 0, cagedKills: 0, hits: 0, waves: 0, overcharges: 0 },
    timers: { lantern: 0 },
  };
  for (let i = 0; i < pylons; i++) addPylon(w, i, pylons);
  queueWave(w);
  return w;
}

function addPylon(w, i, n) {
  const a = (90 + (360 / Math.max(3, n)) * i) * DEG;
  w.pylons.push({
    id: w.pylons.length, x: Math.cos(a) * 0.75, z: Math.sin(a) * 0.75, docked: true,
    flying: false, fx: 0, fz: 0, tx: 0, tz: 0, flyT: 0, flyDur: 0,
    cooldown: 0, disabled: 0, over: 0, leech: 0, stolen: false, temp: false,
  });
}

const has = (w, g) => w.glyphs.includes(g);
export const linkRange = (w) => RULES.linkRange * (has(w, 'longwire') ? 1.22 : 1);
export const strikeCost = (w) => RULES.strikeCost - (has(w, 'capacitor') ? 1 : 0);
const strikeR = (w) => RULES.strikeR * (has(w, 'capacitor') ? 1.3 : 1);
const emit = (w, ev) => { w.events.push(ev); };

// ---------- waves ----------
function waveGroups(w) {
  if (w.endless) return endlessWave(w, w.waveIndex);
  return w.nightDef.waves[w.waveIndex] || [];
}

const ENDLESS_POOL = ['veil', 'veil', 'insulated', 'leaper', 'leech', 'gemmule', 'mist'];
const BOSSES = ['bell', 'serpent', 'silencer'];

export function endlessWave(w, n) {
  const r = makeRng(w.seed * 31 + n * 7919);
  const groups = [];
  if (n > 0 && n % 5 === 4) {
    groups.push({ type: BOSSES[Math.floor(n / 5) % 3], count: 1, gate: r.int(0, 7) * 45, interval: 1, delay: 0, scale: 0.8 + n * 0.06 });
  }
  const unlocked = Math.min(ENDLESS_POOL.length, 2 + Math.floor(n / 2));
  const k = 1 + Math.min(3, Math.floor(n / 3));
  for (let i = 0; i < k; i++) {
    const type = ENDLESS_POOL[r.int(0, unlocked - 1)];
    const base = type === 'veil' ? 6 : type === 'mist' ? 2 : 4;
    groups.push({ type, count: Math.round(base + n * (type === 'veil' ? 0.9 : 0.4)), gate: r.int(0, 11) * 30, interval: Math.max(0.35, 1.2 - n * 0.03), delay: i * 2.5 });
  }
  return groups;
}

function queueWave(w) {
  const groups = waveGroups(w);
  w.queue = [];
  w.nextGates = [];
  for (const grp of groups) {
    const def = ENEMIES[grp.type];
    const boss = def.tags.includes('boss');
    const count = boss ? grp.count : Math.max(1, Math.round(grp.count * w.diff.count));
    for (let i = 0; i < count; i++) {
      w.queue.push({ type: grp.type, at: grp.delay + i * grp.interval, gate: grp.gate, scale: grp.scale || 1 });
    }
    if (!w.nextGates.some((g) => g.gate === grp.gate)) w.nextGates.push({ gate: grp.gate, type: grp.type, boss });
    else if (boss) w.nextGates.find((g) => g.gate === grp.gate).boss = true;
  }
  w.queue.sort((a, b) => a.at - b.at);
}

function spawn(w, type, x, z, extra = {}) {
  const def = ENEMIES[type];
  const hpScale = (def.tags.includes('boss') && !def.tags.includes('segment') ? Math.sqrt(w.diff.hp) : w.diff.hp) * (extra.scale || 1);
  const e = {
    id: w.nextId++, type, x, z, hp: def.hp * hpScale, max: def.hp * hpScale,
    speed: def.speed * w.diff.speed, r: def.r, air: 0, hop: (def.hopEvery || 0) * (0.5 + w.rng.next() * 0.5),
    phase: w.rng.next() * 6.28, attached: -1, leader: 0, caged: false, slow: 1, pulse: def.pulseEvery || 0,
    stage: 0, hitBy: '', hurt: 0, alive: true, drink: 0, drank: false, ...extra,
  };
  w.enemies.push(e);
  return e;
}

function spawnFromQueue(w, item) {
  const ang = (item.gate + (w.rng.next() - 0.5) * 24) * DEG;
  const x = Math.cos(ang) * RULES.spawnR, z = Math.sin(ang) * RULES.spawnR;
  if (item.type === 'serpent') {
    const def = ENEMIES.serpent;
    let prev = 0;
    for (let i = 0; i < def.segments; i++) {
      const seg = spawn(w, 'serpent', x + Math.cos(ang) * i * def.gap, z + Math.sin(ang) * i * def.gap, { leader: prev, seg: i, scale: item.scale });
      prev = seg.id;
    }
    emit(w, { k: 'boss', type: 'serpent' });
    return;
  }
  const e = spawn(w, item.type, x, z, { scale: item.scale });
  emit(w, { k: 'spawn', type: item.type });
  if (ENEMIES[item.type].tags.includes('boss')) emit(w, { k: 'boss', type: item.type, id: e.id });
}

// ---------- placement ----------
export function canPlace(w, id, x, z) {
  if (Math.hypot(x, z) > RULES.islandR) return false;
  if (Math.hypot(x, z) < RULES.calmR) return false;
  for (const [rx, rz] of w.island.rocks) if (dist(x, z, rx, rz) < 1.15) return false;
  for (const p of w.pylons) {
    if (p.id === id || p.stolen || p.docked) continue;
    const px = p.flying ? p.tx : p.x, pz = p.flying ? p.tz : p.z;
    if (dist(x, z, px, pz) < RULES.pylonMinGap) return false;
  }
  return true;
}

// ---------- actions ----------
export function act(w, a) {
  if (w.phase === 'won' || w.phase === 'lost') return false;
  switch (a.type) {
    case 'move': {
      const p = w.pylons[a.id];
      if (!p || p.stolen || p.flying || p.cooldown > 0) return false;
      if (w.phase === 'draft') return false;
      if (!canPlace(w, p.id, a.x, a.z)) { emit(w, { k: 'deny', x: a.x, z: a.z }); return false; }
      const d = dist(p.x, p.z, a.x, a.z);
      if (d < 0.05) return false;
      const speed = RULES.pylonSpeed * (has(w, 'quickstep') ? 1.5 : 1);
      p.docked = false;
      p.flying = true; p.fx = p.x; p.fz = p.z; p.tx = a.x; p.tz = a.z;
      p.flyT = 0; p.flyDur = Math.max(0.22, d / speed);
      if (p.leech) shakeLeech(w, p);
      w.stats.moves++;
      emit(w, { k: 'lift', id: p.id });
      return true;
    }
    case 'strike': {
      const cost = strikeCost(w);
      if (w.phase !== 'wave' && w.phase !== 'prep') return false;
      if (w.charge < cost) { emit(w, { k: 'nocharge' }); return false; }
      w.charge -= cost;
      w.strikes.push({ x: a.x, z: a.z, t: RULES.strikeDelay, r: strikeR(w) });
      w.stats.strikes++;
      emit(w, { k: 'aim', x: a.x, z: a.z, r: strikeR(w) });
      return true;
    }
    case 'overcharge': {
      const p = w.pylons[a.id];
      if (!p || p.stolen || p.docked || p.over > 0 || w.charge < RULES.overchargeCost || w.phase === 'draft') return false;
      w.charge -= RULES.overchargeCost;
      p.over = RULES.overchargeTime * (has(w, 'overload') ? 2 : 1);
      w.stats.overcharges++;
      emit(w, { k: 'over', id: p.id });
      if (has(w, 'overload') && !p.flying) thunder(w, p.x, p.z);
      return true;
    }
    case 'pick': {
      if (w.phase !== 'draft' || !w.offer.includes(a.glyph)) return false;
      w.glyphs.push(a.glyph);
      if (a.glyph === 'spare') addPylon(w, w.pylons.length, w.pylons.length + 1), (w.pylons[w.pylons.length - 1].temp = true);
      w.offer = [];
      w.phase = 'prep';
      w.prepLeft = RULES.prepTime;
      emit(w, { k: 'glyph', glyph: a.glyph });
      return true;
    }
    case 'reroll': {
      if (w.phase !== 'draft' || w.rerolls <= 0) return false;
      w.rerolls--;
      w.offer = draftOffer(w);
      return true;
    }
    case 'ready': {
      if (w.phase !== 'prep') return false;
      w.prepLeft = 0;
      return true;
    }
  }
  return false;
}

function shakeLeech(w, p) {
  const e = w.enemies.find((q) => q.id === p.leech);
  p.leech = 0;
  if (e) { e.attached = -1; damage(w, e, RULES.thunderDmg * 1.6, 'thunder'); e.x += (w.rng.next() - 0.5); e.z += (w.rng.next() - 0.5); }
}

export function draftOffer(w) {
  const pool = Object.keys(GLYPHS).filter((g) => GLYPHS[g].tier <= w.glyphTier && !w.glyphs.includes(g));
  const out = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(w.rng.int(0, pool.length - 1), 1)[0]);
  return out;
}

// ---------- damage ----------
function damage(w, e, amount, source) {
  if (!e.alive) return;
  const def = ENEMIES[e.type];
  let dmg = amount;
  if (def.armor && !e.caged) dmg *= def.armor;
  if (e.caged) dmg *= RULES.cageAmp;
  e.hp -= dmg;
  e.hurt = 0.12;
  e.hitBy = source;
  if (e.hp <= 0) kill(w, e);
}

function kill(w, e) {
  e.alive = false;
  const def = ENEMIES[e.type];
  w.stats.kills++;
  if (e.caged) w.stats.cagedKills++;
  w.charge = Math.min(RULES.maxCharge, w.charge + def.charge + (has(w, 'ember') ? 0.5 : 0));
  emit(w, { k: 'kill', x: e.x, z: e.z, type: e.type, by: e.hitBy, caged: e.caged });
  if (e.attached >= 0) { const p = w.pylons[e.attached]; if (p) p.leech = 0; }
  if (def.tags.includes('splits') && e.hitBy === 'link' && !e.caged) {
    for (let i = 0; i < def.splitCount; i++) {
      const a = e.phase + i * Math.PI;
      spawn(w, def.splitInto, e.x + Math.cos(a) * 0.5, e.z + Math.sin(a) * 0.5);
    }
    emit(w, { k: 'split', x: e.x, z: e.z });
  }
  if (e.type === 'serpent') {
    for (const q of w.enemies) if (q.alive && q.leader === e.id) q.leader = e.leader;
  }
}

function thunder(w, x, z) {
  const R = RULES.thunderR * (has(w, 'rumble') ? 1.4 : 1);
  const D = RULES.thunderDmg * (has(w, 'rumble') ? 2 : 1);
  w.stats.thunders++;
  emit(w, { k: 'thunder', x, z, r: R });
  for (const e of w.enemies) if (e.alive && dist(e.x, e.z, x, z) < R + e.r) damage(w, e, D, 'thunder');
}

// ---------- network ----------
function mistBlocks(w, a, b) {
  for (const e of w.enemies) {
    if (!e.alive || e.type !== 'mist') continue;
    if (distToSegment(e.x, e.z, a.x, a.z, b.x, b.z) < ENEMIES.mist.mistR) return true;
  }
  return false;
}

export function rebuildNetwork(w) {
  const live = w.pylons.filter((p) => !p.stolen && !p.docked && !p.flying && p.disabled <= 0 && !p.leech);
  const R = linkRange(w);
  w.links = [];
  const linked = new Set();
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      if (dist(a.x, a.z, b.x, b.z) > R) continue;
      const calm = distToSegment(0, 0, a.x, a.z, b.x, b.z) < RULES.calmR;
      const blocked = calm || mistBlocks(w, a, b);
      w.links.push({ a: a.id, b: b.id, blocked, calm, over: a.over > 0 || b.over > 0 });
      if (!blocked) linked.add(a.id + ':' + b.id);
    }
  }
  const L = (i, j) => linked.has(Math.min(i, j) + ':' + Math.max(i, j));
  w.cages = [];
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) for (let k = j + 1; k < live.length; k++) {
    const a = live[i], b = live[j], c = live[k];
    if (L(a.id, b.id) && L(b.id, c.id) && L(a.id, c.id)) w.cages.push({ a: a.id, b: b.id, c: c.id, n: 0 });
  }
}

// ---------- step ----------
export function step(w) {
  w.events = [];
  if (w.phase === 'won' || w.phase === 'lost' || w.phase === 'draft') { w.t += TICK; return w; }
  const dt = TICK;
  w.t += dt; w.tick++;
  w.beacon.flash = Math.max(0, w.beacon.flash - dt);

  if (w.phase === 'prep') {
    if (!w.holdPrep) w.prepLeft -= dt;
    if (w.prepLeft <= 0) { w.phase = 'wave'; w.waveT = 0; emit(w, { k: 'wave', n: w.waveIndex }); }
  } else if (w.phase === 'wave') {
    w.waveT += dt;
    while (w.queue.length && w.queue[0].at <= w.waveT) spawnFromQueue(w, w.queue.shift());
  }

  // pylons
  for (const p of w.pylons) {
    if (p.stolen) continue;
    p.cooldown = Math.max(0, p.cooldown - dt);
    p.disabled = Math.max(0, p.disabled - dt);
    p.over = Math.max(0, p.over - dt);
    if (p.flying) {
      p.flyT += dt;
      const k = clamp(p.flyT / p.flyDur, 0, 1);
      p.x = p.fx + (p.tx - p.fx) * k; p.z = p.fz + (p.tz - p.fz) * k;
      if (k >= 1) {
        p.flying = false;
        p.disabled = 0; // landing shakes off the Bell's silence
        p.cooldown = RULES.pylonCooldown * (has(w, 'quickstep') ? 0.4 : 1);
        thunder(w, p.x, p.z);
        emit(w, { k: 'land', id: p.id });
      }
    }
  }

  rebuildNetwork(w);
  const byId = w.pylons;

  // cages: mark enemies
  for (const e of w.enemies) { e.caged = false; e.slow = 1; }
  for (const c of w.cages) {
    const A = byId[c.a], B = byId[c.b], C = byId[c.c];
    for (const e of w.enemies) {
      if (!e.alive || e.air > 0) continue;
      if (pointInTriangle(e.x, e.z, A, B, C)) { e.caged = true; e.slow = RULES.cageSlow; c.n++; }
    }
    w.charge = Math.min(RULES.maxCharge, w.charge + dt * (c.n > 0 ? RULES.cageCharge : RULES.idleCageCharge));
  }

  // enemy movement & behaviour
  for (const e of w.enemies) {
    if (!e.alive) continue;
    const def = ENEMIES[e.type];
    e.hurt = Math.max(0, e.hurt - dt);
    if (e.attached >= 0) {
      const p = byId[e.attached];
      e.drink -= dt;
      w.charge = Math.max(0, w.charge - 0.25 * dt);
      if (!p || p.stolen || e.drink <= 0) {
        if (p && p.leech === e.id) { p.leech = 0; p.disabled = Math.max(p.disabled, 2.5); }
        e.attached = -1; e.drank = true;
      } else { e.x = p.x; e.z = p.z; continue; }
    }
    let tx = 0, tz = 0;
    if (def.tags.includes('leech') && !has(w, 'anchor') && !e.drank) {
      let best = null, bd = 1e9;
      for (const p of byId) {
        if (p.stolen || p.flying || p.leech || p.docked) continue;
        const d = dist(e.x, e.z, p.x, p.z);
        if (d < bd) { bd = d; best = p; }
      }
      if (best) {
        tx = best.x; tz = best.z;
        if (bd < 0.45) { e.attached = best.id; e.drink = ENEMIES.leech.drinkTime; best.leech = e.id; emit(w, { k: 'leech', id: best.id }); continue; }
      }
    }
    let speed = e.speed * e.slow;
    if (e.leader) {
      const L = w.enemies.find((q) => q.id === e.leader && q.alive);
      if (L) {
        const d = dist(e.x, e.z, L.x, L.z);
        if (d > def.gap) { const k = (d - def.gap) / d; e.x += (L.x - e.x) * k; e.z += (L.z - e.z) * k; }
        e.air = 0;
        continue;
      }
      e.leader = 0;
    }
    if (def.hopEvery) {
      if (e.air > 0) { e.air -= dt; speed = def.hopDist / def.hopTime; }
      else { e.hop -= dt; if (e.hop <= 0) { e.air = def.hopTime; e.hop = def.hopEvery; emit(w, { k: 'hop', id: e.id }); } }
    }
    const dx = tx - e.x, dz = tz - e.z;
    const d = Math.hypot(dx, dz) || 1;
    const wob = e.type === 'serpent' ? 1.0 : 0.35;
    const ang = Math.atan2(dz, dx) + Math.sin(w.t * (e.type === 'serpent' ? 1.1 : 0.9) + e.phase) * wob;
    e.x += Math.cos(ang) * speed * dt;
    e.z += Math.sin(ang) * speed * dt;
    // bosses
    if (def.pulseEvery) {
      e.pulse -= dt;
      if (e.pulse <= 0) {
        e.pulse = def.pulseEvery;
        emit(w, { k: 'pulse', x: e.x, z: e.z, r: def.pulseR });
        if (!has(w, 'anchor')) for (const p of byId) if (!p.stolen && !p.docked && dist(p.x, p.z, e.x, e.z) < def.pulseR) p.disabled = def.pulseTime;
      }
    }
    if (def.phases && e.stage < def.phases.length && e.hp / e.max < def.phases[e.stage]) {
      e.stage++;
      stealPylon(w, e);
    }
    // great ones stop at the edge of the calm and lay siege to the beacon
    if (def.siege) {
      const d0 = Math.hypot(e.x, e.z);
      const edge = RULES.calmR + def.r * 0.6;
      if (d0 < edge) { e.x *= edge / d0; e.z *= edge / d0; }
      if (d0 <= edge + 0.05) {
        e.siegeT = (e.siegeT || 0) + dt;
        if (e.siegeT >= 1.5) {
          e.siegeT = 0;
          w.beacon.hp -= def.siege;
          w.beacon.flash = 0.4;
          w.stats.hits++;
          emit(w, { k: 'hit', dmg: def.siege, type: e.type, siege: true });
        }
      }
      continue;
    }
    // beacon contact
    if (Math.hypot(e.x, e.z) < RULES.beaconR + e.r) {
      e.alive = false;
      w.beacon.hp -= def.dmg;
      w.beacon.flash = 0.4;
      w.stats.hits++;
      emit(w, { k: 'hit', dmg: def.dmg, type: e.type });
    }
  }

  // link damage
  const magnet = has(w, 'magnet'), chain = has(w, 'chain'), grounding = has(w, 'grounding');
  for (const l of w.links) {
    if (l.blocked) continue;
    const A = byId[l.a], B = byId[l.b];
    const dps = RULES.linkDps * (l.over ? 2 : 1) * dt;
    for (const e of w.enemies) {
      if (!e.alive || e.air > 0) continue;
      const d = distToSegment(e.x, e.z, A.x, A.z, B.x, B.z);
      if (magnet && d < 1.6 && d > 0.1) {
        // pull toward the closest point on the wire
        const sx = B.x - A.x, sz = B.z - A.z;
        const t = clamp(((e.x - A.x) * sx + (e.z - A.z) * sz) / (sx * sx + sz * sz || 1), 0, 1);
        const cx = A.x + sx * t - e.x, cz = A.z + sz * t - e.z;
        e.x += (cx / d) * 1.2 * dt; e.z += (cz / d) * 1.2 * dt;
      }
      if (d > RULES.linkWidth + e.r) continue;
      const ins = ENEMIES[e.type].tags.includes('insulated');
      if (ins && !grounding) continue;
      damage(w, e, dps * (ins ? 0.5 : 1), 'link');
      if (chain) {
        let best = null, bd = 1.6;
        for (const q of w.enemies) {
          if (q === e || !q.alive || q.air > 0) continue;
          const dd = dist(q.x, q.z, e.x, e.z);
          if (dd < bd) { bd = dd; best = q; }
        }
        if (best) damage(w, best, dps * 0.5, 'chain');
      }
    }
  }

  // cage burn, prism bolts
  for (const e of w.enemies) if (e.alive && e.caged) damage(w, e, RULES.cageDps * dt, 'cage');
  if (has(w, 'prism') && w.tick % 45 === 0) {
    for (const c of w.cages) {
      const inside = w.enemies.filter((e) => e.alive && e.caged);
      if (!inside.length) continue;
      const tgt = inside[w.rng.int(0, inside.length - 1)];
      damage(w, tgt, 9, 'prism');
      emit(w, { k: 'bolt', x: tgt.x, z: tgt.z, from: c.a });
    }
  }
  if (has(w, 'lantern')) {
    w.timers.lantern -= dt;
    if (w.timers.lantern <= 0) {
      let best = null, bd = 3.6;
      for (const e of w.enemies) { if (!e.alive) continue; const d = Math.hypot(e.x, e.z); if (d < bd) { bd = d; best = e; } }
      if (best) { damage(w, best, 10, 'lantern'); emit(w, { k: 'bolt', x: best.x, z: best.z, from: -1 }); w.timers.lantern = 1.8; }
    }
  }

  // strikes
  for (const s of w.strikes) {
    s.t -= dt;
    if (s.t <= 0) {
      emit(w, { k: 'strike', x: s.x, z: s.z, r: s.r });
      for (const e of w.enemies) if (e.alive && dist(e.x, e.z, s.x, s.z) < s.r + e.r) damage(w, e, RULES.strikeDmg, 'strike');
    }
  }
  w.strikes = w.strikes.filter((s) => s.t > 0);
  w.enemies = w.enemies.filter((e) => e.alive);

  // outcomes
  if (w.beacon.hp <= 0) { w.beacon.hp = 0; w.phase = 'lost'; emit(w, { k: 'lost' }); return w; }
  if (w.phase === 'wave' && !w.queue.length && !w.enemies.length) {
    w.stats.waves++;
    w.waveIndex++;
    emit(w, { k: 'cleared', n: w.waveIndex });
    if (w.waveIndex >= w.waveCount) { w.phase = 'won'; emit(w, { k: 'won' }); return w; }
    // returning stolen pylons once their thief is gone
    for (const p of w.pylons) if (p.stolen && !w.enemies.some((e) => e.type === 'silencer')) p.stolen = false;
    queueWave(w);
    w.offer = draftOffer(w);
    w.phase = w.offer.length ? 'draft' : 'prep';
    w.prepLeft = RULES.prepTime;
  }
  return w;
}

function stealPylon(w, boss) {
  const alive = w.pylons.filter((p) => !p.stolen && !p.docked);
  if (alive.length <= 2) return;
  let best = alive[0], bd = 1e9;
  for (const p of alive) { const d = dist(p.x, p.z, boss.x, boss.z); if (d < bd) { bd = d; best = p; } }
  if (best.leech) shakeLeech(w, best);
  best.stolen = true; best.flying = false;
  emit(w, { k: 'steal', id: best.id, x: boss.x, z: boss.z });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    spawn(w, 'veil', boss.x + Math.cos(a) * 1.6, boss.z + Math.sin(a) * 1.6);
  }
}

export function bossOf(w) {
  const segs = w.enemies.filter((e) => e.type === 'serpent');
  if (segs.length) {
    const max = segs[0].max * ENEMIES.serpent.segments;
    return { type: 'serpent', hp: segs.reduce((s, e) => s + Math.max(0, e.hp), 0), max };
  }
  const b = w.enemies.find((e) => e.type === 'bell' || e.type === 'silencer');
  return b ? { type: b.type, hp: b.hp, max: b.max } : null;
}

export function stars(w) {
  if (w.phase !== 'won') return 0;
  const f = w.beacon.hp / w.beacon.max;
  return 1 + (f >= 0.6 ? 1 : 0) + (f >= 0.999 ? 1 : 0);
}
