/* Story mode: one open world, a linear chain of chapters, side quests. Combat is the
   Tide War engine (heroes, weapons, abilities) against creatures. Seeded, no DOM. */
import { createRng } from '../sim/rng.js';
import { FX } from '../sim/run.js';
import { ENEMIES } from '../data/islands.js';
import { ITEMS, heroXp, MAX_LEVEL } from '../moba/data.js';
import { STEP, addUnit, makeHero, emit, reward, damage, buyItem, snapshot, takeSnapshots, writeBack, updateHero, tickShots, separate, moveToward, attack, nearestFoe } from '../moba/sim.js';
import { abilityState } from '../sim/abilities.js';
import { WORLD, REGIONS, regionAt, isOpen, START, NPCS, CAMPS, CHAPTERS, SIDE } from './data.js';

export { STEP };
export const REACH = 2.6;
const BOSS_HP = { clawdius: 4200, hollowgrin: 6500, pyrekraken: 7000, rimebound: 12000, gearheart: 15000 };
const clampInt = (v, lo, hi, d) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : d);

export const newProgress = () => ({ chapter: 1, step: 0, count: 0, got: [], side: {}, level: 1, xp: 0, gold: 200, items: [], x: START.x, y: START.y, film: '', done: false });

/* anything read from storage becomes a valid progress */
export function cleanProgress(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const p = newProgress();
  p.chapter = clampInt(raw.chapter, 1, CHAPTERS.length, 1);
  p.step = clampInt(raw.step, 0, CHAPTERS[p.chapter - 1].steps.length - 1, 0);
  p.count = clampInt(raw.count, 0, 999, 0);
  const list = v => (Array.isArray(v) ? [...new Set(v.filter(n => Number.isInteger(n) && n >= 0 && n < 8))] : []);
  p.got = list(raw.got);
  for (const q of SIDE) {
    const s = raw.side?.[q.id];
    if (s) p.side[q.id] = { got: list(s.got), n: clampInt(s.n, 0, 999, 0), done: !!s.done };
  }
  p.level = clampInt(raw.level, 1, MAX_LEVEL, 1);
  p.xp = clampInt(raw.xp, 0, 1e6, 0);
  p.gold = clampInt(raw.gold, 0, 1e7, 0);
  p.items = (Array.isArray(raw.items) ? raw.items : []).filter(id => ITEMS.some(i => i.id === id)).slice(0, 6);
  p.x = Number.isFinite(raw.x) ? raw.x : START.x;
  p.y = Number.isFinite(raw.y) ? raw.y : START.y;
  p.film = typeof raw.film === 'string' ? raw.film : '';
  p.done = !!raw.done;
  return p;
}

export const chapterOf = p => CHAPTERS[p.chapter - 1];
export const stepOf = p => (p.done ? null : chapterOf(p).steps[p.step]);

/* who sails with Marla at this point of the story */
export function partyAt(p) {
  if (p.done) return ['kenji', 'pip', 'sable'];
  const ch = chapterOf(p), party = [...ch.party];
  for (const s of ch.steps.slice(0, p.step)) {
    if (s.join && !party.includes(s.join)) party.push(s.join);
    if (s.leave) party.splice(party.indexOf(s.leave), 1);
  }
  return party;
}

export const npcsFor = p => NPCS.filter(n => p.chapter >= n.from && p.chapter <= (n.to ?? 99) && !(n.crew && partyAt(p).includes(n.crew)));
const npcById = id => NPCS.find(n => n.id === id);
export const sideFor = npc => SIDE.find(q => q.npc === npc);
export const sideReady = (p, q) => {
  const s = p.side[q.id];
  return !!s && !s.done && (q.type === 'gather' ? s.got.length >= q.points.length : s.n >= q.n);
};

