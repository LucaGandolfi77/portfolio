/* The fight simulation: pure, deterministic, 60 fixed ticks per second, no DOM.
   The player, the CPU, the tests, the balance runner and the autoplay all drive this same code
   through input sources: a function (fight, side) -> intent { jab, heavy, special, taunt, guard, dodge }. */
import { BASE_MOVES, SPECIALS, byId } from '../content/roosters.js';
import { makeRng } from './rng.js';

export const TPS = 60;
export const ROUND_TICKS = 40 * TPS;
export const ROUNDS_TO_WIN = 2;
export const PERFECT_WINDOW = 8;      // ticks before the hit lands in which a dodge becomes a Counter!
export const COUNTER_TICKS = 50;      // how long the counter bonus lasts
export const COUNTER_MUL = 1.6;
export const EXPOSED_TICKS = 34;      // extra recovery for the attacker who got countered
export const BUFFER_TICKS = 8;        // a press waits this long for the fighter to be free
const INTRO_TICKS = 80, KO_TICKS = 130, TIMEUP_TICKS = 100;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Default difficulty multipliers applied to the side that `mods` targets. */
export const DIFFICULTY = {
  easy:   { dmg: 0.8, windup: 1.22, regen: 0.9 },
  normal: { dmg: 1.0, windup: 1.0, regen: 1.0 },
  hard:   { dmg: 1.1, windup: 0.94, regen: 1.05 },
};

/** Build one move table for a fighter: base, rooster overrides, training stats, gear. */
export function buildMoves(def, stats = {}, gear = [], gearDefs = {}, mods = {}) {
  const lvl = (k) => clamp(stats[k] || 0, 0, 10);
  const moves = {};
  for (const [id, base] of Object.entries(BASE_MOVES)) moves[id] = { ...base, ...(def.moves?.[id] || {}), id };
  moves.special = { ...SPECIALS[def.special], id: 'special', name: def.specialName };
  const g = { guardCost: 1, takenMul: 1, regenMul: 1, meterMul: 1, perfectBonus: def.perfectBonus || 0 };
  for (const gid of gear) {
    const m = gearDefs[gid]?.mod; if (!m) continue;
    for (const [k, v] of Object.entries(m)) {
      if (moves[k] && typeof v === 'object') {
        for (const [f, d] of Object.entries(v)) {
          if (f === 'dmgMul') moves[k].dmg *= d;
          else if (f === 'meterMul') moves[k].meter *= d;
          else moves[k][f] = (moves[k][f] || 0) + d;
        }
      } else if (k === 'perfectBonus') g.perfectBonus += v;
      else if (k in g) g[k] *= v;
    }
  }
  const speed = 1 - lvl('speed') * 0.02, power = 1 + lvl('power') * 0.025;
  for (const mv of Object.values(moves)) {
    if (mv.windup) mv.windup = Math.max(4, Math.round(mv.windup * speed * (mods.windup || 1)));
    if (mv.dmg) mv.dmg = mv.dmg * power * (mods.dmg || 1);
    if (mv.meter) mv.meter = mv.meter * (1 + lvl('spirit') * 0.04);
  }
  return {
    moves,
    hpMax: Math.round(def.hp * (1 + lvl('guard') * 0.01)),
    stMax: Math.round(def.stamina * (1 + lvl('stamina') * 0.04)),
    guardCost: g.guardCost * (1 - lvl('guard') * 0.03),
    takenMul: g.takenMul,
    regen: 0.34 * g.regenMul * (1 + lvl('stamina') * 0.02) * (mods.regen || 1),
    meterGain: g.meterMul * (1 + lvl('spirit') * 0.04),
    perfect: PERFECT_WINDOW + g.perfectBonus,
  };
}

