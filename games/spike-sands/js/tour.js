/* The Beach Tour: six stops in a fixed order, each a best of three on one of the three beaches. Winning a stop opens the next one and
   gives a reward: an athlete or a kit colour. Pure: main.js keeps the saved flags and draws the screens. */
export const BASE_ATHLETES = ['kai', 'noa'];
export const KIT_OPTIONS = [
  { id: 'coral', color: '#ff5a3c' }, { id: 'sun', color: '#ffc83d' }, { id: 'mint', color: '#2fbf8f' }, { id: 'violet', color: '#8a5cf0' },
];
export const BASE_KITS = ['coral'];
/** foes: candidate opponents (the game takes the first two that are not on the player's team). reward: what winning opens. */
export const STOPS = [
  { id: 'warmup', beach: 'day', level: 'rookie', foes: ['lulu', 'rina', 'teo', 'marlo'], reward: { athlete: 'rina' } },
  { id: 'amber', beach: 'sunset', level: 'rookie', foes: ['teo', 'marlo', 'lulu', 'rina'], reward: { kit: 'sun' } },
  { id: 'moonlight', beach: 'night', level: 'pro', foes: ['marlo', 'rina', 'noa', 'kai'], reward: { athlete: 'teo' } },
  { id: 'reef', beach: 'day', level: 'pro', foes: ['lulu', 'teo', 'noa', 'kai'], reward: { kit: 'mint' } },
  { id: 'masters', beach: 'sunset', level: 'legend', foes: ['rina', 'marlo', 'kai', 'noa'], reward: { athlete: 'lulu' } },
  { id: 'final', beach: 'night', level: 'legend', foes: ['teo', 'marlo', 'kai', 'noa'], reward: { athlete: 'marlo', kit: 'violet' } },
];
export const STOP_RULES = { sets: 3, to: 7 };
export const emptyTour = () => STOPS.map(() => false);
const norm = (tour) => STOPS.map((_, i) => !!(tour && tour[i]));
/** A stop can be played when it is the first or the one before it is won. */
export const playable = (tour, i) => i === 0 || !!norm(tour)[i - 1];
export const cleared = (tour) => norm(tour).every(Boolean);
export const stopsWon = (tour) => norm(tour).filter(Boolean).length;
export const openAthletes = (tour) => [...BASE_ATHLETES, ...STOPS.filter((s, i) => norm(tour)[i] && s.reward.athlete).map((s) => s.reward.athlete)];
export const openKits = (tour) => [...BASE_KITS, ...STOPS.filter((s, i) => norm(tour)[i] && s.reward.kit).map((s) => s.reward.kit)];
/** Marks stop i won. Returns {first: boolean (it was not won before), rewards: {athlete?, kit?} (only the new ones), cleared}. */
export function win(tour, i) {
  const was = !!tour[i]; tour[i] = true;
  return { first: !was, rewards: was ? {} : { ...STOPS[i].reward }, cleared: cleared(tour) };
}
/** The two opponents for a stop, never the player or the partner. */
export const foesFor = (stop, taken) => stop.foes.filter((f) => !taken.includes(f)).slice(0, 2);