export function createStory({ progress = newProgress(), seed = 7 } = {}) {
  const m = {
    story: true, rng: createRng(seed), t: 0, over: false, nextUid: 1, units: [], heroes: [], shots: [], swings: [], fx: [], marks: [],
    foes: [snapshot(), snapshot()], buf: new Int32Array(768), kills: [0, 0], bounds: [WORLD.w / 2 - 1, WORLD.h / 2 - 1],
    difficulty: { power: 1, think: 0.3 }, progress, events: [], camps: CAMPS.map(c => ({ ...c, wait: 0, live: false })), boss: null, safe: null,
  };
  const p = progress;
  const hero = makeHero(m, 'marla', 0, 1, true);
  hero.x = p.x; hero.y = p.y;
  for (let l = 1; l < p.level; l++) reward(m, hero, 0, heroXp(l));
  hero.xp = p.xp;
  hero.gold = 0;
  for (const id of p.items) { hero.gold += ITEMS.find(i => i.id === id).cost; buyItem(m, hero, id); }
  hero.gold = p.gold;
  hero.hp = hero.maxHp;
  m.player = hero;
  m.safe = [p.x, p.y];
  m.onKill = (u, source) => onKill(m, u, source);
  syncParty(m);
  m.fx.length = 0;
  return m;
}

/* adds and removes companions so the world matches the story */
function syncParty(m) {
  const want = partyAt(m.progress);
  for (const h of m.heroes.slice(1)) if (!want.includes(h.crew)) {
    m.heroes.splice(m.heroes.indexOf(h), 1);
    m.units.splice(m.units.indexOf(h), 1);
  }
  for (const id of want) {
    if (m.heroes.some(h => h.crew === id)) continue;
    const h = makeHero(m, id, 0, 1, false);
    h.x = m.player.x - 1.5 + m.rng.range(-0.8, 0.8); h.y = m.player.y + 1.5 + m.rng.range(-0.8, 0.8);
    h.damage *= 0.65;
  }
  for (const h of m.heroes.slice(1)) levelTo(m, h, m.player.level);
}
function levelTo(m, h, level) {
  while (h.level < level) reward(m, h, 0, h.xpNext - h.xp);
}

function remember(m) {
  const p = m.progress, h = m.player;
  p.level = h.level; p.xp = Math.floor(h.xp); p.gold = Math.floor(h.gold); p.items = [...h.items];
  p.x = Math.round(h.x * 10) / 10; p.y = Math.round(h.y * 10) / 10;
}
export const snapshotProgress = m => { remember(m); return m.progress; };

/* ---------- story flow ---------- */
function advance(m) {
  const p = m.progress, ch = chapterOf(p), s = ch.steps[p.step];
  if (s.join) m.events.push({ type: 'join', who: s.join });
  if (s.leave) m.events.push({ type: 'left', who: s.leave });
  if (s.film) m.events.push({ type: 'film', id: s.film });
  p.count = 0; p.got = [];
  m.safe = [m.player.x, m.player.y];
  if (p.step + 1 < ch.steps.length) p.step++;
  else if (p.chapter < CHAPTERS.length) {
    const before = p.chapter;
    p.chapter++;
    p.step = 0;
    const next = chapterOf(p);
    m.events.push({ type: 'chapter', n: p.chapter });
    if (next.film) m.events.push({ type: 'film', id: next.film });
    for (const r of REGIONS) if (r.chapter > before && r.chapter <= p.chapter) m.events.push({ type: 'open', region: r.id });
    if (next.start) moveParty(m, next.start.x, next.start.y);
    m.player.hp = m.player.maxHp;
  } else {
    p.done = true;
    m.events.push({ type: 'done' });
  }
  syncParty(m);
  remember(m);
  m.events.push({ type: 'save' });
}

function moveParty(m, x, y) {
  m.heroes.forEach((h, i) => { h.x = x + (i ? m.rng.range(-1.5, 1.5) : 0); h.y = y + (i ? 1.5 : 0); h.target = null; });
  m.safe = [x, y];
  clearFoes(m);
}
function clearFoes(m) {
  m.units = m.units.filter(u => u.kind !== 'foe');
  m.shots.length = 0; m.marks.length = 0;
  m.boss = null;
  for (const c of m.camps) { c.live = false; c.wait = 0; }
}

