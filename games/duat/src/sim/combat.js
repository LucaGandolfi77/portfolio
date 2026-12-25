/* The fighting: the player's state machine (stamina, i-frames, Golden Parry, guard, flasks,
   spells), enemy AI with telegraphed attacks, and hit resolution. Pure logic: positions are
   plain numbers on the ground plane, and everything that should make a sound or a flash is
   pushed to an `ev` array the game reads after each step. Yaw 0 faces +Z. */
import { move, spawnProjectile, blocked, depthAt, findPath } from './world.js';

/* Difficulty and assists: plain multipliers read by the fights. `floor` keeps the last breath of
   life in the most forgiving mode. */
export const RULES = {
  gentle:  { dmgIn: 0.5, windup: 1.3, parry: 0.1, hp: 0.8, feints: 0, cooldown: 1.35, ka: 1.2, floor: false },
  classic: { dmgIn: 1, windup: 1.06, parry: 0.02, hp: 1, feints: 1, cooldown: 1, ka: 1, floor: false },
  granite: { dmgIn: 1.35, windup: 0.95, parry: -0.02, hp: 1.2, feints: 1.3, cooldown: 0.85, ka: 1.3, floor: false },
  story:   { dmgIn: 0.35, windup: 1.45, parry: 0.14, hp: 0.6, feints: 0, cooldown: 1.6, ka: 1.4, floor: true },
};

export const P = {
  radius: 0.42,
  walk: 4.7, guardWalk: 2.1, attackWalk: 0.9, lockWalk: 4.0,
  light: { windup: 0.13, active: 0.1, recover: 0.3, stam: 13, dmg: 24, range: 2.7, arc: 1.35, poise: 14, step: 1.4 },
  heavy: { windup: 0.46, active: 0.12, recover: 0.5, stam: 30, dmg: 54, range: 3.0, arc: 1.1, poise: 42, step: 2.2 },
  riposte: { windup: 0.12, active: 0.1, recover: 0.45, stam: 0, dmg: 30, range: 3.2, arc: 1.6, poise: 0, step: 1.0, mult: 3.2 },
  dodge: { dur: 0.46, iFrom: 0.02, iTo: 0.34, speed: 10.5, stam: 18 },
  hitstun: 0.36, guardBreak: 1.0,
  flask: { dur: 1.05, at: 0.55 },
  spell: { dur: 0.62, at: 0.28, stam: 26 },
  regenDelay: 0.6,
  buffer: 0.28,
  parryCost: 6,
};

/* The weapons of the right hand. `light` is the combo chain (one entry per blow), `cancel` is how
   far into the recovery a dodge may cut it short (0 = as soon as the blow has landed), `shield`
   false means the left hand is busy (no buckler: a narrower parry, a guard that leaks). */
const LEAP = { windup: 0.2, active: 0.14, recover: 0.42, stam: 22, dmg: 40, range: 2.9, arc: 1.5, poise: 40, step: 3.2, leap: true };
export const WEAPONS = {
  khopesh: {
    name: 'Golden Khopesh', model: 'khopesh_gold', cancel: 0.35, shield: true,
    light: [P.light, P.light, { ...P.light, windup: 0.16, dmg: 30, poise: 20, arc: 1.6, recover: 0.36 }],
    heavy: P.heavy, leap: LEAP,
  },
  glaive: {
    name: 'Glaive of Waset', model: 'glaive_waset', cancel: 0.5, shield: true,
    light: [
      { windup: 0.22, active: 0.12, recover: 0.42, stam: 17, dmg: 30, range: 3.9, arc: 0.7, poise: 20, step: 1.0, thrust: true },
      { windup: 0.26, active: 0.14, recover: 0.5, stam: 20, dmg: 33, range: 3.7, arc: 2.5, poise: 24, step: 0.6 },
    ],
    heavy: { windup: 0.62, active: 0.14, recover: 0.6, stam: 36, dmg: 74, range: 4.3, arc: 1.2, poise: 62, step: 1.6 },
    leap: { ...LEAP, dmg: 52, range: 3.8, arc: 1.0, step: 3.8, thrust: true },
  },
  twin: {
    name: 'Twin Khopesh of Montu', model: 'khopesh_gold', cancel: 0, shield: false, twin: true,
    light: [
      { windup: 0.09, active: 0.08, recover: 0.22, stam: 9, dmg: 15, range: 2.5, arc: 1.6, poise: 8, step: 1.1 },
      { windup: 0.08, active: 0.08, recover: 0.22, stam: 9, dmg: 15, range: 2.5, arc: 1.6, poise: 8, step: 1.1 },
      { windup: 0.09, active: 0.08, recover: 0.24, stam: 9, dmg: 16, range: 2.5, arc: 1.6, poise: 8, step: 1.1 },
      { windup: 0.14, active: 0.1, recover: 0.34, stam: 12, dmg: 24, range: 2.6, arc: 2.2, poise: 16, step: 1.4 },
    ],
    heavy: { windup: 0.34, active: 0.3, recover: 0.42, stam: 30, dmg: 42, range: 2.7, arc: 7, poise: 30, step: 0.8, whirl: true },
    leap: { ...LEAP, windup: 0.16, dmg: 34 },
  },
  bow: {
    name: 'Bow of Sekhmet', model: 'bow_sekhmet', cancel: 0.2, shield: true, ranged: true,
    light: [{ windup: 0.2, active: 0.05, recover: 0.3, stam: 10, dmg: 20, range: 0, arc: 0, poise: 12, step: 0, shot: 1 }],
    heavy: { windup: 0.6, active: 0.05, recover: 0.42, stam: 28, dmg: 24, range: 0, arc: 0, poise: 20, step: 0, shot: 3 },
    leap: { ...LEAP, windup: 0.16, dmg: 24, step: -3.0, shot: 1, range: 0 },
  },
};
export const weaponOf = p => WEAPONS[p.weapon] || WEAPONS.khopesh;
/* the move a player is in (or about to be in) */
export const moveOf = p => (p.state === 'riposte' ? P.riposte : p.move || P[p.state]);

