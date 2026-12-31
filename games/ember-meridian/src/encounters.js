/**
 * Battle systems: dodgeable attacks (bolts and marked areas), alien packs,
 * ambushes that keep big sectors busy, and squad skirmishes.
 */
import { ALIENS, MAPS } from './data.js';
import { clamp, dist, inHazard, roleOf } from './ai.js';

export function addHazard(engine, h) {
  engine.state.hazards.push({ id: `hz_${engine.nextId++}`, t: h.dur, ...h, dmg: Math.round(h.dmg) });
}

export function addBolt(engine, from, ang, speed, dmg, color) {
  const s = engine.state;
  if (s.bolts.length > 160) s.bolts.shift();
  s.bolts.push({
    x: from.x, y: from.y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
    life: 1.7, dmg: Math.round(dmg), color, ownerId: from.id,
  });
}

/** Instant beam. Flying sideways fast makes it graze past; standing still never does. */
export function shootAt(engine, from, t, dmg, color, scale = 1) {
  const s = engine.state;
  const d = dist(from.x, from.y, t.x, t.y) || 1;
  const cross = Math.abs(((t.vx || 0) * (t.y - from.y) - (t.vy || 0) * (t.x - from.x)) / d);
  const miss = engine.rng() < clamp((cross - 60) / 480, 0, 0.42);
  let x1 = t.x;
  let y1 = t.y;
  if (miss) {
    const side = engine.rng() < 0.5 ? 38 : -38;
    x1 += (-(t.y - from.y) / d) * side + ((t.x - from.x) / d) * 60;
    y1 += ((t.x - from.x) / d) * side + ((t.y - from.y) / d) * 60;
  }
  s.lasers.push({ x0: from.x, y0: from.y, x1, y1, color, life: 0.15, scale });
  if (miss) return false;
  if (t.isPlayer) engine.damagePlayer(Math.round(dmg), from.id);
  else if (t.ref) engine._damageAiVsAi(t.ref, Math.round(dmg), from);
  return true;
}

export function updateHazards(engine, dt) {
  const s = engine.state;
  const p = s.player;
  for (let i = s.hazards.length - 1; i >= 0; i--) {
    const h = s.hazards[i];
    if (h.kind === 'line') {
      // The ram connects when the charger itself reaches the target
      const owner = s.aliens.find((a) => a.id === h.ownerId);
      if (!owner) { s.hazards.splice(i, 1); continue; }
      if (owner.dashT > 0 && !h.hit && p.alive && dist(owner.x, owner.y, p.x, p.y) < owner.size + 26) {
        h.hit = true;
        engine.damagePlayer(h.dmg, h.ownerId);
        engine.emit('impact', { x: p.x, y: p.y, radius: 80, color: h.color });
      }
      h.t = Math.max(0, h.t - dt);
      if (p.alive && inHazard(h, p.x, p.y, 6)) h.wasIn = true;
      if (h.t <= 0 && !(owner.dashT > 0) && !(owner.windT > 0)) {
        if (h.wasIn && !h.hit) rewardDodge(engine);
        s.hazards.splice(i, 1);
      }
      continue;
    }
    h.t -= dt;
    const inside = p.alive && inHazard(h, p.x, p.y, 6);
    if (inside) h.wasIn = true;
    if (h.t > 0) continue;
    s.hazards.splice(i, 1);
    engine.emit('impact', { x: h.x, y: h.y, radius: h.r, color: h.color });
    if (inside) engine.damagePlayer(h.dmg, h.ownerId);
    else if (h.wasIn && p.alive) rewardDodge(engine);
    for (const pl of [...s.pilots]) {
      if (inHazard(h, pl.x, pl.y, 6)) engine._damageAiVsAi(pl, h.dmg, { id: h.ownerId });
    }
  }
}

/** Leaving a marked area in time pays back boost energy. */
function rewardDodge(engine) {
  const p = engine.state.player;
  p.energy = Math.min(p.maxEnergy, p.energy + 18);
  if (engine.mod('skip')) engine.state.modRush = 5;
  engine.onDodge();
  engine.emit('dmgNum', { x: p.x, y: p.y - 20, amount: engine.tr('dodge'), color: '#4ade80' });
}

