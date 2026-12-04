/* The Atlas of Times: one page per world, filled from what you have already flown.
 * Cosmetics are earned the same way, by rank. Pure. */
import { completed, rank } from './progress.js';
import { WORLDS } from '../worlds/map.js';

const films = m => m.objectives.some(o => o.type === 'frame' || o.type === 'follow');

/* Stamps: the landmark (any job there), the encounter (a job that films or follows something
 * living or moving) and the boss. `null` means the world has no such stamp. */
export function atlas(save, missions) {
  return WORLDS.map(world => {
    const set = missions.filter(m => m.world === world.id);
    const stamp = list => list.length ? list.some(m => completed(save, m.id)) : null;
    return {
      id: world.id, name: world.name,
      landmark: stamp(set),
      encounter: stamp(set.filter(films)),
      boss: stamp(set.filter(m => m.id.startsWith('boss-') || m.id === 'fracture-04'))
    };
  });
}

/* OSD colours, unlocked by rank */
export const THEMES = [
  { id: 'classic', rank: 1, color: '#eef4ff' },
  { id: 'amber', rank: 3, color: '#ffc857' },
  { id: 'mint', rank: 6, color: '#7dffb2' },
  { id: 'rose', rank: 10, color: '#ff8fc7' }
];
export const themes = save => THEMES.filter(t => rank(save.fp) >= t.rank);