const TAU = Math.PI * 2;
export const wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
export const angleTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const turnToward = (cur, target, max) => cur + Math.max(-max, Math.min(max, wrap(target - cur)));

/* ------------------------------------------------------------------ player */

export function createPlayer(d, x = 0, z = 0, yaw = 0) {
  return {
    kind: 'player', x, z, y: 0, yaw, radius: P.radius,
    hp: d.maxHp, stamina: d.maxStamina, flasks: d.maxFlasks,
    d, state: 'idle', t: 0, combo: 0, hitDone: false,
    iframes: false, guardHeld: false, spentAt: -10, clock: 0,
    buffer: null, bufferT: 0, lock: null, spell: null,
    vx: 0, vz: 0, dodgeX: 0, dodgeZ: 1, target: null, lastHurt: -10,
    weapon: 'khopesh', move: null, lastDodge: -10,
    rules: RULES.classic, slow: 1, hidden: false, lit: false, swims: false,
  };
}

export function setDerived(p, d, refill = false) {
  p.d = d;
  if (refill) { p.hp = d.maxHp; p.stamina = d.maxStamina; p.flasks = d.maxFlasks; }
  p.hp = Math.min(p.hp, d.maxHp);
  p.stamina = Math.min(p.stamina, d.maxStamina);
}

/* Queue an action: 'light', 'heavy', 'parry', 'dodge', 'flask', 'spell'. Buffered for a moment
   so a press during recovery is not lost. */
export function press(p, action) {
  p.buffer = action;
  p.bufferT = P.buffer;
}

const busy = p => !(p.state === 'idle' || p.state === 'guard');
const attackLen = a => a.windup + a.active + a.recover;
const ATTACKS = new Set(['light', 'heavy', 'riposte', 'leap']);

function spend(p, n) {
  p.stamina -= n;
  p.spentAt = p.clock;
}

function canStart(p, action) {
  if (p.state === 'dead') return false;
  if (!busy(p)) return true;
  /* cancel the end of an attack's recovery into a dodge or the next swing; a dodge may also pull
     a blow during the first half of its wind-up (the stamina is lost) */
  if (ATTACKS.has(p.state)) {
    const a = moveOf(p);
    if (action === 'dodge' && p.t < a.windup * 0.5) return true;
    const w = weaponOf(p);
    return p.t > a.windup + a.active + a.recover * (action === 'dodge' ? w.cancel : 0.55);
  }
  /* a heavy pressed at the end of a roll becomes a leaping attack */
  if (p.state === 'dodge' && action === 'heavy' && p.t > P.dodge.dur * 0.45) return true;
  if (p.state === 'parry' && action === 'dodge' && p.t > p.d.parryWindow) return true;
  return false;
}

function start(p, action, enemies, ev) {
  if (action === 'flask') {
    if (p.flasks <= 0) { ev.push({ type: 'empty-flask' }); return true; }
    p.state = 'flask'; p.t = 0; p.hitDone = false;
    return true;
  }
  if (action === 'spell') {
    if (!p.spell) { ev.push({ type: 'no-spell' }); return true; }
    if (p.stamina <= 0) return false;
    spend(p, P.spell.stam);
    p.state = 'spell'; p.t = 0; p.hitDone = false;
    return true;
  }
  if (action === 'dodge') {
    if (p.stamina <= 0) return false;
    spend(p, P.dodge.stam);
    const mx = p.vx, mz = p.vz, len = Math.hypot(mx, mz);
    if (len > 0.1) { p.dodgeX = mx / len; p.dodgeZ = mz / len; } else { p.dodgeX = -Math.sin(p.yaw); p.dodgeZ = -Math.cos(p.yaw); }
    p.state = 'dodge'; p.t = 0; p.lastDodge = p.clock; p.move = null;
    ev.push({ type: 'dodge' });
    return true;
  }
  if (action === 'parry') {
    spend(p, P.parryCost);
    p.state = 'parry'; p.t = 0;
    ev.push({ type: 'parry-raise' });
    return true;
  }
  if (action === 'light' || action === 'heavy') {
    if (p.stamina <= 0) return false;
    /* a light blow on a staggered enemy in front of you becomes a riposte */
    if (action === 'light') {
      const r = riposteTarget(p, enemies);
      if (r) {
        p.state = 'riposte'; p.t = 0; p.hitDone = false; p.target = r;
        p.yaw = angleTo(p, r);
        ev.push({ type: 'riposte-start' });
        return true;
      }
    }
    const w = weaponOf(p);
    if (action === 'heavy' && (p.state === 'dodge' || p.clock - p.lastDodge < P.dodge.dur + 0.22)) {
      spend(p, w.leap.stam);
      p.combo = 0; p.move = w.leap;
      p.state = 'leap'; p.t = 0; p.hitDone = false; p.iframes = false;
      ev.push({ type: 'swing', heavy: true, combo: 0, leap: true });
      return true;
    }
    p.combo = p.state === 'light' ? (p.combo + 1) % w.light.length : 0;
    const a = action === 'light' ? w.light[p.combo] : w.heavy;
    spend(p, a.stam);
    p.move = a;
    p.state = action; p.t = 0; p.hitDone = false;
    ev.push({ type: 'swing', heavy: action === 'heavy', combo: p.combo });
    return true;
  }
  return false;
}

function riposteTarget(p, enemies) {
  let best = null, bd = 3.4;
  for (const e of enemies) {
    if (!e.alive || e.state !== 'stagger' || !e.parried) continue;
    const d = dist(p, e) - e.radius;
    if (d < bd && Math.abs(wrap(angleTo(p, e) - p.yaw)) < 1.2) { best = e; bd = d; }
  }
  return best;
}