function makeFighter(cfg, side, gearDefs) {
  const def = byId(cfg.id);
  const b = buildMoves(def, cfg.stats, cfg.gear || [], gearDefs, cfg.mods || {});
  return {
    side, id: def.id, def, ...b,
    hp: b.hpMax, st: b.stMax, meter: cfg.meter || 0,
    state: 'idle', t: 0, move: null, hitIdx: 0, dodgeStart: -99, winded: false,
    counter: 0, guardHeld: false, buffer: null, bufferT: 0, x: side === 0 ? -0.8 : 0.8, flash: 0,
    stats: { jab: 0, heavy: 0, special: 0, taunt: 0, dodge: 0, guard: 0, landed: 0, blocked: 0, counters: 0, perfects: 0, interrupts: 0, dmgDealt: 0 },
  };
}

/**
 * Create a fight. cfg = { seed, a: {id, stats, gear, mods}, b: {...}, gearDefs, roundTicks, modifiers }
 * modifiers (daily challenge): { meterMul, dodgeBonus, dmgMul }
 */
export function createFight(cfg) {
  const f = {
    tick: 0, round: 1, roundTick: 0, phase: 'intro', phaseT: 0,
    wins: [0, 0], winner: null, roundWinners: [], events: [],
    roundTicks: cfg.roundTicks || ROUND_TICKS, modifiers: cfg.modifiers || {},
    rng: makeRng(cfg.seed ?? 1),
  };
  f.fighters = [makeFighter(cfg.a, 0, cfg.gearDefs || {}), makeFighter(cfg.b, 1, cfg.gearDefs || {})];
  if (f.modifiers.dodgeBonus) for (const F of f.fighters) F.moves.dodge.invulnTo += f.modifiers.dodgeBonus;
  emit(f, 'round', { round: 1 });
  return f;
}

function emit(f, type, data = {}) { f.events.push({ type, tick: f.tick, ...data }); }

const busy = (F) => F.state === 'windup' || F.state === 'active' || F.state === 'recovery' || F.state === 'dodge'
  || F.state === 'hitstun' || F.state === 'exposed' || F.state === 'ko' || F.state === 'stance';

function canStart(F, id) {
  const mv = F.moves[id];
  if (id === 'special') return F.meter >= 100;
  if (id === 'dodge') return !F.winded && F.st >= mv.st * 0.5;
  if (mv.st && F.st <= 0) return false;
  return true;
}

function start(f, F, id) {
  const mv = F.moves[id];
  F.move = mv; F.t = 0; F.hitIdx = 0;
  if (id === 'special') { F.meter = 0; }
  if (mv.st) F.st = Math.max(0, F.st - mv.st);
  F.stats[id === 'special' ? 'special' : id]++;
  if (id === 'dodge') { F.state = 'dodge'; F.dodgeStart = f.tick; emit(f, 'dodge', { side: F.side }); return; }
  if (mv.stance) { F.state = 'stance'; emit(f, 'stance', { side: F.side }); return; }
  F.state = 'windup';
  const windup = Math.round(mv.windup * (F.winded ? 1.3 : 1));
  F.windupLen = windup;
  emit(f, 'windup', { side: F.side, move: id, kind: mv.kind, windup });
  if (windup === 0) toActive(f, F);
}

function toActive(f, F) {
  F.state = 'active'; F.t = 0;
  if (F.move.teleport) { F.behind = true; emit(f, 'teleport', { side: F.side }); }
}

/** Apply one intent to a fighter at the start of a tick. */
function applyIntent(f, F, intent) {
  if (!intent) intent = {};
  F.guardHeld = !!intent.guard;
  const press = intent.special ? 'special' : intent.dodge ? 'dodge' : intent.heavy ? 'heavy' : intent.jab ? 'jab' : intent.taunt ? 'taunt' : null;
  if (press) { F.buffer = press; F.bufferT = BUFFER_TICKS; }
  // Nebbia-style feint: a jab press during a feint-capable heavy windup turns it into a quick jab.
  if (F.state === 'windup' && F.move.id === 'heavy' && F.move.feint && intent.jab && F.t >= 6 && F.t < F.windupLen - 4) {
    emit(f, 'feint', { side: F.side }); start(f, F, 'jab'); F.buffer = null; return;
  }
  if (busy(F)) { if (F.bufferT > 0) F.bufferT--; else F.buffer = null; return; }
  if (F.buffer && canStart(F, F.buffer)) { const id = F.buffer; F.buffer = null; start(f, F, id); return; }
  if (F.buffer && F.bufferT-- <= 0) F.buffer = null;
  F.state = F.guardHeld && F.st > 0 ? 'guard' : 'idle';
}

