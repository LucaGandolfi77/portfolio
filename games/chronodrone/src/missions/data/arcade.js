/* P5: two missions for each of the eight modes. */
const p = (x, y, z) => ({ x, y, z });
const hoop = (x, y, z, era, yaw = 0) => ({ x, y, z, yaw, era });
const diver = (id, x, z) => ({ id, kind: 'diver', x, z, y: 0, rx: 0, rz: 0, period: 60, phase: 0, hit: 0, fall: { top: 36, open: 14, low: 4, speed: 4, slow: 1.2 } });

export const KINDS = ['race', 'freestyle', 'cinema', 'courier', 'skydive', 'ball', 'echo', 'paradox'];

function pair(arcade, rows) {
  return rows.map(([world, mode, en, it, briefEn, briefIt, objectives, par, actors], i) => ({
    id: `${arcade}-0${i + 1}`, arcade, world, title: { en, it }, brief: { en: briefEn, it: briefIt },
    mode, free: true, objectives, par, timeLimit: par * 4, fp: 200, requires: ['school-05'],
    ...(actors ? { actors } : {})
  }));
}

export default [
  ...pair('race', [
    ['colosseum', 'angle', 'Arena circuit', 'Circuito dell’arena', 'Two laps. Your best line flies beside you as a ghost.', 'Due giri. La tua linea migliore vola accanto a te come fantasma.', [{ type: 'race', course: [0, 3, 1, 2], laps: 2 }], 70],
    ['giza', 'angle', 'Dune circuit', 'Circuito delle dune', 'Two laps among the stones.', 'Due giri tra le pietre.', [{ type: 'race', course: [0, 1, 2, 3], laps: 2 }], 75]
  ]),
  ...pair('freestyle', [
    ['hangar', 'horizon', 'Warm-up show', 'Riscaldamento', 'Score 600: rolls, flips, gaps. Chain them within four seconds.', 'Fai 600 punti: rollii, flip, passaggi. Concatenali entro quattro secondi.', [{ type: 'score', target: 600 }], 45],
    ['giza', 'acro', 'Pyramid session', 'Sessione piramidi', 'Score 2000 in acro: loops, dives and close passes pay more.', 'Fai 2000 punti in acro: loop, picchiate e passaggi stretti valgono di più.', [{ type: 'score', target: 2000 }], 90]
  ]),
  ...pair('cinema', [
    ['colosseum', 'angle', 'The chariot take', 'La ripresa del carro', 'Keep the chariot centred, not too near, for 12 seconds.', 'Tieni il carro al centro, non troppo vicino, per 12 secondi.', [{ type: 'frame', actor: 'chariot', seconds: 12 }], 45],
    ['giza', 'angle', 'Sail on the Nile', 'Vela sul Nilo', 'Twelve good seconds of the felucca.', 'Dodici secondi buoni della feluca.', [{ type: 'frame', actor: 'felucca', seconds: 12 }], 55]
  ]),
  ...pair('courier', [
    ['hangar', 'angle', 'Spare part', 'Pezzo di ricambio', 'Pick up the parcel and set it down on the far pad. It weighs you down.', 'Prendi il pacco e posalo sulla piazzola lontana. Ti appesantisce.', [{ type: 'deliver', from: p(-8, 1.5, 6), to: p(8, 0, -8), mass: 0.35 }], 45],
    ['kyoto', 'angle', 'Porcelain', 'Porcellana', 'Fragile: any knock breaks it.', 'Fragile: un urto lo rompe.', [{ type: 'deliver', from: p(6, 1.5, 20), to: p(-8, 0, -14), mass: 0.5, fragile: true }], 55]
  ]),
  ...pair('skydive', [
    ['giza', 'angle', 'Falling star', 'Stella cadente', 'Dive with the jumper, then be there when the canopy opens.', 'Scendi col paracadutista, poi fatti trovare all’apertura.', [{ type: 'follow', actor: 'jumper', radius: 8, hold: 5 }, { type: 'canopy', actor: 'jumper', radius: 9 }], 60, [diver('jumper', 0, -14)]],
    ['fjord', 'angle', 'Cliff jump', 'Salto dalla scogliera', 'Longer together, closer at the opening.', 'Più a lungo insieme, più vicino all’apertura.', [{ type: 'follow', actor: 'jumper', radius: 7, hold: 8 }, { type: 'canopy', actor: 'jumper', radius: 7 }], 75, [diver('jumper', -4, 2)]]
  ]),
  ...pair('ball', [
    ['colosseum', 'angle', 'First goal', 'Primo gol', 'Push the ball through the hoop.', 'Spingi la palla dentro il cerchio.', [{ type: 'ball', ball: p(0, 3, 8), hoop: { x: 0, y: 3, z: -6, yaw: 0 }, goals: 1 }], 45],
    ['hangar', 'angle', 'Best of two', 'Due su due', 'Two goals in the hangar.', 'Due gol nell’hangar.', [{ type: 'ball', ball: p(0, 3, 4), hoop: { x: 0, y: 3, z: -8, yaw: 0 }, goals: 2 }], 60]
  ]),
  ...pair('echo', [
    ['hangar', 'angle', 'Your own shadow', 'La tua ombra', 'Three laps. Each one comes back: never touch your past selves.', 'Tre giri. Ognuno ritorna: non toccare i te stesso del passato.', [{ type: 'echo', course: [0, 1, 2, 3], laps: 3 }], 90],
    ['colosseum', 'angle', 'Arena loop', 'Anello nell’arena', 'Three laps of the arena with company.', 'Tre giri dell’arena in compagnia.', [{ type: 'echo', course: [0, 3, 1, 2], laps: 3 }], 100]
  ]),
  ...pair('paradox', [
    ['hangar', 'angle', 'Two times', 'Due tempi', 'Blue hoops exist in the past, pink in the future. Press PHASE to switch.', 'I cerchi blu sono nel passato, i rosa nel futuro. Premi FASE per cambiare.', [{ type: 'paradox', hoops: [hoop(0, 3, 4, 'past'), hoop(0, 4, -4, 'future'), hoop(-7, 4, -10, 'past', 1.2), hoop(-9, 3, 2, 'future', 0.2)] }], 55],
    ['kyoto', 'angle', 'Lantern paradox', 'Paradosso delle lanterne', 'Six hoops between two nights.', 'Sei cerchi tra due notti.', [{ type: 'paradox', hoops: [hoop(0, 2.6, 12, 'past'), hoop(0, 2.6, -1, 'future'), hoop(0, 3, -12, 'past'), hoop(9, 7, -18, 'future', 1.2), hoop(14, 5, 0, 'past', 0.1), hoop(7, 4, 18, 'future', -0.8)] }], 80]
  ])
];