/* Hits every enemy inside the swing arc. */
function strike(p, a, enemies, ev, riposte = false, world = null) {
  const fwdYaw = p.yaw;
  if (a.shot) {
    /* arrows: one, or a fan of burning ones */
    for (let i = 0; i < a.shot; i++) {
      const ang = fwdYaw + (i - (a.shot - 1) / 2) * 0.16;
      const sx = Math.sin(ang), sz = Math.cos(ang);
      spawnProjectile(world, p.x + sx * 0.7, p.y + 1.35, p.z + sz * 0.7, sx * 30, sz * 30,
        { dmg: a.dmg * p.d.damage * (p.state === 'heavy' ? p.d.heavyBonus : 1), owner: 'player', kind: a.shot > 1 ? 'fire_arrow' : 'arrow', r: 0.3, life: 1.4, poise: a.poise });
    }
    ev.push({ type: 'shot', n: a.shot });
    return;
  }
  ev.push({ type: 'strike', kind: p.state === 'leap' ? 'heavy' : p.state, combo: p.combo, weapon: p.weapon, whirl: !!a.whirl, thrust: !!a.thrust });
  for (const e of enemies) {
    if (!e.alive) continue;
    if (riposte && e !== p.target) continue;
    const d = dist(p, e);
    if (d > a.range + e.radius || Math.abs(e.y - p.y) > 2.2 || e.submerged) continue;
    const off = Math.abs(wrap(angleTo(p, e) - fwdYaw));
    if (off > a.arc / 2 + Math.atan2(e.radius, Math.max(d, 0.1)) && !(riposte && e === p.target)) continue;
    let dmg = a.dmg * p.d.damage;
    if (p.state === 'heavy' || p.state === 'leap') dmg *= p.d.heavyBonus;
    if (p.lock === e) dmg *= p.d.lockBonus;
    if (riposte) dmg *= P.riposte.mult;
    /* a blow out of hiding, on someone who has not seen you */
    if (!e.aggro && !e.def.passive && !e.def.boss && !e.def.object) { dmg *= 2.2; ev.push({ type: 'ambush', target: e }); }
    damageEnemy(e, dmg, a.poise, ev, riposte ? 'riposte' : p.state === 'leap' ? 'heavy' : p.state);
  }
}

export function damageEnemy(e, dmg, poise, ev, how = 'hit') {
  if (!e.alive) return;
  /* things of the dark are smoke until light touches them */
  if (e.def.umbral && !e.lit) { dmg *= 0.2; poise = 0; ev.push({ type: 'smoke', target: e }); }
  dmg = Math.max(1, Math.round(dmg * (e.def.armor ?? 1) * (e.guardUp ? 0.5 : 1)));
  e.hp -= dmg;
  e.aggro = true;
  ev.push({ type: 'hit', target: e, dmg, how });
  if (e.hp <= 0) {
    if (e.def.yields) { e.hp = 1; e.alive = false; e.state = 'yield'; e.t = 0; ev.push({ type: 'yield', target: e }); return; }
    e.hp = 0; e.alive = false; e.state = 'dead'; e.t = 0;
    ev.push({ type: 'kill', target: e });
    return;
  }
  if (e.def.object) return;
  if (e.def.passive) { e.state = 'flee'; e.t = 0; return; }
  if (e.state === 'chase') { e.cd = Math.min(e.cd, 0.35); e.pressed = (e.pressed || 0) + 1; }
  /* just out of a stagger: a moment of footing before it can be broken again */
  if (e.steady > 0) return;
  e.poise -= poise;
  if (e.poise <= 0 && e.state !== 'stagger') {
    e.poise = e.def.poise;
    e.state = 'stagger'; e.t = 0; e.staggerDur = e.def.boss ? 0.8 : 1.0; e.parried = how === 'heavy';
    e.steady = e.staggerDur + (e.def.boss ? 5 : 2.2);
    ev.push({ type: 'poise-break', target: e });
  }
}