function invulnerable(F) {
  const mv = F.move;
  if (F.state === 'dodge') return F.t >= mv.invulnFrom && F.t <= mv.invulnTo;
  if ((F.state === 'windup' || F.state === 'active') && mv && mv.invulnTo != null) {
    const t = F.state === 'windup' ? F.t : F.windupLen + F.t;
    return t >= (mv.invulnFrom || 0) && t <= mv.invulnTo;
  }
  return false;
}

/** Resolve one hit of attacker A on defender D. */
function resolveHit(f, A, D) {
  const mv = A.move;
  const mods = f.modifiers;
  // Ovidio's Calm Palm: any hit during the stance is reflected.
  if (D.state === 'stance') {
    const dmg = mv.dmg * D.moves.special.reflect * (mv.hits ? mv.hits * 0.6 : 1);
    hurt(f, D, A, dmg, D.moves.special.hitstun, 0.3);
    D.state = 'recovery'; D.t = 0; D.move = { recovery: 14 };
    emit(f, 'reflect', { side: D.side, target: A.side, dmg });
    return;
  }
  if (invulnerable(D)) {
    const sinceDodge = f.tick - D.dodgeStart;
    // A dodge started within the defender's perfect window before this hit = Counter!
    if (D.state === 'dodge' && sinceDodge <= D.perfect && A.hitIdx === 0 && mv.kind !== 'light') {
      A.state = 'exposed'; A.t = 0; A.exposedLen = EXPOSED_TICKS;
      D.counter = COUNTER_TICKS; D.stats.counters++; D.stats.perfects++;
      D.state = 'idle'; D.t = 0; D.move = null;   // a Counter! cancels the rest of the dodge
      D.meter = Math.min(100, D.meter + 12 * D.meterGain * (mods.meterMul || 1));
      emit(f, 'counter', { side: D.side, target: A.side });
    } else emit(f, 'whiff', { side: A.side, target: D.side });
    return;
  }
  const back = A.behind;
  if (D.state === 'guard' && !mv.unblockable && !back) {
    if (mv.breaksGuard || D.st <= 0) {
      D.st = Math.max(0, D.st - 20);
      hurt(f, A, D, mv.dmg * 0.55, 34, mv.push);
      emit(f, 'guardbreak', { side: D.side });
    } else {
      D.st = Math.max(0, D.st - mv.dmg * 1.6 * D.guardCost);
      D.stats.guard++; A.stats.blocked++;
      A.meter = Math.min(100, A.meter + mv.dmg * 0.25 * A.meterGain * (mods.meterMul || 1));
      D.x += (D.side ? 1 : -1) * mv.push * 0.4;
      emit(f, 'block', { side: D.side, move: mv.id });
      if (mv.kind === 'light') { A.state = 'recovery'; A.t = 0; A.move = { ...mv, recovery: mv.recovery + 12 }; emit(f, 'bounce', { side: A.side }); }
    }
    return;
  }
  let mul = 1;
  if (D.state === 'windup' && D.move.armor && mv.kind === 'light' && D.t <= D.move.armor) {
    emit(f, 'armor', { side: D.side });
    hurt(f, A, D, mv.dmg * 0.5, 0, 0, true); return;
  }
  if (D.state === 'windup' && D.move.kind !== 'taunt') { mul *= 1.25; A.stats.interrupts++; emit(f, 'interrupt', { side: A.side, target: D.side }); }
  if (D.state === 'taunt' || (D.state === 'windup' && D.move.kind === 'taunt')) mul *= 1.3;
  hurt(f, A, D, mv.dmg * mul, mv.hitstun, mv.push);
}

