/* The Remix Booth: combine two Echoes into a new one. Pure logic.
   Result arcana = ARC[(a + b) % 7] (same arcana stays the same); the species is the one nearest the average level. */
import { SPECIES, ARCANA_ORDER } from './data/echoes.js';
import { SKILLS } from './data/skills.js';
import { hasPerk } from './sim.js';
import { learnSet, makeEcho, MAX_ECHOES } from './party.js';

const arcIdx = (sp) => ARCANA_ORDER.indexOf(SPECIES[sp].arc);
export function resultArcana(spA, spB) { const a = arcIdx(spA), b = arcIdx(spB); return a === b ? ARCANA_ORDER[a] : ARCANA_ORDER[(a + b) % ARCANA_ORDER.length]; }
export const inheritLimit = (s) => (hasPerk(s, 'abe', 'mix4') ? 4 : hasPerk(s, 'abe', 'mix3') ? 3 : 2);

/** What would Remix(a, b) make? Returns { sp, lv, skills[], inherited[] } or null. */
export function preview(s, a, b) {
  if (!a || !b || a.uid === b.uid) return null;
  const arc = resultArcana(a.sp, b.sp), avg = (a.lv + b.lv) / 2;
  const pool = Object.values(SPECIES).filter((x) => x.arc === arc && x.tier === 'normal').sort((x, y) => x.lv - y.lv);
  if (!pool.length) return null;
  let best = pool[0]; for (const sp of pool) if (Math.abs(sp.lv - avg) < Math.abs(best.lv - avg)) best = sp;
  const lv = Math.max(1, Math.round(avg) + 1 + (hasPerk(s, 'abe', 'mixxp') ? 2 : 0));
  const base = learnSet(best.id, lv), lim = inheritLimit(s);
  const cand = [...new Set([...a.skills, ...b.skills])].filter((k) => SKILLS[k] && k !== 'strike' && !base.includes(k));
  cand.sort((x, y) => (SKILLS[y].power || 0) - (SKILLS[x].power || 0));
  const inherited = cand.slice(0, lim);
  return { sp: best.id, lv, skills: [...base, ...inherited].slice(-8), inherited };
}
/** Do it: remove both parents from the roster and add the child. Returns the new Echo or null. */
export function remix(s, uidA, uidB) {
  const a = s.roster.find((e) => e.uid === uidA), b = s.roster.find((e) => e.uid === uidB);
  if (!a || !b || s.chars.you.echo === uidA || s.chars.you.echo === uidB) return null;
  const p = preview(s, a, b); if (!p) return null;
  s.roster = s.roster.filter((e) => e !== a && e !== b);
  if (s.roster.length >= MAX_ECHOES) return null;
  const e = makeEcho(s, p.sp, p.lv); e.skills = p.skills; e.inherit = p.inherited; s.roster.push(e); s.stamp.remixes = (s.stamp.remixes || 0) + 1;
  return e;
}
