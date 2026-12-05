/* Rechargeable abilities. Effects are few, so they are plain objects in s.effects; the
   renderer draws one model per effect. `api` is the slice of run.js they act through. */
import { ABILITIES, MANA, UNLOCK } from '../data/abilities.js';

const TAU = Math.PI * 2;

export function initAbilities(s) {
  const m = MANA[s.crew.id];
  s.mana = m.max; s.maxMana = m.max; s.manaRegen = m.regen;
  s.abilities = ABILITIES[s.crew.id].map((def, i) => ({ def, cd: 0, unlock: UNLOCK[i] }));
  s.effects = [];
  s.shield = 0;
  s.buffs = [];
  s.dash = null;
}

/* what the buttons show: 'locked' | 'cooldown' | 'mana' | 'ready' */
export function abilityState(s, i) {
  const a = s.abilities[i];
  if (s.player.level < a.unlock) return 'locked';
  if (a.cd > 0) return 'cooldown';
  return s.mana < a.def.mana ? 'mana' : 'ready';
}

export const buffSum = (s, key) => { let v = 0; for (const b of s.buffs) v += b.def[key] || 0; return v; };
export const ghosted = s => s.buffs.some(b => b.def.ghost);

const power = s => 1 + s.player.level * 0.07;

/* a boss in range, otherwise the thickest part of the nearby crowd (or the nearest) */
function aim(s, api, range, crowd) {
  const e = s.enemies, p = s.player;
  let best = -1, score = -Infinity, looked = 0;
  for (let i = 0; i < e.n; i++) {
    if (e.dead[i]) continue;
    const d = Math.hypot(e.x[i] - p.x, e.y[i] - p.y);
    if (d > range) continue;
    if (s.boss && e.uid[i] === s.boss.uid) return i;
    let v = -d;
    if (crowd && looked < 48) { looked++; v = s.grid.query(e.x[i], e.y[i], 2.5, s.buf) * 3 - d; }
    if (v > score) { score = v; best = i; }
  }
  return best;
}

function effect(s, def, x, y, extra) {
  const fx = { id: def.id, def, x, y, dir: 0, r: def.radius || 1.5, t: 0, tick: 0, delay: 0, dur: 0.5, kind: 'show', ...extra };
  s.effects.push(fx);
  return fx;
}

function field(s, def, spec, x, y, extra) {
  return effect(s, def, x, y, { kind: 'field', spec, r: spec.radius * s.stats.area, dur: spec.time * s.stats.duration, ...extra });
}