function hurt(f, A, D, raw, hitstun, push, keepState = false) {
  let dmg = raw * D.takenMul * (f.modifiers.dmgMul || 1);
  let counterHit = false;
  if (A.counter > 0) { dmg *= COUNTER_MUL; A.counter = 0; counterHit = true; }
  dmg = Math.round(dmg * 10) / 10;
  D.hp = Math.max(0, D.hp - dmg);
  A.stats.landed++; A.stats.dmgDealt += dmg;
  const mm = f.modifiers.meterMul || 1;
  A.meter = Math.min(100, A.meter + dmg * 0.9 * A.meterGain * mm);
  D.meter = Math.min(100, D.meter + dmg * 0.5 * D.meterGain * mm);
  D.flash = 10;
  D.x += (D.side ? 1 : -1) * (push || 0);
  emit(f, 'hit', { side: A.side, target: D.side, dmg, move: A.move?.id, big: dmg >= 12 || counterHit, counterHit });
  if (D.hp <= 0) { D.state = 'ko'; D.t = 0; return; }
  if (!keepState && hitstun) { D.state = 'hitstun'; D.t = 0; D.stunLen = hitstun; D.move = null; D.buffer = null; }
}

function stepFighter(f, F, O) {
  F.t++;
  if (F.counter > 0) F.counter--;
  if (F.flash > 0) F.flash--;
  // stamina
  const resting = F.state === 'idle' ? 1 : F.state === 'guard' ? 0.25 : F.state === 'recovery' ? 0.4 : 0;
  F.st = Math.min(F.stMax, F.st + F.regen * resting);
  if (F.st <= 0 && !F.winded) { F.winded = true; emit(f, 'winded', { side: F.side }); }
  if (F.winded && F.st >= F.stMax * 0.35) F.winded = false;
  if (F.state === 'guard' && F.st <= 0) F.state = 'idle';
  // drift back to the centre marks
  const home = F.side ? 0.8 : -0.8;
  F.x += (home - F.x) * 0.06;
  const mv = F.move;
  switch (F.state) {
    case 'windup':
      if (mv.kind === 'taunt') {
        if (F.t >= F.windupLen) { F.meter = Math.min(100, F.meter + mv.meter * (f.modifiers.meterMul || 1)); emit(f, 'taunted', { side: F.side }); F.state = 'recovery'; F.t = 0; }
        break;
      }
      if (F.t >= F.windupLen) toActive(f, F);
      break;
    case 'active': {
      const hits = mv.hits || 1, every = mv.every || 1;
      const due = mv.travel ? mv.travel : F.hitIdx * every;
      if (F.hitIdx < hits && F.t >= due) { if (O.state !== 'ko') resolveHit(f, F, O); F.hitIdx++; }
      if (F.state === 'active' && F.t >= Math.max(mv.active, due + 1) && F.hitIdx >= hits) { F.state = 'recovery'; F.t = 0; F.behind = false; }
      break;
    }
    case 'recovery':
      if (F.t >= (mv?.recovery ?? 10)) { F.state = 'idle'; F.t = 0; F.move = null; }
      break;
    case 'dodge':
      if (F.t >= mv.invulnTo + mv.recovery) { F.state = 'idle'; F.t = 0; F.move = null; }
      break;
    case 'stance':
      if (F.t >= mv.active) { F.state = 'recovery'; F.t = 0; F.move = { recovery: mv.recovery }; }
      break;
    case 'hitstun':
      if (F.t >= F.stunLen) { F.state = 'idle'; F.t = 0; }
      break;
    case 'exposed':
      if (F.t >= F.exposedLen) { F.state = 'idle'; F.t = 0; F.move = null; F.behind = false; }
      break;
  }
}

