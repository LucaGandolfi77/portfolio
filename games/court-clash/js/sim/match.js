/* Match simulation. Pure, seeded, fixed-step (20 Hz). No DOM, no Math.random.
 * Team 0 defends the bottom hoop (y small) and attacks the top hoop; team 1 is mirrored.
 * The renderer and the bots only read state and call play(). */

import { makeRng, shuffle } from '../core/rng.js';
import { CARD_BY_ID, CAPTAIN, levelScale } from '../data/cards.js';

export const DT = 0.05;
export const COURT = { w: 15, h: 24 };
const MID = COURT.h / 2;
export const HOOPS = [{ x: 7.5, y: 1.6 }, { x: 7.5, y: COURT.h - 1.6 }]; // index = team that DEFENDS it
export const THREE_R = 6.6;
export const MAX_CHARGE = 10;
export const CHARGE_TIME = 2.6;      // seconds per charge point
export const STOP_BONUS = 1;         // +charge for a defensive stop (steal, block, defensive rebound)
export const HOT_MULT = 1.5;         // refill speed in the hot finish
export const OT_TARGET = 2;          // overtime: first to 2 points
export const SHOT_CLOCK = 10;
export const MAX_ON_COURT = 3;       // plus the captain
export const REG_TIME = 120;
export const OT_TIME = 60;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function attackHoop(team) { return HOOPS[1 - team]; }
export function ownHoop(team) { return HOOPS[team]; }
export function inOwnHalf(team, y) { return team === 0 ? y <= COURT.h / 2 - 0.5 : y >= COURT.h / 2 + 0.5; }

/**
 * opts: { seed, decks:[[ids x8],[ids x8]], levels:[{id:lvl},{id:lvl}], captainLevel:[n,n],
 *         chargeMult:[1,1], duration }
 */
export function createMatch(opts = {}) {
  const rng = makeRng(opts.seed ?? 1);
  const m = {
    t: 0, tick: 0, duration: opts.duration ?? REG_TIME, ot: false, over: false, winner: null,
    score: [0, 0], charge: [4, 4], otBase: null, lastShotTeam: null, chargeMult: opts.chargeMult ?? [1, 1],
    units: [], nextId: 1,
    ball: { x: 7.5, y: MID, z: 0, holder: null, state: 'dead', timer: 1.0, flight: null, lastTeam: null },
    poss: null, shotClock: SHOT_CLOCK, streak: { team: null, n: 0 }, fire: [false, false],
    effects: [], hands: [], rng, events: [], log: [],
    levels: opts.levels ?? [{}, {}],
    stats: [mkStats(), mkStats()]
  };
  for (const team of [0, 1]) {
    const deck = (opts.decks?.[team] ?? []).filter(id => CARD_BY_ID[id]).slice(0, 8);
    const order = shuffle(deck, rng);
    m.hands.push({ hand: order.slice(0, 4), queue: order.slice(4) });
    const capLvl = opts.captainLevel?.[team] ?? 1;
    const cap = spawn(m, team, CAPTAIN, capLvl, 7.5, team === 0 ? MID - 5 : MID + 5);
    cap.captain = true; cap.enter = 0;
  }
  m.ball.timer = 1.2; // jump ball after a short pause
  return m;
}

function mkStats() { return { fg2: 0, fg2a: 0, fg3: 0, fg3a: 0, steals: 0, blocks: 0, rebounds: 0, deploys: 0, tactics: 0, fires: 0, chargeSpent: 0, cardUse: {} }; }

function spawn(m, team, card, level, x, y) {
  const k = levelScale(level);
  const u = {
    id: m.nextId++, team, card: card.id, role: card.role, name: card.name, look: card.look,
    x, y, vx: 0, vy: 0, face: team === 0 ? 1 : -1,
    spd: card.spd * 1.15 * (1 + (k - 1) * 0.27),
    sho: clamp(card.sho * k, 0, .95), thr: clamp(card.thr * k, 0, .9), ins: clamp(card.ins * k, 0, .98),
    pas: clamp(card.pas * k, 0, 1), def: clamp(card.def * k, 0, 1), stl: clamp(card.stl * k, 0, 1), reb: clamp(card.reb * k, 0, 1),
    shift: card.shift, shiftMax: card.shift, enter: 0.6, fresh: 2.6, decide: 0, captain: false, tall: !!card.look?.tall,
    level, anim: 0, pts: 0
  };
  m.units.push(u);
  return u;
}