/* where the arrow points */
export function objective(m) {
  const p = m.progress, s = stepOf(p);
  if (!s) return null;
  const at = (x, y) => ({ x, y });
  const closest = list => list.reduce((best, o) => (!best || Math.hypot(o.x - m.player.x, o.y - m.player.y) < Math.hypot(best.x - m.player.x, best.y - m.player.y) ? o : best), null);
  if (s.type === 'talk') { const n = npcById(s.npc); return at(n.x, n.y); }
  if (s.type === 'go') return at(s.x, s.y);
  if (s.type === 'gather') return closest(s.points.map(([x, y], i) => ({ x, y, i })).filter(o => !p.got.includes(o.i)));
  if (s.type === 'boss') return m.boss ? at(m.boss.x, m.boss.y) : at(s.x, s.y);
  const foe = closest(m.units.filter(u => u.kind === 'foe' && !u.dead && s.types.includes(u.type)));
  if (foe) return at(foe.x, foe.y);
  const camps = m.camps.filter(c => isOpen(regionAt(c.x, c.y), p.chapter) && c.wait <= 0 && c.types.some(t => s.types.includes(t)));
  const camp = camps.reduce((best, c) => (!best || Math.hypot(c.x - s.x, c.y - s.y) < Math.hypot(best.x - s.x, best.y - s.y) ? c : best), null);
  return camp ? at(camp.x, camp.y) : at(s.x, s.y);
}

/* gather points to draw: the main step's and every open side quest's */
export function pickups(p) {
  const out = [], s = stepOf(p);
  if (s?.type === 'gather') s.points.forEach(([x, y], i) => { if (!p.got.includes(i)) out.push({ x, y, i, main: true }); });
  for (const q of SIDE) {
    const state = p.side[q.id];
    if (q.type === 'gather' && state && !state.done) q.points.forEach(([x, y], i) => { if (!state.got.includes(i)) out.push({ x, y, i, quest: q.id }); });
  }
  return out;
}

export function nearNpc(m) {
  return npcsFor(m.progress).find(n => Math.hypot(n.x - m.player.x, n.y - m.player.y) <= REACH) || null;
}

/* what a person has to say right now: { npc, kind, quest } */
export function talkTo(m, npc) {
  const p = m.progress, s = stepOf(p);
  if (s?.type === 'talk' && s.npc === npc.id) return { npc: npc.id, kind: 'main' };
  const q = sideFor(npc.id);
  if (q) {
    const state = p.side[q.id];
    if (!state) return { npc: npc.id, kind: 'ask', quest: q.id };
    if (sideReady(p, q)) return { npc: npc.id, kind: 'thanks', quest: q.id };
    if (!state.done) return { npc: npc.id, kind: 'remind', quest: q.id };
  }
  return { npc: npc.id, kind: 'chat' };
}

/* call when the dialogue has been read to the end */
export function finishTalk(m, talk) {
  const p = m.progress;
  if (talk.kind === 'main') { advance(m); return; }
  const q = SIDE.find(x => x.id === talk.quest);
  if (talk.kind === 'ask') { p.side[q.id] = { got: [], n: 0, done: false }; m.events.push({ type: 'quest', id: q.id }); m.events.push({ type: 'save' }); }
  if (talk.kind === 'thanks') {
    p.side[q.id].done = true;
    reward(m, m.player, q.gold, q.xp);
    for (const h of m.heroes.slice(1)) levelTo(m, h, m.player.level);
    remember(m);
    m.events.push({ type: 'questDone', id: q.id }); m.events.push({ type: 'save' });
  }
}

/* ---------- creatures ---------- */
function addFoe(m, type, x, y, tier, extra = {}) {
  const def = ENEMIES[type], boss = !!def.boss;
  const hp = boss ? BOSS_HP[type] : def.hp * 6 * (1 + (tier - 1) * 0.3);
  return addUnit(m, 'foe', 1, x, y, {
    type, boss, hp, maxHp: hp, damage: def.damage * (boss ? 2.6 : 2.2) * (1 + (tier - 1) * 0.18), speed: def.speed * (boss ? 1 : 1.2),
    radius: def.radius, range: def.ranged ? 6 : 0.7, cooldown: def.ranged ? 2 : 1.3, home: [x, y], timer: 3, ...extra,
  });
}

