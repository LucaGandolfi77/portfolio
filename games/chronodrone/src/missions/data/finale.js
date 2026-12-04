/* P8: three boss flights and The Fracture. A boss flight ends on the third knock. */
const p = (x, y, z) => ({ x, y, z });
const gates = (...list) => ({ type: 'gates', list });
const sparks = (...items) => ({ type: 'collect', items: items.map(i => p(...i)), radius: 1.3 });
const reach = (x, y, z, radius = 2, hold = 0) => ({ type: 'reach', at: p(x, y, z), radius, ...(hold ? { hold } : {}) });
const land = { type: 'land', at: p(0, 0, 30), radius: 1.6 };

const falling = (id, x, z, speed, phase, size = 1.2) => ({ id, x, z, phase, hit: size, drop: { top: 24, speed } });
const arm = (id, x, y, z, rx, rz, period, phase = 0) => ({ id, x, y, z, rx, rz, period, phase, hit: 1.1 });

const METEORS = [falling('m1', -8, 4, 6, 0), falling('m2', 7, -2, 7, 9), falling('m3', -2, -12, 5, 15), falling('m4', 12, -12, 8, 4), falling('m5', 4, 10, 6, 18)];
const RUBBLE = [falling('r1', -4, 2, 4, 2, 1), falling('r2', 6, -6, 5, 11, 1), falling('r3', -10, -10, 4.5, 17, 1), falling('r4', 14, 0, 5.5, 6, 1)];
const TENTACLES = [arm('t1', -6, 4, 0, 4, 2, 9), arm('t2', 8, 5, -8, 2, 5, 11, 2), arm('t3', 0, 6, -14, 6, 2, 13, 4), arm('t4', 12, 4, 6, 3, 3, 8, 1)];

const job = (id, world, shardsNeeded, requires, en, it, briefEn, briefIt, objectives, par, more) => ({
  id, world, title: { en, it }, brief: { en: briefEn, it: briefIt }, mode: 'angle', free: true,
  objectives, par, timeLimit: par * 4, fp: 400, shards: 1, shardsNeeded, requires, ...more
});

export const bosses = [
  job('boss-01', 'jade', 21, ['jade-04'], 'Boss: the falling temple', 'Boss: il tempio che crolla',
    'The pyramid is coming apart. All four gates; the third knock ends it.', 'La piramide si sbriciola. Quattro cancelli; al terzo colpo è finita.',
    [gates(0, 1, 2, 3)], 70, { hits: 3, actors: RUBBLE }),
  job('boss-02', 'fjord', 9, ['fjord-06'], 'Boss: the Kraken', 'Boss: il Kraken',
    'Thread the arms and gather the sparks.', 'Passa tra i tentacoli e raccogli le scintille.',
    [sparks([-8, 4, 10], [0, 7, -2], [10, 6, -6], [6, 3, 12])], 60, { hits: 3, actors: TENTACLES }),
  job('boss-03', 'dino', 39, ['dino-04'], 'Boss: the meteor shower', 'Boss: la pioggia di meteore',
    'Cross the plain under the burning rain, then get home.', 'Attraversa la piana sotto la pioggia di fuoco e torna.',
    [gates(0, 1, 2), land], 80, { hits: 3, actors: METEORS })
];

export const finale = [
  job('fracture-01', 'fracture', 45, [], 'Where all ages meet', 'Dove si incontrano le epoche',
    'Four gates through the broken spiral.', 'Quattro cancelli nella spirale spezzata.', [gates(0, 1, 2, 3)], 75),
  job('fracture-02', 'fracture', 45, ['fracture-01'], 'Loose seconds', 'Secondi sparsi',
    'Gather the five lost seconds.', 'Raccogli i cinque secondi perduti.',
    [sparks([-6, 4, 14], [-9, 7, 0], [0, 9, -6], [9, 6, 0], [6, 4, 14])], 60),
  job('fracture-03', 'fracture', 45, ['fracture-02'], 'Two times at once', 'Due tempi insieme',
    'Each hoop exists in one era only: switch with PHASE.', 'Ogni cerchio esiste in una sola epoca: cambia con FASE.',
    [{ type: 'paradox', hoops: [
      { x: 0, y: 4, z: 8, yaw: 0, era: 'past' }, { x: 0, y: 5, z: -10, yaw: 0, era: 'future' },
      { x: 14, y: 5, z: -16, yaw: 1.2, era: 'past' }, { x: 18, y: 4, z: 8, yaw: -0.5, era: 'future' }
    ] }], 80),
  job('fracture-04', 'fracture', 45, ['fracture-03'], 'Stitch the crack', 'Ricuci la crepa',
    'Final flight: through the storm, hold the heart of the crack, come home.', 'Ultimo volo: attraversa la tempesta, tieni il cuore della crepa, torna a casa.',
    [gates(0, 1), reach(0, 12, -6, 2.5, 4), land], 90, { hits: 3, actors: [falling('f1', -4, 6, 5, 3), falling('f2', 8, -8, 6, 12), ...TENTACLES.slice(0, 2)], fp: 800 })
];

export default [...bosses, ...finale];