function emit(m, type, data = {}) { m.events.push({ type, t: m.t, ...data }); }
function stopBonus(m, team) { m.charge[team] = Math.min(MAX_CHARGE, m.charge[team] + STOP_BONUS); m.stats[team].stops = (m.stats[team].stops || 0) + 1; }

/* ---------- commands ---------- */

export function canPlay(m, team, handIndex, x, y) {
  if (m.over) return { ok: false, why: 'over' };
  const id = m.hands[team]?.hand[handIndex];
  const card = CARD_BY_ID[id];
  if (!card) return { ok: false, why: 'card' };
  if (m.charge[team] + 1e-9 < card.cost) return { ok: false, why: 'charge' };
  if (card.kind === 'player') {
    if (x < 0.4 || x > COURT.w - 0.4 || !inOwnHalf(team, y) || y < 0.4 || y > COURT.h - 0.4) return { ok: false, why: 'zone' };
  } else if (card.effect === 'lob') {
    if (m.poss !== team) return { ok: false, why: 'noball' };
  }
  return { ok: true, card };
}

export function play(m, team, handIndex, x = 7.5, y = MID) {
  const chk = canPlay(m, team, handIndex, x, y);
  if (!chk.ok) return chk;
  const card = chk.card;
  m.charge[team] -= card.cost;
  const h = m.hands[team];
  h.hand[handIndex] = h.queue.shift();
  h.queue.push(card.id);
  const st = m.stats[team];
  st.chargeSpent += card.cost;
  st.cardUse[card.id] = (st.cardUse[card.id] || 0) + 1;
  m.log.push({ tick: m.tick, team, card: card.id, x: +x.toFixed(2), y: +y.toFixed(2) });
  if (card.kind === 'player') {
    const mine = m.units.filter(u => u.team === team && !u.captain);
    if (mine.length >= MAX_ON_COURT) {
      const oldest = mine.filter(u => m.ball.holder !== u.id).sort((a, b) => a.shift - b.shift)[0];
      if (oldest) oldest.shift = 0;
    }
    spawn(m, team, card, m.levels[team]?.[card.id] ?? 1, x, y);
    st.deploys++;
    emit(m, 'deploy', { team, card: card.id, x, y });
  } else {
    st.tactics++;
    applyTactic(m, team, card, x, y);
    emit(m, 'tactic', { team, card: card.id, x, y });
  }
  return { ok: true, card };
}

function applyTactic(m, team, card, x, y) {
  const lvl = m.levels[team]?.[card.id] ?? 1;
  const k = levelScale(lvl);
  switch (card.effect) {
    case 'speed': m.effects.push({ kind: 'speed', team, t: card.dur * k, power: card.power }); break;
    case 'screen': m.effects.push({ kind: 'screen', team, t: card.dur * k, power: card.power }); break;
    case 'press': m.effects.push({ kind: 'press', team, t: card.dur * k, power: card.power, x, y, r: card.radius }); break;
    case 'timeout':
      if (m.poss === team) m.shotClock = SHOT_CLOCK;
      for (const u of m.units) if (u.team === team && !u.captain) u.shift = Math.min(u.shiftMax + card.power, u.shift + card.power * k);
      break;
    case 'lob': {
      const hoop = attackHoop(team);
      const mates = m.units.filter(u => u.team === team && u.enter <= 0);
      const target = mates.sort((a, b) => dist(a, hoop) - dist(b, hoop))[0];
      const holder = unitById(m, m.ball.holder);
      if (target && holder && holder.team === team) {
        target.x = clamp(hoop.x + (target.x - hoop.x) * 0.2, 1, 14);
        target.y = hoop.y + (team === 0 ? -1.0 : 1.0);
        m.ball.lob = { target: target.id, p: clamp(card.power * (0.9 + 0.1 * k), 0, .97) };
        passBall(m, holder, target, true);
      }
      break;
    }
  }
}

/* ---------- helpers ---------- */

export function unitById(m, id) { return id == null ? null : m.units.find(u => u.id === id) || null; }
function effect(m, kind, team) { return m.effects.find(e => e.kind === kind && e.team === team); }

