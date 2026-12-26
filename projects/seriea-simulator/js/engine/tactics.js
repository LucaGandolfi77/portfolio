// Shapes, game plans and how they beat each other.
// Every plan beats two others and loses to two others: there is no best one.
export const SHAPES = {
  '4-3-3': [['GK', 0, 0], ['DL', -0.78, 0.27], ['DC', -0.26, 0.2], ['DC', 0.26, 0.2], ['DR', 0.78, 0.27],
    ['MC', -0.42, 0.5], ['MD', 0, 0.4], ['MC', 0.42, 0.5], ['WL', -0.78, 0.74], ['ST', 0, 0.82], ['WR', 0.78, 0.74]],
  '4-4-2': [['GK', 0, 0], ['DL', -0.78, 0.27], ['DC', -0.26, 0.2], ['DC', 0.26, 0.2], ['DR', 0.78, 0.27],
    ['WL', -0.8, 0.56], ['MD', -0.24, 0.42], ['MC', 0.24, 0.48], ['WR', 0.8, 0.56], ['ST', -0.22, 0.82], ['ST', 0.22, 0.78]],
  '3-5-2': [['GK', 0, 0], ['DC', -0.44, 0.2], ['DC', 0, 0.17], ['DC', 0.44, 0.2], ['WL', -0.88, 0.5],
    ['MC', -0.38, 0.5], ['MD', 0, 0.4], ['MC', 0.38, 0.5], ['WR', 0.88, 0.5], ['ST', -0.2, 0.82], ['ST', 0.22, 0.78]],
};
export const SHAPE_IDS = Object.keys(SHAPES);

export const PLANS = {
  palleggio: { beats: ['ripartenza', 'lanci'], tire: 1.0, line: 0, moments: { manovra: 5, fascia: 1.6, lancio: 0.4, recupero: 0.8, contropiede: 0.5 } },
  pressing: { beats: ['palleggio', 'fasce'], tire: 1.35, line: 5, moments: { recupero: 5, manovra: 1.6, fascia: 0.9, contropiede: 0.8, lancio: 0.4 } },
  ripartenza: { beats: ['pressing', 'fasce'], tire: 0.92, line: -4, moments: { contropiede: 5, lancio: 0.9, manovra: 1.1, fascia: 0.8, recupero: 0.4 } },
  lanci: { beats: ['pressing', 'ripartenza'], tire: 0.98, line: -1, moments: { lancio: 5, contropiede: 1.2, manovra: 0.8, fascia: 0.9, recupero: 0.7 } },
  fasce: { beats: ['palleggio', 'lanci'], tire: 1.08, line: 1, moments: { fascia: 5, manovra: 1.6, contropiede: 0.8, lancio: 0.5, recupero: 0.8 } },
};
export const PLAN_IDS = Object.keys(PLANS);
export const MENTALITY = { prudente: -1, equilibrata: 0, offensiva: 1 };
export const INTENSITY = { bassa: -1, media: 0, alta: 1 };

// +1 when plan a beats plan b, -1 when it loses, 0 otherwise.
export function planEdge(a, b) {
  if (PLANS[a].beats.includes(b)) return 1;
  if (PLANS[b].beats.includes(a)) return -1;
  return 0;
}
// Which role families may cover a slot, with the share of ability kept.
const NEAR = {
  GK: { GK: 1 },
  DC: { DC: 1, DL: 0.9, DR: 0.9, MD: 0.9 },
  DL: { DL: 1, DR: 0.94, DC: 0.88, WL: 0.9, MD: 0.85 },
  DR: { DR: 1, DL: 0.94, DC: 0.88, WR: 0.9, MD: 0.85 },
  MD: { MD: 1, MC: 0.95, DC: 0.88 },
  MC: { MC: 1, MD: 0.95, WL: 0.9, WR: 0.9, ST: 0.84 },
  WL: { WL: 1, WR: 0.95, DL: 0.9, MC: 0.9, ST: 0.9 },
  WR: { WR: 1, WL: 0.95, DR: 0.9, MC: 0.9, ST: 0.9 },
  ST: { ST: 1, WL: 0.92, WR: 0.92, MC: 0.86 },
};
export const roleFit = (slot, role) => NEAR[slot]?.[role] ?? (slot === 'GK' || role === 'GK' ? 0.2 : 0.75);
