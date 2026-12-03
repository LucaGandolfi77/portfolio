/* Stars, Flight Points, ranks, shards and licences. Pure; the caller stores it. */
export const emptySave = () => ({ stars: {}, best: {}, fp: 0 });

export const rank = fp => Math.min(30, 1 + Math.floor(Math.sqrt(fp / 100)));
export const starCount = (save, id) => (save.stars[id] ?? []).filter(Boolean).length;
export const completed = (save, id) => Boolean(save.stars[id]?.[0]);
export const unlocked = (save, mission, owned = 0) => owned >= (mission.shardsNeeded ?? 0) && mission.requires.every(id => completed(save, id));
export const shards = (save, missions) => missions.reduce((n, m) => n + (completed(save, m.id) ? m.shards ?? 0 : 0), 0);

/* Merges a finished run; returns the FP earned (full the first time, then only for new stars). */
export function record(save, run) {
  if (run.status !== 'done') return 0;
  const { id, fp } = run.mission;
  const old = save.stars[id] ?? [false, false, false];
  const merged = old.map((s, i) => s || run.stars[i]);
  const fresh = merged.filter(Boolean).length - old.filter(Boolean).length;
  const earned = (old[0] ? 0 : fp) + fresh * 25;
  save.stars[id] = merged;
  save.best[id] = Math.min(save.best[id] ?? Infinity, run.time);
  save.fp += earned;
  return earned;
}

export const LICENCES = [
  { id: 'hover', last: 'school-05' },
  { id: 'angle', last: 'school-10' },
  { id: 'acro1', last: 'school-14' },
  { id: 'acro2', last: 'school-17' },
  { id: 'acro3', last: 'school-20' }
];
export const licences = save => LICENCES.filter(l => completed(save, l.last)).map(l => l.id);