function speedOf(m, u) {
  let s = u.spd;
  if (effect(m, 'speed', u.team)) s *= 1 + effect(m, 'speed', u.team).power;
  for (const e of m.effects) if (e.kind === 'press' && e.team !== u.team && Math.hypot(u.x - e.x, u.y - e.y) < e.r) s *= 1 - e.power;
  return s;
}

function moveToward(m, u, tx, ty, mult = 1) {
  const dx = tx - u.x, dy = ty - u.y; const d = Math.hypot(dx, dy);
  const sp = speedOf(m, u) * mult;
  if (d < 0.05) { u.vx = u.vy = 0; return; }
  const step = Math.min(d, sp * DT);
  u.vx = dx / d * sp; u.vy = dy / d * sp;
  u.x += dx / d * step; u.y += dy / d * step;
  if (Math.abs(dy) > 0.2) u.face = dy > 0 ? 1 : -1;
}

function separate(m) {
  const us = m.units;
  for (let i = 0; i < us.length; i++) for (let j = i + 1; j < us.length; j++) {
    const a = us[i], b = us[j]; const dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy);
    const min = 0.7;
    if (d > 0.0001 && d < min) { const push = (min - d) / 2; a.x -= dx / d * push; a.y -= dy / d * push; b.x += dx / d * push; b.y += dy / d * push; }
  }
  for (const u of us) { u.x = clamp(u.x, 0.3, COURT.w - 0.3); u.y = clamp(u.y, 0.3, COURT.h - 0.3); }
}

export function shotChance(m, u, at = u) {
  const hoop = attackHoop(u.team);
  const d = dist(at, hoop);
  let p;
  if (d <= 1.9) p = 0.42 + 0.6 * u.ins;
  else if (d <= THREE_R) p = 0.25 + 0.6 * (u.sho * 0.7 + u.ins * 0.3) - (d - 2) * 0.012;
  else p = 0.1 + 0.62 * u.thr - Math.max(0, d - 8) * 0.06;
  // contest
  let c = 9, cdef = 0;
  for (const o of m.units) if (o.team !== u.team && o.enter <= 0) { const dd = dist(o, at); if (dd < c) { c = dd; cdef = o.def; } }
  let open = clamp(c / 2.2, 0, 1);
  if (effect(m, 'screen', u.team)) open = clamp(open + effect(m, 'screen', u.team).power, 0, 1);
  p *= 0.5 + 0.55 * open - (c < 1.2 ? 0.18 * cdef : 0);
  if (m.units.some(o => o.team === u.team && o.role === 'regista' && o.id !== u.id && o.enter <= 0)) p += 0.03;
  return { p: clamp(p, 0.03, 0.95), pts: d > THREE_R ? 3 : 2, d, open };
}

/* ---------- ball actions ---------- */

function giveBall(m, u) {
  const prev = m.poss;
  m.ball.holder = u.id; m.ball.state = 'held'; m.ball.flight = null; m.ball.lastTeam = u.team;
  if (prev !== u.team) { m.poss = u.team; m.shotClock = SHOT_CLOCK; m.passes = 0; }
  u.decide = 0.25;
}

function passBall(m, from, to, lob = false) {
  const d = dist(from, to);
  m.ball.holder = null; m.ball.state = 'air';
  const dur = lob ? 0.7 : clamp(d / 13, 0.18, 0.75);
  m.ball.flight = { kind: 'pass', from: { x: from.x, y: from.y }, to: to.id, tx: to.x, ty: to.y, t: 0, dur, team: from.team, lob };
  m.passes = (m.passes || 0) + 1;
  // interception check now, resolved at mid-flight
  if (!lob) {
    let best = null, bestScore = 0;
    for (const o of m.units) {
      if (o.team === from.team || o.enter > 0) continue;
      const segD = pointSegDist(o, from, to);
      if (segD < 1.0) { const s = (1 - segD) * (0.05 + 0.2 * o.stl); if (s > bestScore) { bestScore = s; best = o; } }
    }
    for (const e of m.effects) if (e.kind === 'press' && e.team !== from.team && Math.hypot(to.x - e.x, to.y - e.y) < e.r) bestScore += 0.08;
    if (best && m.rng() < bestScore) m.ball.flight.intercept = best.id;
  }
  emit(m, 'pass', { team: from.team });
}

