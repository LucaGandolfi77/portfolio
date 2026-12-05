/* Drives every captain the player does not: lane, fight, retreat, shop. */
import { BASES, ITEMS, UNITS } from './data.js';
import { lanePoint, laneProject, laneLength, nearestFoe, buyItem, vulnerable } from './sim.js';
import { abilityState } from '../sim/abilities.js';

const BUILD = ['boots', 'cutlass', 'figurehead', 'cutlass', 'cuirass', 'astrolabe'];

export function heroAI(m, h, dt) {
  const brain = h.brain || (h.brain = { wait: 0, out: { x: 0, y: 0, cast: 0 }, retreat: false });
  brain.out.cast = 0;
  brain.wait -= dt;
  if (brain.wait > 0) return brain.out;
  brain.wait = h.team === 1 ? m.difficulty.think : 0.25;

  const next = ITEMS.find(i => i.id === BUILD[h.items.length]);
  if (next) buyItem(m, h, next.id);

  const hpK = h.hp / h.maxHp;
  if (hpK < 0.32) brain.retreat = true;
  if (hpK > 0.85) brain.retreat = false;

  const foe = nearestFoe(m, h, 11, o => o.kind === 'hero');
  const friends = m.units.filter(o => !o.dead && o.team === h.team && (o.kind === 'melee' || o.kind === 'ranged'));
  const dir = h.team ? -1 : 1;
  const here = laneProject(h.lane, h.x, h.y);
  /* the leading friendly soldier on this lane */
  let front = h.team ? laneLength(h.lane) * 0.72 : laneLength(h.lane) * 0.28;
  let lead = null;
  for (const u of friends) {
    if (u.lane !== h.lane) continue;
    const d = laneProject(u.lane, u.x, u.y);
    if (!lead || (d - lead.d) * dir > 0) lead = { d, u };
  }
  if (lead && (lead.d - front) * dir > 0) front = lead.d;

  /* an enemy tower is only safe to approach when soldiers are soaking its shots */
  const tower = m.units.find(o => !o.dead && o.team !== h.team && (o.kind === 'tower' || o.kind === 'keep') && Math.hypot(o.x - h.x, o.y - h.y) < o.range + 3);
  const covered = tower && friends.filter(u => Math.hypot(u.x - tower.x, u.y - tower.y) < tower.range).length >= 2;
  const danger = tower && !covered && vulnerable(m, tower);

  let goal;
  if (brain.retreat) goal = BASES[h.team];
  else if (danger) goal = lanePoint(h.lane, here - dir * 5);
  else if (foe && (foe.hp / foe.maxHp < hpK + 0.15) && Math.hypot(foe.x - h.x, foe.y - h.y) < 9) {
    const d = Math.hypot(foe.x - h.x, foe.y - h.y) || 1, keep = h.range * 0.85;
    goal = [foe.x - ((foe.x - h.x) / d) * keep, foe.y - ((foe.y - h.y) / d) * keep];
  } else {
    const foeBase = nearestFoe(m, h, h.range + 3, o => !!UNITS[o.kind]?.structure);
    const creep = nearestFoe(m, h, h.range + 2.5, o => o.kind === 'melee' || o.kind === 'ranged');
    const target = creep || (covered ? foeBase : null);
    if (target) {
      const d = Math.hypot(target.x - h.x, target.y - h.y) || 1, keep = h.range * 0.85 + target.radius;
      goal = [target.x - ((target.x - h.x) / d) * keep, target.y - ((target.y - h.y) / d) * keep];
    } else if (Math.abs(front - here) > 9) goal = lanePoint(h.lane, here + Math.sign(front - here) * 6);
    else goal = lanePoint(h.lane, front - dir * (h.range > 3 ? 3 : 0.5));
  }
  const dx = goal[0] - h.x, dy = goal[1] - h.y, d = Math.hypot(dx, dy);
  brain.out.x = d > 0.6 ? dx / d : 0;
  brain.out.y = d > 0.6 ? dy / d : 0;

  /* abilities: on captains, or on a good bunch of soldiers */
  const near = m.units.filter(o => !o.dead && o.team !== h.team && !UNITS[o.kind]?.structure && Math.hypot(o.x - h.x, o.y - h.y) < 7).length;
  const heroNear = foe && Math.hypot(foe.x - h.x, foe.y - h.y) < 8;
  h.ctx.abilities.forEach((a, i) => {
    if (abilityState(h.ctx, i) !== 'ready') return;
    const def = a.def;
    let want;
    if (def.heal || def.shield || def.ghost) want = hpK < 0.6 && (heroNear || near > 0);
    else if (def.type === 'dash') want = brain.retreat ? !def.back && heroNear : heroNear && !danger;
    else want = i === 3 ? heroNear : heroNear || near >= 3;
    if (want && !(brain.out.cast)) brain.out.cast = 1 << i;
  });
  return brain.out;
}