/* returns false (and spends nothing) when it cannot be cast now */
export function castAbility(s, i, api) {
  if (abilityState(s, i) !== 'ready' || s.dash) return false;
  const a = s.abilities[i], d = a.def, p = s.player, e = s.enemies, area = s.stats.area;
  const t = aim(s, api, d.range || 10, d.type === 'strike' || d.at === 'crowd');
  const dir = t >= 0 ? Math.atan2(e.y[t] - p.y, e.x[t] - p.x) : Math.atan2(p.fy, p.fx);
  if (d.type === 'proj') {
    const n = d.count || 1;
    for (let k = 0; k < n; k++) {
      const a2 = dir + (k - (n - 1) / 2) * (d.fan || 0);
      effect(s, d, p.x, p.y, {
        kind: 'proj', dir: a2, vx: Math.cos(a2) * d.speed, vy: Math.sin(a2) * d.speed,
        r: d.radius * area, dur: d.range / d.speed, hit: new Set(),
      });
    }
  } else if (d.type === 'strike') {
    if (t < 0) return false;
    const cx = e.x[t], cy = e.y[t];
    for (let k = 0; k < d.count; k++) {
      const ox = k && d.spread ? s.rng.range(-d.spread, d.spread) : 0, oy = k && d.spread ? s.rng.range(-d.spread, d.spread) : 0;
      const delay = d.delay + k * (d.every || 0);
      effect(s, d, cx + ox, cy + oy, { kind: 'strike', dir, r: d.radius * area, delay, dur: delay + 0.45 });
    }
  } else if (d.type === 'field') {
    if (d.at === 'crowd' && t < 0) return false;
    const x = d.at === 'crowd' ? e.x[t] : p.x + (d.at === 'ahead' ? Math.cos(dir) * 2.6 : 0);
    const y = d.at === 'crowd' ? e.y[t] : p.y + (d.at === 'ahead' ? Math.sin(dir) * 2.6 : 0);
    field(s, d, d, x, y, { dir, follow: !!d.follow });
  } else if (d.type === 'dash') {
    /* dash where the player is steering; a backwards one leaps away from the target */
    const a2 = d.back ? dir + Math.PI : p.moving ? Math.atan2(p.fy, p.fx) : dir;
    s.dash = { def: d, t: d.time, vx: Math.cos(a2) * d.speed, vy: Math.sin(a2) * d.speed, hit: new Set() };
    effect(s, d, p.x, p.y, { follow: true, dir: a2, dur: d.time + 0.15, r: d.radius * area });
    if (d.leave) field(s, d, d.leave, p.x, p.y, { dir });
  } else if (d.type === 'buff') {
    s.buffs.push({ def: d, t: d.time * s.stats.duration });
    if (d.heal) { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * d.heal); api.emit(s, api.FX.heal, p.x, p.y); }
    if (d.shield) s.shield = Math.max(s.shield, d.shield * power(s));
    if (d.nova) {
      api.areaHit(s, p.x, p.y, d.nova.radius * area, d.nova.damage * power(s), d.nova.knock, d.nova.stun || 0);
      api.emit(s, api.FX.quake, p.x, p.y, d.nova.radius * area);
    }
    effect(s, d, p.x, p.y, { follow: true, dur: d.time * s.stats.duration, r: 1.3, kind: 'buff' });
  }
  s.mana -= d.mana;
  a.cd = d.cd * s.stats.cooldown;
  api.emit(s, api.FX.cast, p.x, p.y, i);
  return true;
}

/* damages everything within r that this effect or dash has not touched yet */
function sweep(s, api, x, y, r, damage, hit, opts) {
  const e = s.enemies, p = s.player, n = s.grid.query(x, y, r + 1.1, s.buf);
  const found = [];
  for (let k = 0; k < n; k++) {
    const i = s.buf[k];
    if (e.dead[i] || hit.has(e.uid[i])) continue;
    if (Math.hypot(e.x[i] - x, e.y[i] - y) > r + api.defOf(e.type[i]).radius) continue;
    found.push(i);
  }
  for (const i of found) {
    hit.add(e.uid[i]);
    const boss = api.defOf(e.type[i]).boss;
    if (opts.stun) e.stun[i] = Math.max(e.stun[i], boss ? opts.stun * 0.15 : opts.stun);
    if (opts.pull && !boss) {
      const dx = e.x[i] - p.x, dy = e.y[i] - p.y, d = Math.hypot(dx, dy) || 1;
      const to = Math.min(d, 1.5);
      e.x[i] = p.x + (dx / d) * to; e.y[i] = p.y + (dy / d) * to;
    }
    const d = Math.hypot(e.x[i] - x, e.y[i] - y) || 1, knock = opts.knock || 0;
    api.hitEnemy(s, i, damage, ((e.x[i] - x) / d) * knock, ((e.y[i] - y) / d) * knock);
    if (opts.drain) p.hp = Math.min(p.maxHp, p.hp + opts.drain);
  }
  return found.length;
}

function land(s, api, fx) {
  const d = fx.def;
  api.areaHit(s, fx.x, fx.y, fx.r, d.damage * power(s), d.knock || 0, d.stun || 0);
  api.emit(s, api.FX.blast, fx.x, fx.y, fx.r);
  if (d.leave) field(s, d, d.leave, fx.x, fx.y, { dir: fx.dir, quiet: true });
}