function pointSegDist(p, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y; const l2 = vx * vx + vy * vy || 1;
  const t = clamp(((p.x - a.x) * vx + (p.y - a.y) * vy) / l2, 0.15, 0.85);
  return Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t));
}

function shoot(m, u, forced = null) {
  const sc = shotChance(m, u);
  let p = forced ?? sc.p;
  // block
  const hoop = attackHoop(u.team);
  let blocked = false;
  if (sc.d < 5 && forced == null) {
    for (const o of m.units) {
      if (o.team === u.team || o.enter > 0) continue;
      if (dist(o, u) < 1.1) { const bc = 0.03 + 0.1 * o.def * (o.tall ? 1.5 : 1); if (m.rng() < bc) { blocked = o; break; } }
    }
  }
  const make = !blocked && m.rng() < p;
  const st = m.stats[u.team];
  if (sc.pts === 3) { st.fg3a++; if (make) st.fg3++; } else { st.fg2a++; if (make) st.fg2++; }
  m.ball.holder = null; m.ball.state = 'air';
  m.ball.flight = { kind: 'shot', from: { x: u.x, y: u.y }, tx: hoop.x, ty: hoop.y, t: 0, dur: blocked ? 0.25 : clamp(0.45 + sc.d * 0.04, 0.45, 0.9), team: u.team, make, pts: sc.pts, shooter: u.id, blocked: blocked ? blocked.id : null, dunk: sc.d < 1.4 };
  if (m.effects.some(e => e.kind === 'screen' && e.team === u.team)) m.effects = m.effects.filter(e => !(e.kind === 'screen' && e.team === u.team));
  m.lastShotTeam = u.team;
  emit(m, 'shot', { team: u.team, pts: sc.pts, p: +p.toFixed(2), dunk: sc.d < 1.4 });
}

function scoreBasket(m, f) {
  const team = f.team;
  let pts = f.pts;
  const onFire = m.fire[team];
  if (onFire) { pts += 1; m.fire[team] = false; }
  m.score[team] += pts;
  const shooter = unitById(m, f.shooter); if (shooter) shooter.pts += pts;
  if (m.streak.team === team) m.streak.n++; else m.streak = { team, n: 1 };
  if (m.fire[1 - team]) m.fire[1 - team] = false;
  let lit = false;
  if (m.streak.n >= 3 && !m.fire[team]) { m.fire[team] = true; m.streak.n = 0; m.stats[team].fires++; lit = true; }
  emit(m, 'score', { team, pts, fire: onFire, lit, dunk: f.dunk, shooter: f.shooter });
  // inbound to the other team
  m.ball.state = 'dead'; m.ball.timer = 0.5; m.ball.inbound = 1 - team; m.ball.holder = null;
  const h = ownHoop(1 - team); m.ball.x = h.x; m.ball.y = h.y;
  m.poss = null;
  if (m.ot && m.score[team] - m.otBase[team] >= OT_TARGET) endMatch(m);
}

function endMatch(m) {
  m.over = true;
  m.winner = m.score[0] > m.score[1] ? 0 : m.score[1] > m.score[0] ? 1 : null;
  emit(m, 'end', { winner: m.winner });
}

/* ---------- AI for on-court units (both teams) ---------- */

const SPOTS = {
  pivot: [[-1.6, 1.6], [1.6, 1.6]],
  cecchino: [[-6.1, 1.0], [6.1, 1.0], [0, 7.3], [-4.8, 5.6], [4.8, 5.6]],
  regista: [[0, 6.2], [-2.5, 5.8], [2.5, 5.8]],
  fulmine: [[-4, 4.0], [4, 4.0], [-2.6, 2.8], [2.6, 2.8]],
  mastino: [[-4.2, 4.6], [4.2, 4.6]],
  jolly: [[-3.6, 4.8], [3.6, 4.8], [0, 5.0]]
};

function spotFor(team, role, i, taken) {
  const hoop = attackHoop(team); const out = team === 0 ? -1 : 1;
  const list = SPOTS[role] || SPOTS.jolly;
  for (let k = 0; k < list.length + 3; k++) {
    const s = list[(i + k) % list.length];
    const key = `${s[0]},${s[1]}`;
    if (!taken.has(key)) { taken.add(key); return { x: hoop.x + s[0], y: hoop.y + out * s[1] }; }
  }
  return { x: hoop.x, y: hoop.y + out * 5 };
}