export function updateBolts(engine, dt) {
  const s = engine.state;
  const p = s.player;
  for (let i = s.bolts.length - 1; i >= 0; i--) {
    const b = s.bolts[i];
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    let hit = false;
    if (p.alive && dist(b.x, b.y, p.x, p.y) < 24) {
      hit = true;
      engine.damagePlayer(b.dmg, b.ownerId);
    } else {
      const pl = s.pilots.find((o) => Math.abs(o.x - b.x) < 24 && Math.abs(o.y - b.y) < 24);
      if (pl) { hit = true; engine._damageAiVsAi(pl, b.dmg, { id: b.ownerId }); }
    }
    if (hit) engine.emit('impact', { x: b.x, y: b.y, radius: 34, color: b.color });
    if (hit || b.life <= 0) s.bolts.splice(i, 1);
  }
}

// --- Packs ---

export function makeElite(a) {
  a.elite = true;
  a.name = `★ ${a.name}`;
  a.size = Math.round(a.size * 1.25);
  for (const k of ['hp', 'maxHp', 'shield', 'maxShield']) a[k] = Math.round(a[k] * 2);
  a.dmg = Math.round(a.dmg * 1.3);
  a.rewardMult = 2.5;
}

const strength = (id) => ALIENS[id].hp + ALIENS[id].shield;

/**
 * Members of a pack: the leading species plus escorts from the same sector.
 * Escorts replace members of equal total strength, so mixed packs are more varied, not harder.
 */
export function mixPack(engine, lead, count, species) {
  const others = species.filter((id) => id !== lead);
  if (count < 2 || !others.length || engine.rng() < 0.2) return Array(count).fill(lead);
  const out = Array(Math.max(1, Math.ceil(count / 2))).fill(lead);
  let budget = (count - out.length) * strength(lead);
  const escort = others[Math.floor(engine.rng() * others.length)];
  while (budget >= strength(escort) * 0.75 && out.length < count + 1) { out.push(escort); budget -= strength(escort); }
  while (budget >= strength(lead) * 0.75 && out.length < count) { out.push(lead); budget -= strength(lead); }
  return out;
}

/** `kinds` is one species or the list made by mixPack. */
export function spawnPack(engine, kinds, count, x, y, extra = {}, eliteChance = 0.2) {
  const types = Array.isArray(kinds) ? kinds : Array(count).fill(kinds);
  const widest = Math.max(...types.map((id) => ALIENS[id].size));
  const s = engine.state;
  const packId = `pack_${engine.nextId++}`;
  s.packs[packId] = { value: 0, byPlayer: false };
  const out = [];
  for (let i = 0; i < types.length; i++) {
    const ang = (i / types.length) * Math.PI * 2;
    const r = i === 0 ? 0 : 60 + widest * 1.8;
    const a = engine.spawnAlien(types[i], x + Math.cos(ang) * r, y + Math.sin(ang) * r, { packId, homeX: x, homeY: y, ...extra });
    out.push(a);
  }
  if (engine.rng() < eliteChance) makeElite(out[0]);
  return out;
}

const byStrength = (m) => [...m.aliens].sort((a, b) => strength(a) - strength(b));
const weakest = (m) => byStrength(m)[0];

/** Fills a sector with groups instead of evenly scattered loners. */
export function populatePacks(engine, m, bounds) {
  let left = m.alienCount;
  let first = true;
  while (left > 0 && m.aliens.length) {
    // The first pack, next to the home station, is always the gentlest of the sector
    const roll = m.station ? engine.rng() ** 2 : engine.rng(); // home sectors lean on the lighter species
    const type = first && m.station ? weakest(m) : byStrength(m)[Math.floor(roll * m.aliens.length)];
    const role = roleOf(type);
    const n = Math.min(left, role === 'swarm' ? 4 : role === 'brute' ? 2 : 3);
    const at = first && m.station
      ? { x: clamp(m.station.x + 640, 300, bounds.width - 300), y: clamp(m.station.y - 420, 300, bounds.height - 300) }
      : engine.freeSpot(m, bounds);
    const pack = mixPack(engine, type, n, m.aliens);
    spawnPack(engine, pack, n, at.x, at.y);
    first = false;
    left -= Math.max(n, pack.length);
  }
}