/* Move input is world-space (mx, mz), length ≤ 1. */
export function updatePlayer(p, dt, mx, mz, world, enemies, ev) {
  p.clock += dt;
  p.t += dt;
  if (p.bufferT > 0) p.bufferT -= dt; else p.buffer = null;
  p.vx = mx; p.vz = mz;
  if (p.state === 'dead') return;

  /* stamina */
  const regenOk = p.clock - p.spentAt > P.regenDelay && !['light', 'heavy', 'riposte', 'leap', 'dodge', 'spell'].includes(p.state);
  if (regenOk) p.stamina = Math.min(p.d.maxStamina, p.stamina + p.d.staminaRegen * (p.state === 'guard' ? 0.35 : 1) * dt);

  /* queued action */
  if (p.buffer && canStart(p, p.buffer)) {
    const a = p.buffer;
    if (start(p, a, enemies, ev)) { p.buffer = null; p.bufferT = 0; }
  }

  let speed = 0;
  switch (p.state) {
    case 'idle':
      speed = p.lock ? P.lockWalk : P.walk;
      if (p.guardHeld) { p.state = 'guard'; p.t = 0; }
      break;
    case 'guard':
      speed = P.guardWalk;
      if (!p.guardHeld) { p.state = 'idle'; p.t = 0; }
      break;
    case 'parry':
      speed = P.guardWalk;
      if (p.t > p.d.parryWindow + p.rules.parry + 0.12) { p.state = p.guardHeld ? 'guard' : 'idle'; p.t = 0; }
      break;
    case 'light': case 'heavy': case 'riposte': case 'leap': {
      const a = moveOf(p);
      speed = a.shot ? P.guardWalk : P.attackWalk;
      const from = p.state === 'leap' ? 0 : a.windup * 0.4;
      if (a.step && p.t < a.windup + a.active && p.t > from) {
        /* step into the swing, unless already touching the target (a bow's leap hops back) */
        const near = a.step > 0 && p.lock && p.lock.alive && dist(p, p.lock) < p.lock.radius + 1.3;
        const span = a.windup + a.active - from;
        if (!near) move(world, p, Math.sin(p.yaw) * a.step * dt / span, Math.cos(p.yaw) * a.step * dt / span, p.radius);
      }
      if (a.whirl && p.t >= a.windup && p.t < a.windup + a.active) {
        /* the whirl hits twice: at the start and at the end of the turn */
        if (!p.hitDone) { p.hitDone = true; strike(p, a, enemies, ev, false, world); p.whirl2 = false; }
        else if (!p.whirl2 && p.t >= a.windup + a.active * 0.8) { p.whirl2 = true; strike(p, { ...a, dmg: a.dmg * 0.6, poise: a.poise * 0.5 }, enemies, ev, false, world); }
      } else if (!p.hitDone && p.t >= a.windup) {
        p.hitDone = true;
        strike(p, a, enemies, ev, p.state === 'riposte', world);
      }
      if (p.t >= attackLen(a)) { p.state = 'idle'; p.t = 0; p.target = null; p.move = null; }
      break;
    }
    case 'dodge': {
      const D = P.dodge;
      p.iframes = p.t >= D.iFrom && p.t <= D.iTo;
      const k = 1 - Math.min(1, p.t / D.dur);
      move(world, p, p.dodgeX * D.speed * k * 1.6 * dt, p.dodgeZ * D.speed * k * 1.6 * dt, p.radius);
      if (p.t >= D.dur) { p.state = 'idle'; p.t = 0; p.iframes = false; }
      break;
    }
    case 'flask':
      speed = P.guardWalk * 0.8;
      if (!p.hitDone && p.t >= P.flask.at) {
        p.hitDone = true;
        p.flasks--;
        p.hp = Math.min(p.d.maxHp, p.hp + p.d.flaskHeal);
        ev.push({ type: 'heal', amount: p.d.flaskHeal });
      }
      if (p.t >= P.flask.dur) { p.state = 'idle'; p.t = 0; }
      break;
    case 'spell':
      speed = P.attackWalk;
      if (!p.hitDone && p.t >= P.spell.at) { p.hitDone = true; castSpell(p, world, enemies, ev); }
      if (p.t >= P.spell.dur) { p.state = 'idle'; p.t = 0; }
      break;
    case 'hitstun':
      if (p.t >= (p.stunDur || P.hitstun)) { p.state = p.guardHeld ? 'guard' : 'idle'; p.t = 0; }
      break;
  }
  if (p.state !== 'dodge') p.iframes = false;
  if (speed > 0 && (mx || mz)) {
    const wade = depthAt(world, p.x, p.z) > 0.3 ? 0.68 : 1;
    speed *= p.slow * wade;
    move(world, p, mx * speed * dt, mz * speed * dt, p.radius);
  }
}

function castSpell(p, world, enemies, ev) {
  if (p.spell === 'isfet_flame') {
    const sx = Math.sin(p.yaw), sz = Math.cos(p.yaw);
    spawnProjectile(world, p.x + sx * 0.8, p.y + 1.3, p.z + sz * 0.8, sx * 17, sz * 17,
      { dmg: 44 * p.d.damage, owner: 'player', kind: 'isfet', r: 0.5, life: 2.2 });
    ev.push({ type: 'chaos-spell' });
  } else if (p.spell === 'ra_utterance') {
    const R = 4.2;
    for (const e of enemies) {
      if (!e.alive || dist(p, e) > R + e.radius) continue;
      damageEnemy(e, 26 * p.d.spellPower, 55, ev, 'utterance');
    }
    ev.push({ type: 'utterance', radius: R });
  }
}

/* An enemy blow (or projectile) reaches the player. Returns 'dodged' | 'parry' | 'block' | 'hurt' | 'none'. */
export function hitPlayer(p, dmg, src, ev, attacker = null, unparryable = false) {
  if (p.state === 'dead') return 'none';
  if (p.iframes) { ev.push({ type: 'dodged' }); return 'dodged'; }
  const front = Math.abs(wrap(angleTo(p, src) - p.yaw)) < 1.15;
  if (front && p.state === 'parry' && p.t <= p.d.parryWindow + p.rules.parry && !unparryable) {
    p.stamina = Math.min(p.d.maxStamina, p.stamina + 12);
    if (attacker && attacker.alive) {
      attacker.state = 'stagger'; attacker.t = 0; attacker.parried = true;
      attacker.staggerDur = attacker.def.parryStagger ?? 1.6;
      attacker.poise = attacker.def.poise;
      damageEnemy(attacker, 8 * p.d.spellPower, 0, ev, 'flash');
    }
    ev.push({ type: 'parry', target: attacker });
    return 'parry';
  }
  if (front && (p.state === 'guard' || p.state === 'parry')) {
    spend(p, dmg * p.d.guardCost);
    if (p.stamina < 0) {
      p.stamina = 0;
      p.state = 'hitstun'; p.t = 0; p.stunDur = P.guardBreak;
      hurt(p, dmg * 0.5, ev);
      ev.push({ type: 'guard-break' });
      return 'hurt';
    }
    if (p.d.guardChip) hurt(p, dmg * p.d.guardChip, ev, false);
    ev.push({ type: 'block' });
    return 'block';
  }
  hurt(p, dmg, ev);
  return 'hurt';
}

export function hurt(p, dmg, ev, stagger = true) {
  if (p.state === 'dead') return;
  dmg = Math.round(dmg * p.rules.dmgIn);
  if (dmg <= 0) return;
  p.hp -= dmg;
  if (p.rules.floor && p.hp < 1) p.hp = 1;
  p.lastHurt = p.clock;
  ev.push({ type: 'hurt', dmg });
  if (p.hp <= 0) {
    p.hp = 0; p.state = 'dead'; p.t = 0; p.iframes = false;
    ev.push({ type: 'death' });
    return;
  }
  if (stagger && dmg >= 10 && p.state !== 'dodge') { p.state = 'hitstun'; p.t = 0; p.stunDur = P.hitstun; }
}

/* ------------------------------------------------------------------ enemies */