function offense(m, team) {
  const mine = m.units.filter(u => u.team === team && u.enter <= 0);
  const holder = unitById(m, m.ball.holder);
  const taken = new Set();
  mine.forEach((u, i) => {
    if (u === holder) return;
    const s = spotFor(team, u.role, u.id + i, taken);
    // transition: if far behind ball, run ahead
    moveToward(m, u, s.x + Math.sin(m.t * 0.9 + u.id) * 0.5, s.y);
  });
  if (!holder) return;
  holder.decide -= DT;
  const hoop = attackHoop(team);
  const sc = shotChance(m, holder);
  // movement: drive toward preferred distance
  const pref = holder.role === 'cecchino' ? 7.2 : holder.role === 'pivot' || holder.role === 'fulmine' ? 1.0 : holder.thr > 0.5 ? 6.9 : 2.5;
  const d = dist(holder, hoop);
  if (d > pref + 0.3) {
    let tx = hoop.x, ty = hoop.y;
    // sidestep the nearest defender
    const def = nearestOpp(m, holder);
    if (def && dist(def, holder) < 1.6) tx += (holder.x >= def.x ? 2.2 : -2.2);
    moveToward(m, holder, tx, ty, 0.92);
  } else { holder.vx = holder.vy = 0; }
  if (holder.decide > 0) return;
  holder.decide = 0.35;
  const urgency = clamp(1 - m.shotClock / SHOT_CLOCK, 0, 1);
  const ev = sc.p * sc.pts;
  const want = 0.8 - urgency * 0.45 - (d <= pref + 0.4 ? 0.12 : 0);
  // pass option
  let bestMate = null, bestEv = 0;
  for (const o of mine) {
    if (o === holder || o.enter > 0) continue;
    const oc = shotChance(m, o); const oev = oc.p * oc.pts * (0.85 + 0.15 * holder.pas);
    if (oev > bestEv) { bestEv = oev; bestMate = o; }
  }
  if (m.shotClock < 1.2 || (ev >= want && !(bestMate && bestEv > ev + 0.25))) { shoot(m, holder); return; }
  if (bestMate && bestEv > ev + 0.12 && (m.passes || 0) < 5 && m.rng() < 0.35 + 0.5 * holder.pas) { passBall(m, holder, bestMate); return; }
}

function nearestOpp(m, u) {
  let best = null, bd = 1e9;
  for (const o of m.units) if (o.team !== u.team && o.enter <= 0) { const d = dist(o, u); if (d < bd) { bd = d; best = o; } }
  return best;
}

function defense(m, team) {
  const mine = m.units.filter(u => u.team === team && u.enter <= 0);
  const opp = m.units.filter(u => u.team !== team && u.enter <= 0);
  const holder = unitById(m, m.ball.holder);
  const hoop = ownHoop(team);
  const assigned = new Map();
  const free = mine.slice();
  // carrier gets best stopper nearby
  const order = opp.slice().sort((a, b) => (b === holder) - (a === holder) || dist(a, hoop) - dist(b, hoop));
  for (const a of order) {
    if (!free.length) break;
    free.sort((x, y) => (dist(x, a) - (a === holder ? x.stl * 3 : 0)) - (dist(y, a) - (a === holder ? y.stl * 3 : 0)));
    assigned.set(free.shift(), a);
  }
  for (const u of mine) {
    const a = assigned.get(u);
    if (!a) { moveToward(m, u, hoop.x + Math.sin(u.id) * 1.5, hoop.y + (team === 0 ? 2.2 : -2.2)); continue; }
    const dx = hoop.x - a.x, dy = hoop.y - a.y; const dd = Math.hypot(dx, dy) || 1;
    const gap = a === holder ? 0.85 : 1.4;
    moveToward(m, u, a.x + dx / dd * gap, a.y + dy / dd * gap, 1.02);
    if (a === holder && dist(u, a) < 1.15 && m.ball.state === 'held') {
      let rate = (0.008 + 0.05 * u.stl) * (u.fresh > 0 && !u.captain ? 4 : 1); // fresh legs: a well-timed drop on the carrier
      for (const e of m.effects) if (e.kind === 'press' && e.team === team && Math.hypot(a.x - e.x, a.y - e.y) < e.r) rate += 0.12;
      if (m.rng() < rate * DT) { m.stats[team].steals++; stopBonus(m, team); emit(m, 'steal', { team, unit: u.id }); giveBall(m, u); return; }
    }
  }
}