/** Called for every alien kill; pays a bonus when the player finishes a whole pack. */
export function onPackKill(engine, a, credited, credits) {
  const s = engine.state;
  const pack = a.packId && s.packs[a.packId];
  if (!pack) return;
  pack.value += credits;
  if (credited) pack.kills = (pack.kills || 0) + 1;
  if (s.aliens.some((o) => o.packId === a.packId)) return;
  delete s.packs[a.packId];
  if ((pack.kills || 0) < 2) return;
  const bonus = Math.round(pack.value * 0.4);
  s.credits += bonus;
  s.player.energy = s.player.maxEnergy;
  engine.toast(engine.tr('packCleared', { cr: bonus.toLocaleString() }));
}

// --- Director ---

export function updateDirector(engine, dt, m, bounds) {
  const s = engine.state;
  const p = s.player;
  if (m.isGate || m.isJackpot || s.event || engine.storyQuiet()) return;
  const d = s.director;
  d.cd = Math.max(0, d.cd - dt);

  // Ambushers that lost the player leave the sector
  for (let i = s.aliens.length - 1; i >= 0; i--) {
    const a = s.aliens[i];
    if (a.ambush && (!p.alive || dist(a.x, a.y, p.x, p.y) > 1700)) {
      if (s.targetId === a.id) { s.targetId = null; s.autoFire = false; }
      s.aliens.splice(i, 1);
    }
  }

  updateSkirmish(engine, dt, m, bounds);
  if (!p.alive || p.inPeaceZone || p.cloakTimer > 0) { d.calm = 0; return; }
  const busy = s.aliens.some((a) => dist(a.x, a.y, p.x, p.y) < (a.mode === 'fight' ? 900 : 480))
    || s.pilots.some((pl) => pl.faction !== s.faction && dist(pl.x, pl.y, p.x, p.y) < 800);
  d.calm = busy ? Math.max(0, d.calm - dt * 2) : d.calm + dt;
  if (d.calm < 8 || d.cd > 0 || !m.aliens.length || s.aliens.length > m.alienCount + 22) return;

  d.calm = 0;
  d.cd = 20 + engine.rng() * 12;
  // Arrive ahead of the ship, just outside the screen
  const heading = Math.hypot(p.vx, p.vy) > 30 ? Math.atan2(p.vy, p.vx) : engine.rng() * Math.PI * 2;
  const ang = heading + (engine.rng() - 0.5) * 1.3;
  const x = clamp(p.x + Math.cos(ang) * 860, 200, bounds.width - 200);
  const y = clamp(p.y + Math.sin(ang) * 860, 200, bounds.height - 200);
  const pick = byStrength(m)[Math.floor(engine.rng() ** (m.station ? 2.2 : 1.6) * m.aliens.length)];
  const role = roleOf(pick);
  const n = role === 'swarm' ? 4 + Math.floor(engine.rng() * 2) : role === 'brute' ? 1 : 2 + Math.floor(engine.rng() * 2);
  spawnPack(engine, mixPack(engine, pick, n, m.aliens), n, x, y, { ambush: true, mode: 'fight' }, 0.3);
  engine.emit('alert', { x, y });
  engine.toast(engine.tr('ambush', { name: ALIENS[pick].name }));
}

// --- Squad skirmish: 3 allies against 4 enemies; the player tips the balance ---

const SKIRMISH_TIME = 80;