function onKill(m, u, source) {
  const p = m.progress;
  if (u.kind === 'hero') {
    u.respawn = u.isPlayer ? 3.5 : 12;
    u.ctx.effects.length = 0; u.ctx.buffs.length = 0; u.ctx.shield = 0; u.ctx.dash = null;
    if (u.isPlayer) m.events.push({ type: 'fallen' });
    return;
  }
  const def = ENEMIES[u.type];
  m.kills[0]++;
  reward(m, m.player, u.boss ? 400 : 8 + def.xp, u.boss ? 500 : 10 + def.xp * 6);
  for (const h of m.heroes.slice(1)) levelTo(m, h, m.player.level);
  const s = stepOf(p);
  if (s?.type === 'boss' && s.boss === u.type) { m.boss = null; m.marks.length = 0; m.pending = true; return; }
  if (s?.type === 'kill' && s.types.includes(u.type)) { p.count++; if (p.count >= s.n) m.pending = true; }
  for (const q of SIDE) {
    const state = p.side[q.id];
    if (q.type === 'kill' && state && !state.done && q.types.includes(u.type) && state.n < q.n) state.n++;
  }
}

function updateCamps(m, dt) {
  const p = m.progress, me = m.player;
  for (const c of m.camps) {
    const d = Math.hypot(c.x - me.x, c.y - me.y);
    const alive = c.live && m.units.some(u => u.camp === c && !u.dead);
    if (c.live && !alive) { c.live = false; c.wait = 25; }
    if (c.live && d > 46) { m.units = m.units.filter(u => u.camp !== c); c.live = false; }
    if (!c.live) c.wait -= dt;
    const region = regionAt(c.x, c.y);
    if (!c.live && c.wait <= 0 && d < 28 && d > 10 && isOpen(region, p.chapter)) {
      for (let k = 0; k < c.n; k++) addFoe(m, c.types[k % c.types.length], c.x + m.rng.range(-3, 3), c.y + m.rng.range(-3, 3), region.chapter, { camp: c });
      c.live = true;
    }
  }
  const s = stepOf(p);
  if (s?.type === 'boss' && !m.boss && !me.dead && Math.hypot(s.x - me.x, s.y - me.y) < 14) {
    m.boss = addFoe(m, s.boss, s.x, s.y, p.chapter);
    emit(m, FX.warn, s.x, s.y, 1);
  }
}

function updateFoe(m, u, dt) {
  const target = nearestFoe(m, u, u.boss ? 30 : 9);
  const fromHome = Math.hypot(u.x - u.home[0], u.y - u.home[1]);
  if (u.boss) {
    u.timer -= dt;
    if (u.timer <= 0 && target) {
      u.timer = 4.2;
      /* a marked circle, then the blow */
      m.marks.push({ x: target.x, y: target.y, r: 3.2, t: 0, delay: 1.1, damage: u.damage * 2.2 });
      u.slams = (u.slams || 0) + 1;
      if (u.slams % 3 === 0 && m.units.filter(o => o.kind === 'foe' && !o.dead).length < 10) {
        for (let k = 0; k < 3; k++) addFoe(m, ENEMIES[u.type].minion, u.x + m.rng.range(-3, 3), u.y + m.rng.range(-3, 3), m.progress.chapter, { home: u.home });
      }
    }
  }
  if (target && fromHome < (u.boss ? 24 : 16)) {
    const reach = u.range + target.radius + u.radius;
    if (Math.hypot(target.x - u.x, target.y - u.y) <= reach) { if (u.cd <= 0) attack(m, u, target, u.range > 3); }
    else moveToward(u, target.x, target.y, u.speed * (1 - u.slowK), dt, reach * 0.9);
  } else if (moveToward(u, u.home[0], u.home[1], u.speed, dt, 1.5) && !target) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.2 * dt);
}