function chaseLoose(m) {
  const b = m.ball;
  let grab = null, best = -1;
  for (const u of m.units) {
    if (u.enter > 0) continue;
    const d = Math.hypot(u.x - b.x, u.y - b.y);
    moveToward(m, u, b.x, b.y, 1.05);
    const r = 0.55 + 0.45 * u.reb + (u.tall ? 0.2 : 0);
    if (d < r) { const s = u.reb + m.rng() * 0.6; if (s > best) { best = s; grab = u; } }
  }
  if (grab) { if (m.lastShotTeam != null && grab.team !== m.lastShotTeam) stopBonus(m, grab.team); m.lastShotTeam = null; m.stats[grab.team].rebounds++; emit(m, 'rebound', { team: grab.team, unit: grab.id }); giveBall(m, grab); }
}

/* ---------- step ---------- */

export function step(m) {
  if (m.over) return;
  m.tick++; m.t += DT;
  const hot = m.ot || m.t > m.duration - 30;
  for (const team of [0, 1]) m.charge[team] = Math.min(MAX_CHARGE, m.charge[team] + DT / CHARGE_TIME * (hot ? HOT_MULT : 1) * (m.chargeMult[team] ?? 1));
  for (const e of m.effects) e.t -= DT;
  m.effects = m.effects.filter(e => e.t > 0 || e.kind === 'screen' && e.t > 0);
  // shifts and entering
  for (const u of m.units) {
    u.anim += DT;
    if (u.enter > 0) { u.enter -= DT; continue; }
    if (u.fresh > 0) u.fresh -= DT;
    if (!u.captain) u.shift -= DT;
  }
  m.units = m.units.filter(u => {
    if (u.captain || u.shift > 0) return true;
    if (m.ball.holder === u.id) { // hand off before leaving
      const mate = m.units.filter(o => o.team === u.team && o.id !== u.id && o.shift > 0).sort((a, b) => dist(a, u) - dist(b, u))[0];
      if (mate) { passBall(m, u, mate); emit(m, 'leave', { team: u.team, card: u.card }); return false; }
      return true;
    }
    emit(m, 'leave', { team: u.team, card: u.card });
    return false;
  });
  const b = m.ball;
  if (b.state === 'dead') {
    b.timer -= DT;
    for (const u of m.units) { const h = u.team === (b.inbound ?? 0) ? ownHoop(u.team) : attackHoop(u.team); if (b.inbound == null) moveToward(m, u, 7.5 + (u.id % 3 - 1) * 2, u.team === 0 ? MID - 1.5 : MID + 1.5); else moveToward(m, u, h.x + (u.id % 3 - 1) * 2.5, h.y + (u.team === 0 ? 4 : -4) * (u.team === b.inbound ? 1 : 1)); }
    if (b.timer <= 0) {
      if (b.inbound == null) { // jump ball
        const caps = m.units.filter(u => u.captain);
        const w = caps[m.rng() < 0.5 ? 0 : 1];
        b.state = 'loose'; b.x = 7.5; b.y = w.team === 0 ? MID - 0.8 : MID + 0.8; b.z = 0;
      } else {
        const mates = m.units.filter(u => u.team === b.inbound && u.enter <= 0).sort((a, c) => dist(a, b) - dist(c, b));
        const u = mates[0];
        if (u) { u.x = clamp(b.x + 1.2, 1, 14); u.y = b.y + (b.inbound === 0 ? 0.4 : -0.4); giveBall(m, u); b.inbound = null; }
      }
    }
  } else if (b.state === 'held') {
    const h = unitById(m, b.holder);
    if (!h) { b.state = 'loose'; } else {
      b.x = h.x + 0.25; b.y = h.y + 0.1 * h.face; b.z = 0.9 + Math.abs(Math.sin(m.t * 9)) * 0.5;
      m.shotClock -= DT;
      if (m.shotClock <= 0) { // violation: turnover
        emit(m, 'violation', { team: h.team });
        b.state = 'dead'; b.timer = 0.6; b.inbound = 1 - h.team; b.holder = null; m.poss = null;
        const oh = ownHoop(1 - h.team); b.x = oh.x; b.y = oh.y;
      } else {
        offense(m, h.team); defense(m, 1 - h.team);
      }
    }
  } else if (b.state === 'air') {
    const f = b.flight; f.t += DT;
    const k = clamp(f.t / f.dur, 0, 1);
    if (f.kind === 'pass') {
      const tgt = unitById(m, f.to);
      if (tgt) { f.tx = tgt.x; f.ty = tgt.y; }
      b.x = f.from.x + (f.tx - f.from.x) * k; b.y = f.from.y + (f.ty - f.from.y) * k; b.z = 1 + Math.sin(k * Math.PI) * (f.lob ? 2.5 : 0.4);
      const team = f.team;
      // everyone keeps playing their side while the ball travels
      offenseNoBall(m, team); defense(m, 1 - team);
      if (f.intercept && k >= 0.5) {
        const o = unitById(m, f.intercept);
        if (o) { m.stats[o.team].steals++; stopBonus(m, o.team); emit(m, 'steal', { team: o.team, unit: o.id, intercept: true }); giveBall(m, o); return finish(m); }
        f.intercept = null;
      }
      if (k >= 1) {
        if (tgt) {
          giveBall(m, tgt);
          if (b.lob && b.lob.target === tgt.id) { const p = b.lob.p; b.lob = null; shoot(m, tgt, p); }
        } else { b.state = 'loose'; }
      }
    } else { // shot
      b.x = f.from.x + (f.tx - f.from.x) * k; b.y = f.from.y + (f.ty - f.from.y) * k; b.z = 1.2 + Math.sin(k * Math.PI) * (f.dunk ? 0.6 : 2.2 + k);
      offenseNoBall(m, f.team, true); defense(m, 1 - f.team);
      if (k >= 1) {
        if (f.blocked) { b.state = 'loose'; b.x = clamp(f.from.x + (m.rng() - .5) * 3, 1, 14); b.y = f.from.y + (f.team === 0 ? -1.5 : 1.5); m.stats[1 - f.team].blocks++; stopBonus(m, 1 - f.team); emit(m, 'block', { team: 1 - f.team }); m.poss = null; }
        else if (f.make) { scoreBasket(m, f); }
        else {
          const ang = m.rng() * Math.PI; const r = 1.2 + m.rng() * 2.2; const hoop = attackHoop(f.team);
          b.state = 'loose'; b.x = clamp(hoop.x + Math.cos(ang) * r, 0.8, 14.2); b.y = hoop.y + (f.team === 0 ? -1 : 1) * Math.sin(ang) * r; b.z = 0.3;
          m.poss = null; emit(m, 'miss', { team: f.team });
        }
      }
    }
  } else if (b.state === 'loose') {
    b.z = Math.max(0, b.z - DT * 3);
    chaseLoose(m);
  }
  separate(m);
  return finish(m);
}

function offenseNoBall(m, team, crash = false) {
  const taken = new Set();
  m.units.filter(u => u.team === team && u.enter <= 0).forEach((u, i) => {
    const s = crash && (u.role === 'pivot' || u.reb > .6) ? { x: attackHoop(team).x + (i % 2 ? 1.4 : -1.4), y: attackHoop(team).y + (team === 0 ? -1.8 : 1.8) } : spotFor(team, u.role, u.id + i, taken);
    moveToward(m, u, s.x, s.y);
  });
}

function finish(m) {
  if (m.over) return;
  if (!m.ot && m.t >= m.duration && m.ball.state !== 'air') {
    if (m.score[0] !== m.score[1]) endMatch(m);
    else { m.ot = true; m.otStart = m.t; m.otBase = m.score.slice(); emit(m, 'overtime'); }
  } else if (m.ot && m.t >= m.otStart + OT_TIME && m.ball.state !== 'air') endMatch(m);
}

export function timeLeft(m) { return m.ot ? Math.max(0, m.otStart + OT_TIME - m.t) : Math.max(0, m.duration - m.t); }

export function drainEvents(m) { const e = m.events; m.events = []; return e; }