export function startSkirmish(engine, bounds) {
  const s = engine.state;
  const p = s.player;
  const ang = engine.rng() * Math.PI * 2;
  const x = clamp(p.x + Math.cos(ang) * 1150, 700, bounds.width - 700);
  const y = clamp(p.y + Math.sin(ang) * 1150, 700, bounds.height - 700);
  const rivals = ['mmo', 'eic', 'vru'].filter((f) => f !== s.faction);
  const foeFaction = rivals[Math.floor(engine.rng() * rivals.length)];
  const allies = [];
  const foes = [];
  for (let i = 0; i < 3; i++) allies.push(engine.spawnRivalPilot(s.faction, 'defender', x - 230, y + (i - 1) * 110, i === 0));
  for (let i = 0; i < 4; i++) foes.push(engine.spawnRivalPilot(foeFaction, 'hunter', x + 230, y + (i - 1.5) * 100, i === 0));
  for (const pl of [...allies, ...foes]) pl.skirmish = true;
  s.skirmish = { x, y, t: SKIRMISH_TIME, foeFaction, joined: false };
  engine.emit('alert', { x, y });
  engine.toast(engine.tr('skirmish'));
  return s.skirmish;
}

function updateSkirmish(engine, dt, m, bounds) {
  const s = engine.state;
  const p = s.player;
  const d = s.director;
  const k = s.skirmish;
  if (!k) {
    // Survivors of a finished battle fly off and warp out
    for (let i = s.pilots.length - 1; i >= 0; i--) {
      const pl = s.pilots[i];
      if (!pl.skirmish) continue;
      pl.leaveT = (pl.leaveT ?? 12) - dt;
      if (pl.leaveT > 0 && dist(pl.x, pl.y, p.x, p.y) < 1400) continue;
      if (s.targetId === pl.id) { s.targetId = null; s.autoFire = false; }
      engine.emit('instantShield', { x: pl.x, y: pl.y, targetId: pl.id, dur: 0.6 });
      s.pilots.splice(i, 1);
    }
    if (s.level >= 3 && p.alive && !p.inPeaceZone) d.skirmishCd -= dt;
    if (d.skirmishCd <= 0 && s.pilots.length < 14) startSkirmish(engine, bounds);
    return;
  }
  k.t -= dt;
  if (p.alive && dist(p.x, p.y, k.x, k.y) < 700) k.joined = true;
  const foes = s.pilots.filter((pl) => pl.skirmish && pl.faction === k.foeFaction).length;
  const allies = s.pilots.filter((pl) => pl.skirmish && pl.faction === s.faction).length;
  k.foes = foes;
  k.allies = allies;
  let done = null;
  if (foes === 0) done = k.joined ? 'skirmishWon' : 'skirmishOver';
  else if (k.t <= 0 || (allies === 0 && !(p.alive && dist(p.x, p.y, k.x, k.y) < 900))) done = 'skirmishLost';
  if (!done) return;
  if (done === 'skirmishWon') {
    const cr = 9000 + s.level * 3000;
    const uri = 60 + s.level * 20;
    s.credits += cr;
    s.uridium += uri;
    s.honor += 300;
    engine.addXp(900 + s.level * 250);
    engine.toast(engine.tr(done, { cr: cr.toLocaleString(), uri }));
    engine.registerKill(engine.tr('victory'), '#4ade80');
  } else {
    engine.toast(engine.tr(done));
  }
  s.skirmish = null;
  d.skirmishCd = 75 + engine.rng() * 30;
}

/** After a kill, autofire moves on to the closest enemy that is already fighting. */
export function chainTarget(engine) {
  const s = engine.state;
  const p = s.player;
  let best = null;
  let bd = 520;
  for (const a of s.aliens) {
    const d = dist(p.x, p.y, a.x, a.y);
    if (a.mode === 'fight' && d < bd) { bd = d; best = a; }
  }
  for (const pl of s.pilots) {
    if (pl.faction === s.faction || pl.cloakTimer > 0 || pl.tgtId !== 'player') continue;
    const d = dist(p.x, p.y, pl.x, pl.y);
    if (d < bd && !engine.isInPeaceZone(pl.x, pl.y, pl.faction, MAPS[s.mapId])) { bd = d; best = pl; }
  }
  if (best) { s.targetId = best.id; s.autoFire = true; }
}