let nextId = 1;
export function createEnemy(def, x, z, yaw = 0) {
  return {
    uid: nextId++, kind: def.id, def, x, z, y: 0, yaw, radius: def.radius,
    hp: def.hp, maxHp: def.hp, poise: def.poise, alive: true, aggro: false,
    state: 'idle', t: 0, cd: 0.8, attack: null, hitDone: false, staggerDur: 1,
    parried: false, home: { x, z, yaw }, wander: { x, z }, phase: 1, tx: 0, tz: 0, strafe: 1,
    token: true, rest: 0, hold: 0, sweep: 0, steady: 0, lit: false, submerged: !!def.lurk, swims: !!def.swims, path: null, pathT: 0, fed: false,
  };
}

/* Pack tactics: only one enemy of a group (two in a big one) may press the attack at a time;
   the others keep a wider ring and drift round to the player's back, waiting their turn. Bosses
   and static enemies are always free. Call once per step before updateEnemy. */
const ENGAGED = new Set(['chase', 'windup', 'active', 'recover', 'feint']);
export function coordinateEnemies(list, p, world = null) {
  const pack = [];
  /* nobody stands inside anybody else */
  if (world) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    if (!a.alive || !b.alive || a.def.static || b.def.static) continue;
    const dx = b.x - a.x, dz = b.z - a.z, dd = Math.hypot(dx, dz), min = a.radius + b.radius;
    if (dd >= min || dd < 1e-4) continue;
    const push = (min - dd) * 0.5 / dd;
    move(world, a, -dx * push, -dz * push);
    move(world, b, dx * push, dz * push);
  }
  for (const e of list) {
    if (!e.alive || e.def.passive || e.def.boss || e.def.static || e.def.duel) { e.token = true; continue; }
    if (ENGAGED.has(e.state)) pack.push(e); else e.token = true;
  }
  if (pack.length < 2) { for (const e of pack) e.token = true; return; }
  const slots = pack.length >= 4 ? 2 : 1;
  /* whoever is mid-attack keeps the token; then the nearest rested ones */
  const busyN = pack.filter(e => e.state !== 'chase').length;
  pack.sort((a, b) => (a.state !== 'chase' ? -1 : 0) - (b.state !== 'chase' ? -1 : 0) || (a.rest > 0) - (b.rest > 0) || dist(a, p) - dist(b, p));
  let free = Math.max(slots, busyN);
  pack.forEach((e, i) => { e.token = i < free; e.flank = i; });
}

function chooseAttack(e, d, rng) {
  const list = e.def.attacks.filter(a => (a.phase ?? 1) <= e.phase && d <= a.range + 1.5 && d >= (a.minRange ?? 0));
  if (!list.length) return null;
  let total = 0;
  for (const a of list) total += a.weight ?? 1;
  let r = rng.next() * total;
  for (const a of list) { r -= a.weight ?? 1; if (r <= 0) return a; }
  return list[0];
}

const speedOf = e => e.def.speed * (e.phase > 1 ? 1.2 : 1);
const windOf = (e, a) => a.windup * (e.phase > 1 ? 0.85 : 1);

