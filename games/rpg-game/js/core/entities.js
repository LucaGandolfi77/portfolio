/* Pure entity helpers — no DOM, deterministic given a seed */
import { WORLD } from '../config.js';

export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function clamp(pos, pad = 18) {
  return {
    x: Math.max(pad, Math.min(WORLD.width - pad, pos.x)),
    y: Math.max(pad + 12, Math.min(WORLD.height - pad, pos.y))
  };
}

export function spawnEnemies(zone, count, seed = 7, opts = {}) {
  const r = rng(seed);
  const avoid = opts.avoid || { x: 410, y: 300 };
  const eliteChance = opts.eliteChance || 0;
  const list = [];
  for (let i = 0; i < count; i++) {
    const def = zone.enemies[Math.floor(r() * zone.enemies.length)];
    let x = 60, y = 80;
    /* keep the player's position clear: try a few deterministic spots */
    for (let tries = 0; tries < 10; tries++) {
      x = 60 + r() * (WORLD.width - 120);
      y = 80 + r() * (WORLD.height - 160);
      if (distance({ x, y }, avoid) > 240) break;
    }
    const pos = clamp({ x, y });
    const elite = (i === 0 && opts.eliteMin) || r() < eliteChance;
    const hp = Math.round(def.hp * (elite ? 2.4 : 1));
    list.push({
      id: def.id + '-' + i + '-' + seed, defId: def.id, def, x: pos.x, y: pos.y,
      home: { x: pos.x, y: pos.y },
      hp, maxHp: hp, alive: true, elite,
      hitFlash: 0, attackCd: 0, stun: 0, windup: 0, alert: false,
      wander: r() * Math.PI * 2
    });
  }
  return list;
}

/* Soft collision so a pack does not collapse into one point. */
export function separate(list, push = 0.55) {
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.001;
      const min = (a.def?.size || 14) + (b.def?.size || 14) + (a.elite ? 6 : 0) + (b.elite ? 6 : 0);
      if (d >= min) continue;
      const k = (min - d) / d * push;
      a.x -= dx * k; a.y -= dy * k;
      b.x += dx * k; b.y += dy * k;
    }
  }
  list.forEach(e => { const p = clamp(e); e.x = p.x; e.y = p.y; });
  return list;
}

export function moveTowards(entity, target, dt, speed, stopAt = 0) {
  const d = distance(entity, target);
  if (d <= stopAt || d < 0.001) return entity;
  const step = Math.min(d - stopAt, speed * dt);
  entity.x += (target.x - entity.x) / d * step;
  entity.y += (target.y - entity.y) / d * step;
  const p = clamp(entity);
  entity.x = p.x; entity.y = p.y;
  return entity;
}