/* companions: stay close, fight what comes near the captain */
function companion(m, h, i) {
  const me = m.player, out = { x: 0, y: 0, cast: 0 };
  let dist = Math.hypot(me.x - h.x, me.y - h.y);
  if (dist > 16) { h.x = me.x - 1; h.y = me.y + 1; dist = 1.4; }
  const foe = nearestFoe(m, h, 9);
  let gx, gy, stop;
  if (foe && dist < 10) { gx = foe.x; gy = foe.y; stop = h.range * 0.85 + foe.radius; }
  else { const a = 2.2 + i * 1.3; gx = me.x + Math.cos(a) * 2.2; gy = me.y + Math.sin(a) * 2.2; stop = 0.7; }
  const dx = gx - h.x, dy = gy - h.y, d = Math.hypot(dx, dy);
  if (d > stop) { out.x = dx / d; out.y = dy / d; }
  if (foe) {
    const k = h.ctx.abilities.findIndex((a, n) => abilityState(h.ctx, n) === 'ready' && a.def.type !== 'dash');
    if (k >= 0 && (foe.boss || h.hp < h.maxHp * 0.7 || m.rng.range(0, 1) < 0.01)) out.cast = 1 << k;
  }
  return out;
}

/* closed lands cannot be walked into */
function keepInside(m, h, px, py) {
  const open = (x, y) => isOpen(regionAt(x, y), m.progress.chapter);
  if (open(h.x, h.y)) return;
  if (open(h.x, py)) h.y = py;
  else if (open(px, h.y)) h.x = px;
  else { h.x = px; h.y = py; }
  m.blocked = 1;
}

export function step(m, input, dt = STEP) {
  const p = m.progress;
  m.t += dt;
  m.blocked = Math.max(0, (m.blocked || 0) - dt);
  updateCamps(m, dt);
  takeSnapshots(m);
  for (const u of m.units) {
    u.flash = Math.max(0, u.flash - dt);
    u.cd -= dt;
    if (u.swing > 0) u.swing -= dt;
  }
  m.heroes.forEach((h, i) => {
    if (h.dead) {
      h.respawn -= dt;
      if (h.respawn > 0) return;
      h.dead = false; h.hp = h.maxHp; h.ctx.mana = h.ctx.maxMana; h.stun = h.slow = h.slowK = 0;
      if (h.isPlayer) moveParty(m, m.safe[0], m.safe[1]);
      else { h.x = m.player.x - 1; h.y = m.player.y + 1; }
      return;
    }
    const px = h.x, py = h.y;
    updateHero(m, h, h.isPlayer ? input : companion(m, h, i), dt);
    if (h.isPlayer) keepInside(m, h, px, py);
    /* out of a fight, wounds close quickly */
    if (!nearestFoe(m, h, 12)) h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.06 * dt);
  });
  writeBack(m);
  for (const u of m.units) {
    if (u.dead || u.kind !== 'foe') continue;
    if (u.boss) u.stun = Math.min(u.stun, 0.4);
    if (u.stun > 0) { u.stun -= dt; continue; }
    if (u.slow > 0) u.slow -= dt; else u.slowK = 0;
    updateFoe(m, u, dt);
  }
  for (const h of m.heroes) {
    if (h.dead) continue;
    if (h.stun > 0) h.stun -= dt;
    if (h.slow > 0) h.slow -= dt; else h.slowK = 0;
  }
  for (const k of m.marks) {
    k.t += dt;
    if (k.t < k.delay) continue;
    emit(m, FX.slam, k.x, k.y, k.r);
    for (const h of m.heroes) if (!h.dead && Math.hypot(h.x - k.x, h.y - k.y) < k.r) damage(m, h, k.damage, null);
    k.done = true;
  }
  m.marks = m.marks.filter(k => !k.done);
  tickShots(m, dt);
  separate(m);
  m.units = m.units.filter(u => !u.dead || u.kind === 'hero');
  if (p.done) return;

  /* ---------- objectives ---------- */
  const me = m.player;
  if (me.dead) return;
  const near = (x, y, r) => Math.hypot(me.x - x, me.y - y) <= r;
  for (const o of pickups(p)) {
    if (!near(o.x, o.y, 1.6)) continue;
    emit(m, FX.heal, o.x, o.y);
    if (o.main) { p.got.push(o.i); if (p.got.length >= stepOf(p).points.length) m.pending = true; }
    else p.side[o.quest].got.push(o.i);
    m.events.push({ type: 'pickup' }, { type: 'save' });
  }
  const s = stepOf(p);
  if (m.pending) { m.pending = false; advance(m); }
  else if (s.type === 'go' && near(s.x, s.y, 3.5)) advance(m);
}