const HALF = [0.5];
export function updateEnemy(e, dt, p, world, rng, ev) {
  e.t += dt;
  if (!e.alive) return;
  const d = dist(e, p);
  const face = angleTo(e, p);
  const def = e.def;

  e.steady -= dt;
  const marks = def.phases || HALF;
  if (def.boss && e.phase <= marks.length && e.hp < e.maxHp * marks[e.phase - 1] && e.state !== 'windup' && e.state !== 'active') {
    e.phase++;
    e.state = 'roar'; e.t = 0; e.hitDone = false; e.poise = def.poise;
    ev.push({ type: 'phase', target: e });
    if (def.summon && !(def.summon.phase > e.phase)) ev.push({ type: 'summon', target: e, kind: def.summon.type, n: def.summon.n });
  }

  if (def.passive) {
    /* passive souls drift around their spot and shy away from the living */
    if (e.state === 'flee' && e.t < 2) {
      const a = face + Math.PI;
      move(world, e, Math.sin(a) * def.speed * 1.6 * dt, Math.cos(a) * def.speed * 1.6 * dt);
      e.yaw = a;
      return;
    }
    const wd = Math.hypot(e.wander.x - e.x, e.wander.z - e.z);
    if (wd < 0.4 || e.t > 6) {
      e.wander.x = e.home.x + rng.range(-3, 3);
      e.wander.z = e.home.z + rng.range(-3, 3);
      e.t = 0;
    }
    const a = Math.atan2(e.wander.x - e.x, e.wander.z - e.z);
    e.yaw = turnToward(e.yaw, a, 2 * dt);
    move(world, e, Math.sin(e.yaw) * def.speed * 0.4 * dt, Math.cos(e.yaw) * def.speed * 0.4 * dt);
    return;
  }

  switch (e.state) {
    case 'idle': {
      e.yaw = turnToward(e.yaw, e.home.yaw, dt);
      /* standing in the reeds, or behind a wall, you are hard to notice */
      const sight = def.aggro * (p.hidden ? 0.28 : 1);
      if (p.state !== 'dead' && Math.abs(e.y - p.y) < 3.5 && ((d < sight && (d < 4 || !blocked(world, e.x, e.z, p.x, p.z))) || e.aggro)) { e.state = 'chase'; e.t = 0; e.aggro = true;
        if (e.submerged) { e.submerged = false; e.state = 'emerge'; ev.push({ type: 'emerge', target: e }); }
        ev.push({ type: 'alert', target: e });
      }
      break;
    }
    case 'emerge':
      if (e.t >= 0.55) { e.state = 'chase'; e.t = 0; e.cd = 0.05; }
      break;
    case 'return': {
      const hd = Math.hypot(e.home.x - e.x, e.home.z - e.z);
      const a = Math.atan2(e.home.x - e.x, e.home.z - e.z);
      e.yaw = turnToward(e.yaw, a, 4 * dt);
      move(world, e, Math.sin(a) * speedOf(e) * dt, Math.cos(a) * speedOf(e) * dt);
      e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.25 * dt);
      if (hd < 0.6 || e.t > 12) { e.x = e.home.x; e.z = e.home.z; e.state = 'idle'; e.t = 0; e.aggro = false; e.submerged = !!def.lurk; }
      break;
    }
    case 'chase': {
      if (p.state === 'dead') { e.state = 'return'; e.t = 0; break; }
      if (!def.boss && Math.hypot(e.home.x - e.x, e.home.z - e.z) > def.leash) { e.state = 'return'; e.t = 0; e.aggro = false; break; }
      e.cd -= dt;
      e.rest -= dt;
      e.yaw = turnToward(e.yaw, face, def.turn * dt);
      /* someone drinking from a flask in reach is an invitation */
      if (p.state === 'flask' && e.token && d < 6) e.cd = Math.min(e.cd, 0.05);
      const a = e.cd <= 0 && e.token ? chooseAttack(e, d - e.radius - p.radius, rng) : null;
      if (a) {
        e.attack = a; e.state = 'windup'; e.t = 0; e.hitDone = false;
        e.tx = p.x; e.tz = p.z;
        /* a held wind-up: the blow comes late, to catch an early parry or dodge */
        e.hold = !def.boss && a.kind !== 'slam' && rng.next() < (def.delay ?? 0.22) * p.rules.feints ? 0.22 + rng.next() * 0.3 : 0;
        if (def.boss && e.phase > 1 && rng.next() < 0.25) e.hold = 0.3;
        ev.push({ type: 'telegraph', target: e, attack: a });
        break;
      }
      if (def.static) break;
      if (!e.token) {
        /* wait on a wide ring, working round toward the player's back */
        const ring = (def.keep ?? 2.0) + e.radius + p.radius + 2.6;
        const back = p.yaw + Math.PI + (e.flank % 2 ? 0.9 : -0.9) * Math.ceil(e.flank / 2);
        const cur = Math.atan2(e.x - p.x, e.z - p.z);
        const vr = Math.max(-1, Math.min(1, (ring - d) * 1.2));
        const vt = Math.max(-1, Math.min(1, wrap(back - cur) * 1.5)) * 0.8;
        const vx = Math.sin(cur) * vr + Math.cos(cur) * vt, vz = Math.cos(cur) * vr - Math.sin(cur) * vt;
        const k = speedOf(e) * Math.min(1, Math.hypot(vx, vz)) * dt / (Math.hypot(vx, vz) || 1);
        move(world, e, vx * k, vz * k);
        break;
      }
      const want = (def.keep ?? 2.0) + e.radius + p.radius;
      if (d > want) {
        const a = steer(e, dt, p, world, face, d);
        move(world, e, Math.sin(a) * speedOf(e) * dt, Math.cos(a) * speedOf(e) * dt);
      } else if (def.kite && d < want * 0.6) {
        move(world, e, -Math.sin(face) * speedOf(e) * 0.8 * dt, -Math.cos(face) * speedOf(e) * 0.8 * dt);
      } else {
        /* circle the player while the attack cools down */
        if (rng.next() < dt * 0.4) e.strafe = -e.strafe;
        const s = face + (Math.PI / 2) * e.strafe;
        move(world, e, Math.sin(s) * speedOf(e) * 0.35 * dt, Math.cos(s) * speedOf(e) * 0.35 * dt);
      }
      break;
    }
    case 'windup': {
      const a = e.attack;
      e.yaw = turnToward(e.yaw, face, (a.track ?? 2.5) * dt);
      if (a.kind === 'beam' || a.kind === 'volley' || a.kind === 'sweep') { e.tx = p.x; e.tz = p.z; }
      if (e.t >= windOf(e, a) * p.rules.windup + e.hold) {
        /* a feint: the blow is pulled, a quick step back, and the real one follows at once */
        if (!def.boss && a.kind !== 'slam' && !a.nofeint && rng.next() < (def.feint ?? 0.12) * p.rules.feints) {
          e.state = 'feint'; e.t = 0;
          ev.push({ type: 'feint', target: e });
          break;
        }
        e.state = 'active'; e.t = 0; e.hitDone = false;
        if (a.kind === 'sweep') { e.sweep = Math.atan2(e.tx - e.x, e.tz - e.z) - (a.spanA ?? 1.0) * e.strafe; e.beamT = 0; }
      }
      break;
    }
    case 'feint': {
      move(world, e, -Math.sin(face) * 3 * dt, -Math.cos(face) * 3 * dt);
      e.yaw = turnToward(e.yaw, face, def.turn * dt);
      if (e.t >= 0.32) { e.state = 'chase'; e.t = 0; e.cd = 0.08; }
      break;
    }
    case 'roar': {
      /* the change of phase: a shout that throws the player back, then fury */
      if (!e.hitDone && e.t >= 0.5) {
        e.hitDone = true;
        ev.push({ type: 'enemy-strike', target: e, attack: ROAR });
        if (d <= ROAR.range + e.radius + p.radius) {
          const r = hitPlayer(p, ROAR.dmg, e, ev, null, true);
          if (r === 'hurt' || r === 'block') knock(p, face, 6, world);
        }
      }
      if (e.t >= 1.5) { e.state = 'chase'; e.t = 0; e.cd = 0.2; }
      break;
    }
    case 'active': {
      const a = e.attack;
      if (a.lunge) move(world, e, Math.sin(e.yaw) * a.lunge / a.active * dt, Math.cos(e.yaw) * a.lunge / a.active * dt);
      if (a.kind === 'charge') { charge(e, a, p, world, ev, dt); break; }
      if (a.kind === 'sweep') { sweepBeam(e, a, p, world, ev, dt); if (e.t >= a.active) { e.state = 'recover'; e.t = 0; } break; }
      if (!e.hitDone && e.t >= Math.min(a.active, a.hitAt ?? 0)) {
        e.hitDone = true;
        enemyStrike(e, a, p, world, ev);
      }
      if (e.t >= a.active) { e.state = 'recover'; e.t = 0; }
      break;
    }
    case 'recover':
      if (e.t >= e.attack.recover) {
        e.state = 'chase'; e.t = 0;
        e.cd = def.cooldown * p.rules.cooldown * (0.6 + rng.next() * 0.8) * (e.phase > 1 ? 0.7 : 1);
        e.rest = 1.4;
        if (e.attack.combo && rng.next() < e.attack.combo) e.cd = 0;
      }
      break;
    case 'stagger':
      if (e.t >= e.staggerDur) { e.state = 'chase'; e.t = 0; e.parried = false; e.cd = 0.3; }
      break;
  }
}

