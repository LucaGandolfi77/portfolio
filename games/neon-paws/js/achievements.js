/* Achievements over the save: built on the shared _kit/progression.js (unlock / achievements). Pure. */
import { unlock, achievements as listAchievements } from '../../_kit/progression.js';
import { bestFriends } from './purr.js';
import { seenCount, COLLECTIBLE } from './dreams.js';
import { SPECIES, foundCount } from './naturalist.js';

export const STATS = { meows: 0, naps: 0, knocks: 0, caught: 0, gusts: 0, uvs: 0, finished: 0, purr: 0 };
/** id, goal, value(profile) -> progress number. `profile` = {stats, favoursDone, collars, memories, reachedTower, unlocks}. */
export const DEFS = [
  { id: 'meow', goal: 1, value: (p) => p.stats.meows },
  { id: 'pots', goal: 3, value: (p) => p.stats.knocks },
  { id: 'naps', goal: 3, value: (p) => p.stats.naps },
  { id: 'helper', goal: 3, value: (p) => p.favoursDone },
  { id: 'fashion', goal: 5, value: (p) => p.collars },
  { id: 'collector', goal: 12, value: (p) => p.memories },
  { id: 'uv', goal: 5, value: (p) => p.stats.uvs },
  { id: 'nibbleFree', goal: 1, value: (p) => (p.reachedTower && p.stats.caught === 0 ? 1 : 0) },
  { id: 'gustless', goal: 1, value: (p) => (p.stats.finished && p.stats.gusts === 0 ? 1 : 0) },
  { id: 'finished', goal: 1, value: (p) => p.stats.finished },
  { id: 'cuddler', goal: 30, value: (p) => p.stats.purr },
  { id: 'friend', goal: 3, value: (p) => p.bestFriends },
  { id: 'reader', goal: 3, value: (p) => p.dreams },
  { id: 'library', goal: COLLECTIBLE.length, value: (p) => p.dreams },
  { id: 'confidant', goal: 5, value: (p) => p.confided },
  { id: 'naturalist', goal: SPECIES.length, value: (p) => p.spotted },
];

/** The profile the definitions read, from a story snapshot (+ unlocks). */
export function profileOf(snap, unlocks = []) {
  const fav = snap.favours || {};
  return { unlocks: [...unlocks], stats: { ...STATS, ...(snap.stats || {}) }, favoursDone: Object.values(fav).filter((v) => v === 'done').length,
    collars: (snap.collars || []).length, memories: (snap.memories || []).length, reachedTower: snap.chapter === 'tower', bestFriends: bestFriends(snap.friends), dreams: seenCount(snap.dreams || []), confided: (snap.conf || []).length, spotted: foundCount(snap.nb) };
}
/** Unlocks everything newly earned; returns the new ids (the profile's `unlocks` is updated in place). */
export function evaluate(profile) {
  const fresh = [];
  for (const a of listAchievements(profile, DEFS)) if (!a.done && a.progress >= 1 && unlock(profile, a.id)) fresh.push(a.id);
  return fresh;
}
export const progressOf = (profile) => listAchievements(profile, DEFS).map((a) => ({ id: a.id, done: a.done, progress: a.progress, goal: a.goal }));