function tickField(s, api, fx, dt) {
  const spec = fx.spec, p = s.player, e = s.enemies;
  const inside = Math.hypot(p.x - fx.x, p.y - fx.y) < fx.r;
  if (spec.heal && inside) p.hp = Math.min(p.maxHp, p.hp + spec.heal * dt);
  if (spec.pull || spec.wall) {
    const n = s.grid.query(fx.x, fx.y, fx.r + 1, s.buf);
    for (let k = 0; k < n; k++) {
      const i = s.buf[k];
      if (e.dead[i] || api.defOf(e.type[i]).boss) continue;
      const dx = fx.x - e.x[i], dy = fx.y - e.y[i], d = Math.hypot(dx, dy) || 1;
      if (d > fx.r) continue;
      if (spec.wall) { e.x[i] = fx.x - (dx / d) * fx.r; e.y[i] = fx.y - (dy / d) * fx.r; }
      else if (d > 0.5) { e.x[i] += (dx / d) * spec.pull * dt; e.y[i] += (dy / d) * spec.pull * dt; }
    }
  }
  fx.tick -= dt;
  if (fx.tick > 0) return;
  fx.tick = spec.tick;
  if (spec.shoot) {
    const e2 = s.enemies;
    let best = -1, bd = spec.shoot ** 2;
    for (let i = 0; i < e2.n; i++) {
      if (e2.dead[i]) continue;
      const q = (e2.x[i] - fx.x) ** 2 + (e2.y[i] - fx.y) ** 2;
      if (q < bd) { bd = q; best = i; }
    }
    if (best < 0) return;
    fx.dir = Math.atan2(e2.y[best] - fx.y, e2.x[best] - fx.x);
    api.shoot(s, fx.x, fx.y, Math.cos(fx.dir) * 18, Math.sin(fx.dir) * 18, spec.damage * power(s), 2);
    return;
  }
  api.areaHit(s, fx.x, fx.y, fx.r + (spec.wall ? 0.35 : 0), spec.damage * power(s), 0, 0, spec.slow ? spec.tick + 0.15 : 0, spec.slow || 0);
}

export function updateAbilities(s, api, dt) {
  const p = s.player;
  s.mana = Math.min(s.maxMana, s.mana + s.manaRegen * dt);
  for (const a of s.abilities) a.cd = Math.max(0, a.cd - dt);
  for (const b of s.buffs) b.t -= dt;
  if (s.buffs.some(b => b.t <= 0)) {
    s.buffs = s.buffs.filter(b => b.t > 0);
    if (!s.buffs.some(b => b.def.shield)) s.shield = 0;
  }
  if (s.dash) {
    const d = s.dash;
    d.t -= dt;
    p.x += d.vx * dt; p.y += d.vy * dt;
    p.hurt = Math.max(p.hurt, 0.15);
    sweep(s, api, p.x, p.y, d.def.radius * s.stats.area, d.def.damage * power(s), d.hit, { knock: d.def.knock });
    if (d.t <= 0) s.dash = null;
  }
  /* effects may add effects (a flask leaves a cloud): iterate over a fixed length */
  for (let k = 0, n = s.effects.length; k < n; k++) {
    const fx = s.effects[k], d = fx.def;
    const before = fx.t;
    fx.t += dt;
    if (fx.follow) { fx.x = p.x; fx.y = p.y; }
    if (fx.kind === 'proj') {
      fx.x += fx.vx * dt; fx.y += fx.vy * dt;
      const found = sweep(s, api, fx.x, fx.y, fx.r, d.stop ? 0 : d.damage * power(s), fx.hit, d);
      if (d.stop && (found || fx.t >= fx.dur)) {
        fx.t = fx.dur;
        api.areaHit(s, fx.x, fx.y, d.burst * s.stats.area, d.damage * power(s), 2);
        api.emit(s, api.FX.blast, fx.x, fx.y, d.burst * s.stats.area);
        if (d.leave) field(s, d, d.leave, fx.x, fx.y, { quiet: true });
      }
    } else if (fx.kind === 'strike') {
      if (before < fx.delay && fx.t >= fx.delay) land(s, api, fx);
    } else if (fx.kind === 'field') tickField(s, api, fx, dt);
  }
  s.effects = s.effects.filter(fx => fx.t < fx.dur);
}