/* Walks around walls: straight when it can see you, along a short path when it cannot. */
function steer(e, dt, p, world, face, d) {
  e.pathT -= dt;
  if (!blocked(world, e.x, e.z, p.x, p.z)) { e.path = null; return face; }
  if (e.pathT <= 0 && d < 24) {
    e.pathT = 0.9;
    e.path = findPath(world, e.x, e.z, p.x, p.z, { cell: 1, radius: Math.min(e.radius, 0.7), limit: 700 }).path;
  }
  while (e.path?.length && Math.hypot(e.path[0].x - e.x, e.path[0].z - e.z) < 0.8) e.path.shift();
  return e.path?.length ? angleTo(e, e.path[0]) : face;
}

/* A straight rush: it hurts whoever it runs into, and a wall or a column stops it cold (dazed). */
function charge(e, a, p, world, ev, dt) {
  const x0 = e.x, z0 = e.z, v = a.speed ?? 12;
  move(world, e, Math.sin(e.yaw) * v * dt, Math.cos(e.yaw) * v * dt);
  if (!e.hitDone && dist(e, p) < e.radius + p.radius + 0.5 && Math.abs(e.y - p.y) < 1.5) {
    const r = hitPlayer(p, a.dmg * (e.phase > 1 ? 1.15 : 1), { x: x0, z: z0 }, ev, null, true);
    if (r !== 'dodged') { e.hitDone = true; if (r === 'hurt') knock(p, e.yaw, 9, world); }
  }
  if (Math.hypot(e.x - x0, e.z - z0) < v * dt * 0.35 && e.t > 0.15) {
    e.state = 'stagger'; e.t = 0; e.parried = true; e.staggerDur = def3(e, 'crash', 2.4); e.steady = 5;
    ev.push({ type: 'crash', target: e });
    return;
  }
  if (e.t >= a.active) { e.state = 'recover'; e.t = 0; }
}
const def3 = (e, k, v) => e.def[k] ?? v;

const ROAR = { name: 'roar', kind: 'pulse', range: 4.5, dmg: 10 };

function knock(p, ang, dist, world) {
  move(world, p, Math.sin(ang) * dist * 0.25, Math.cos(ang) * dist * 0.25, p.radius);
}

/* A beam that sweeps sideways across an arc while it is active: the player has to dodge through
   it or get out of its reach; neither parry nor shield stops it. */
function sweepBeam(e, a, p, world, ev, dt) {
  const span = (a.spanA ?? 1.0) * 2;
  const ang = e.sweep + span * Math.min(1, e.t / a.active) * e.strafe;
  e.yaw = ang;
  const L = a.range + e.radius, ux = Math.sin(ang), uz = Math.cos(ang);
  e.beamT -= dt;
  if (e.beamT <= 0) { e.beamT = 0.06; ev.push({ type: 'beam', x0: e.x, z0: e.z, x1: e.x + ux * L, z1: e.z + uz * L, sweep: true, target: e }); }
  if (e.hitDone) return;
  const t = Math.max(0, Math.min(L, (p.x - e.x) * ux + (p.z - e.z) * uz));
  const off = Math.hypot(p.x - (e.x + ux * t), p.z - (e.z + uz * t));
  if (off <= (a.width ?? 0.8) + p.radius && t > e.radius && !blocked(world, e.x, e.z, p.x, p.z)) {
    /* sunlight goes through a shield: only the dodge's i-frames save you */
    if (p.state === 'dead') return;
    if (p.iframes) { ev.push({ type: 'dodged' }); return; }
    hurt(p, a.dmg * (e.phase > 1 ? 1.15 : 1), ev);
    e.hitDone = true;
  }
}

function enemyStrike(e, a, p, world, ev) {
  const dmg = a.dmg * (e.phase > 1 ? 1.15 : 1);
  ev.push({ type: 'enemy-strike', target: e, attack: a });
  if (a.kind === 'slam' || a.kind === 'pulse') {
    const d = dist(e, p);
    if (d <= a.range + e.radius + p.radius && (a.kind !== 'pulse' || d >= (a.inner ?? 0))) hitPlayer(p, dmg, e, ev, a.kind === 'slam' ? e : null, a.kind === 'pulse' || !!a.unparryable);
    return;
  }
  if (a.kind === 'beam') {
    /* a straight line toward where the player stood at the end of the wind-up */
    const ax = e.x, az = e.z;
    const dx = e.tx - ax, dz = e.tz - az, len = Math.hypot(dx, dz) || 1;
    const ux = dx / len, uz = dz / len, L = a.range + e.radius;
    const t = Math.max(0, Math.min(L, (p.x - ax) * ux + (p.z - az) * uz));
    const off = Math.hypot(p.x - (ax + ux * t), p.z - (az + uz * t));
    ev.push({ type: 'beam', x0: ax, z0: az, x1: ax + ux * L, z1: az + uz * L });
    if (off <= (a.width ?? 1) + p.radius && !blocked(world, ax, az, p.x, p.z)) hitPlayer(p, dmg, e, ev, null, false);
    return;
  }
  if (a.kind === 'volley') {
    const n = a.count ?? 3, spread = a.spread ?? 0.35;
    const base = Math.atan2(e.tx - e.x, e.tz - e.z);
    for (let i = 0; i < n; i++) {
      const ang = base + (i - (n - 1) / 2) * spread;
      spawnProjectile(world, e.x + Math.sin(ang) * (e.radius + 0.3), e.y + 1.4, e.z + Math.cos(ang) * (e.radius + 0.3),
        Math.sin(ang) * (a.speed ?? 11), Math.cos(ang) * (a.speed ?? 11), { dmg, owner: 'enemy', kind: a.projectile ?? 'sun', r: 0.45, life: 3, src: e });
    }
    return;
  }
  /* melee arc */
  const d = dist(e, p);
  if (d > a.range + e.radius + p.radius) return;
  const off = Math.abs(wrap(angleTo(e, p) - e.yaw));
  if (off > (a.arc ?? 1.4) / 2 + 0.25) return;
  if (Math.abs(e.y - p.y) > 2.2) return;
  hitPlayer(p, dmg, e, ev, e, !!a.unparryable);
}

