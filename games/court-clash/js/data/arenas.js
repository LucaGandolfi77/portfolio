/* Courts (leagues) and the trophy road. Every reward is visible in advance: no random boxes. */

export const ARENAS = [
  { id: 'cortile', name: { it: 'Cortile', en: 'Courtyard' }, trophies: 0, cap: 3, color: '#f08a24' },
  { id: 'palestra', name: { it: 'Palestra', en: 'Old Gym' }, trophies: 300, cap: 4, color: '#2bb3a3' },
  { id: 'molo', name: { it: 'Molo', en: 'Pier' }, trophies: 700, cap: 5, color: '#3a86d6' },
  { id: 'tetto', name: { it: 'Tetto', en: 'Rooftop' }, trophies: 1200, cap: 6, color: '#d64590' },
  { id: 'hangar', name: { it: 'Hangar', en: 'Hangar' }, trophies: 1800, cap: 7, color: '#7d5bd6' },
  { id: 'aurora', name: { it: 'Arena Aurora', en: 'Aurora Arena' }, trophies: 2600, cap: 9, color: '#ffb703' }
];

export function arenaIndex(trophies) {
  let i = 0; ARENAS.forEach((a, k) => { if (trophies >= a.trophies) i = k; });
  return i;
}

/* type: coins | card | draft. A 'card' reward names the exact card. */
export const ROAD = [
  { at: 50, type: 'coins', amount: 100 },
  { at: 120, type: 'card', card: 'dado' },
  { at: 200, type: 'draft' },
  { at: 300, type: 'card', card: 'blocco' },
  { at: 400, type: 'coins', amount: 200 },
  { at: 500, type: 'card', card: 'pia' },
  { at: 600, type: 'draft' },
  { at: 700, type: 'card', card: 'otto' },
  { at: 850, type: 'coins', amount: 300 },
  { at: 1000, type: 'card', card: 'pressing' },
  { at: 1100, type: 'draft' },
  { at: 1200, type: 'card', card: 'tano' },
  { at: 1400, type: 'coins', amount: 400 },
  { at: 1600, type: 'draft' },
  { at: 1800, type: 'card', card: 'lupo' },
  { at: 2000, type: 'coins', amount: 500 },
  { at: 2200, type: 'draft' },
  { at: 2400, type: 'card', card: 'alzata' },
  { at: 2600, type: 'card', card: 'sole' },
  { at: 2800, type: 'draft' },
  { at: 3000, type: 'coins', amount: 800 }
];

/* Monthly season goals, same every season, shown up front. */
export const SEASON_GOALS = [
  { id: 'play15', stat: 'plays', target: 15, reward: { type: 'coins', amount: 250 } },
  { id: 'win8', stat: 'wins', target: 8, reward: { type: 'draft' } },
  { id: 'fire5', stat: 'fires', target: 5, reward: { type: 'coins', amount: 200 } },
  { id: 'win20', stat: 'wins', target: 20, reward: { type: 'draft' } }
];

export const SEASON_SOFT_RESET = 1200;