function resetRound(f) {
  for (const F of f.fighters) {
    F.hp = F.hpMax; F.st = F.stMax; F.meter = Math.round(F.meter * 0.5);
    F.state = 'idle'; F.t = 0; F.move = null; F.counter = 0; F.winded = false; F.buffer = null; F.behind = false;
    F.x = F.side ? 0.8 : -0.8;
  }
  f.roundTick = 0;
}

function endRound(f, winnerSide, how) {
  f.wins[winnerSide]++;
  f.roundWinners.push(winnerSide);
  emit(f, 'roundEnd', { winner: winnerSide, how, round: f.round });
  if (f.wins[winnerSide] >= ROUNDS_TO_WIN) { f.phase = 'over'; f.winner = winnerSide; emit(f, 'matchEnd', { winner: winnerSide }); }
}

/** Advance one tick. inputs = [intentA, intentB]. */
export function step(f, inputs = []) {
  f.events.length = 0;
  f.tick++; f.phaseT++;
  if (f.phase === 'intro') {
    if (f.phaseT >= INTRO_TICKS) { f.phase = 'fight'; f.phaseT = 0; emit(f, 'fight'); }
    return f;
  }
  if (f.phase === 'ko' || f.phase === 'timeup') {
    for (const F of f.fighters) F.t++;
    if (f.phaseT >= (f.phase === 'ko' ? KO_TICKS : TIMEUP_TICKS)) {
      if (f.winner != null) { f.phase = 'over'; return f; }
      f.round++; resetRound(f); f.phase = 'intro'; f.phaseT = 0; emit(f, 'round', { round: f.round });
    }
    return f;
  }
  if (f.phase === 'over') return f;
  f.roundTick++;
  const [A, B] = f.fighters;
  applyIntent(f, A, inputs[0]);
  applyIntent(f, B, inputs[1]);
  stepFighter(f, A, B);
  stepFighter(f, B, A);
  const koA = A.hp <= 0, koB = B.hp <= 0;
  if (koA || koB) {
    const w = koA && koB ? (A.stats.dmgDealt >= B.stats.dmgDealt ? 0 : 1) : koA ? 1 : 0;
    f.fighters[1 - w].state = 'ko'; f.fighters[1 - w].t = 0;
    emit(f, 'ko', { side: 1 - w });
    f.phase = 'ko'; f.phaseT = 0;
    endRound(f, w, 'ko');
    if (f.phase === 'over') { f.phase = 'ko'; f.winner = w; }
    return f;
  }
  if (f.roundTick >= f.roundTicks) {
    const pa = A.hp / A.hpMax, pb = B.hp / B.hpMax;
    const w = Math.abs(pa - pb) < 1e-6 ? (A.stats.dmgDealt >= B.stats.dmgDealt ? 0 : 1) : pa > pb ? 0 : 1;
    emit(f, 'timeup', { winner: w });
    f.phase = 'timeup'; f.phaseT = 0;
    endRound(f, w, 'time');
    if (f.phase === 'over') { f.phase = 'timeup'; f.winner = w; }
  }
  return f;
}

export const isOver = (f) => f.phase === 'over';

/** What a fighter's opponent can read right now: the telegraph the view and the AI both use. */
export function telegraph(F) {
  if (F.state !== 'windup' || !F.move) return null;
  const left = F.windupLen - F.t;
  const kind = F.move.kind === 'taunt' ? 'taunt' : F.move.id === 'jab' ? 'light' : F.move.unblockable ? 'unblockable' : F.move.id === 'special' ? 'special' : 'heavy';
  return { kind, left, total: F.windupLen, move: F.move.id };
}

/** Run a whole fight headless with two input sources. Returns the finished fight. */
export function runFight(cfg, srcA, srcB, maxTicks = 60 * 60 * 6) {
  const f = createFight(cfg);
  while (f.phase !== 'over' && f.tick < maxTicks) step(f, [srcA(f, 0), srcB(f, 1)]);
  return f;
}