/* ------------------------------------------------------------------ New Game+ */

/* The same enemy, harder in each new cycle: more life and poise, heavier and quicker blows, more
   feints and held wind-ups, a bigger escort for bosses that summon. Passive souls stay as they are. */
export function ngDef(def, ng) {
  if (!ng || def.passive) return def;
  const k = Math.min(3, 1 + 0.45 * ng), dk = Math.min(2, 1 + 0.22 * ng);
  return {
    ...def,
    hp: Math.round(def.hp * k), poise: Math.round(def.poise * (1 + 0.2 * Math.min(ng, 3))), ka: Math.round(def.ka * (1 + 0.5 * ng)),
    cooldown: def.cooldown * Math.max(0.7, 1 - 0.1 * ng), speed: def.speed * (1 + 0.06 * Math.min(ng, 3)),
    delay: Math.min(0.55, (def.delay ?? 0.22) + 0.08 * ng), feint: Math.min(0.4, (def.feint ?? 0.12) + 0.05 * ng),
    summon: def.summon ? { ...def.summon, n: def.summon.n + Math.min(ng, 2) } : def.summon,
    attacks: def.attacks.map(a => ({ ...a, dmg: Math.round(a.dmg * dk), windup: a.windup * Math.max(0.8, 1 - 0.06 * ng) })),
  };
}

/* ------------------------------------------------------------------ hazards */

/* Flame geysers: each glows for a second (warning), then erupts for a moment, hurting the player
   (dodge i-frames save you; parry and guard do not) and burning any enemy standing in it. */
export const GEYSER = { warn: 1.0, burst: 0.35, dmg: 26, enemyDmg: 40 };
export function updateHazards(hazards, clock, dt, p, enemies, ev) {
  for (const h of hazards) {
    if (h.off) continue;
    const ph = ((clock + h.offset) % h.period + h.period) % h.period;
    const prev = ph - dt;
    if (ph >= h.period - GEYSER.warn && prev < h.period - GEYSER.warn) ev.push({ type: 'geyser-warn', h });
    if (ph < dt) { h.hit = new Set(); ev.push({ type: 'geyser', h }); }
    if (ph >= GEYSER.burst || !h.hit) continue;
    if (!h.hit.has(p) && p.state !== 'dead' && Math.hypot(p.x - h.x, p.z - h.z) < h.r + p.radius * 0.5) {
      h.hit.add(p);
      if (p.iframes) ev.push({ type: 'dodged' });
      else hurt(p, GEYSER.dmg, ev);
    }
    for (const e of enemies) {
      if (!e.alive || h.hit.has(e) || e.def.boss || Math.hypot(e.x - h.x, e.z - h.z) > h.r + e.radius * 0.5) continue;
      h.hit.add(e);
      damageEnemy(e, GEYSER.enemyDmg, 30, ev, 'fire');
    }
  }
}

/* ------------------------------------------------------------------ projectiles */

export function updateProjectiles(world, dt, p, enemies, ev) {
  for (const q of world.projectiles) {
    if (!q.on) continue;
    q.life -= dt;
    q.x += q.vx * dt; q.z += q.vz * dt;
    if (q.life <= 0 || blockedPoint(world, q.x, q.z)) { q.on = false; ev.push({ type: 'fizzle', x: q.x, y: q.y, z: q.z, kind: q.kind }); continue; }
    if (q.owner === 'enemy') {
      if (Math.hypot(q.x - p.x, q.z - p.z) < q.r + p.radius) {
        const r = hitPlayer(p, q.dmg, { x: q.x - q.vx, z: q.z - q.vz }, ev, null, false);
        if (r === 'parry') {
          /* a Golden Parry sends the light back where it came from */
          q.owner = 'player'; q.vx = -q.vx * 1.5; q.vz = -q.vz * 1.5; q.dmg *= 2.5; q.life = 2; q.poise = 40;
        } else if (r !== 'dodged') q.on = false;
      }
    } else {
      for (const e of enemies) {
        if (!e.alive || e.submerged || Math.hypot(q.x - e.x, q.z - e.z) > q.r + e.radius) continue;
        damageEnemy(e, q.dmg, q.poise ?? 30, ev, q.kind);
        q.on = false;
        ev.push({ type: 'fizzle', x: q.x, y: q.y, z: q.z, kind: q.kind });
        break;
      }
    }
  }
}

function blockedPoint(world, x, z) {
  for (const b of world.boxes) if (!b.off && !b.low && x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ) return true;
  return false;
}

/* ------------------------------------------------------------------ lock-on */

/* The enemy closest to the centre of view (and not too far), skipping `skip`. */
export function pickLockTarget(p, enemies, skip = null, maxDist = 22) {
  let best = null, score = Infinity;
  for (const e of enemies) {
    if (!e.alive || e === skip || e.def.passive || e.submerged || e.dormant || Math.abs(e.y - p.y) > 4) continue;
    const d = dist(p, e);
    if (d > maxDist) continue;
    const off = Math.abs(wrap(angleTo(p, e) - p.yaw));
    if (off > (d < 7 ? 2.4 : 1.1)) continue;
    const s = off * 8 + d;
    if (s < score) { score = s; best = e; }
  }
  return best;
}
