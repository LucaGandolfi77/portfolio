/* Chrono Map, world 1: the first jobs for Ada, the hologram mentor. Each gives a Chrono Shard. */
const p = (x, y, z) => ({ x, y, z });
const job = (n, title, brief, objectives, par, requires) => ({
  id: `hangar-0${n}`, world: 'hangar', title, brief, mode: 'angle', free: true,
  objectives, par, timeLimit: par * 4, fp: 150, shards: 1, requires
});

export default [
  job(1, { en: 'Wake-up round', it: 'Giro di risveglio' },
    { en: 'Ada: “The sensors are asleep. Visit all four gates.”', it: 'Ada: «I sensori dormono. Passa i quattro cancelli.»' },
    [{ type: 'gates', list: [0, 1, 2, 3] }], 40, ['school-05']),
  job(2, { en: 'Loose sparks', it: 'Scintille vaganti' },
    { en: 'Ada: “The crack is leaking sparks. Collect them.”', it: 'Ada: «La crepa perde scintille. Raccoglile.»' },
    [{ type: 'collect', items: [p(-4, 2, 6), p(-9, 5, -2), p(0, 6, -9), p(9, 4, -2), p(4, 2, 6), p(0, 3, 0)] }], 45, ['hangar-01']),
  job(3, { en: 'Knock on time', it: 'Bussa al tempo' },
    { en: 'Ada: “Hold position in front of the crack so I can read it.”', it: 'Ada: «Resta davanti alla crepa, così la analizzo.»' },
    [{ type: 'reach', at: p(0, 5, -14), radius: 1.6, hold: 5 }, { type: 'land', at: p(0, 0, 12), radius: 1.2 }], 40, ['hangar-02']),
  job(4, { en: 'The first jump', it: 'Il primo salto' },
    { en: 'Ada: “It is stable. A lap the other way round opens it.”', it: 'Ada: «È stabile. Un giro al contrario la apre.»' },
    [{ type: 'gates', list: [3, 2, 1, 0] }, { type: 'reach', at: p(0, 5, -15), radius: 1.8 }], 50, ['hangar-03'])
];
