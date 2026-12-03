/* Eras I: six jobs in each of Giza, the Colosseum, the fjord and Kyoto. */
const p = (x, y, z) => ({ x, y, z });
const reach = (x, y, z, radius = 1.8, hold = 0) => ({ type: 'reach', at: p(x, y, z), radius, ...(hold ? { hold } : {}) });
const gates = (...list) => ({ type: 'gates', list });
const collect = (...items) => ({ type: 'collect', items: items.map(i => p(...i)), radius: 1.2 });
const follow = (actor, hold, radius = 6) => ({ type: 'follow', actor, radius, hold });
const trick = (kind, count) => ({ type: 'trick', kind, count });
const land = (z = 30) => ({ type: 'land', at: p(0, 0, z), radius: 1.5 });

/* world, Chrono Shards that open it, [title en, it, brief en, it, objectives, par] x 6 */
function chapter(world, shardsNeeded, rows) {
  return rows.map(([en, it, briefEn, briefIt, objectives, par], i) => ({
    id: `${world}-0${i + 1}`, world, title: { en, it }, brief: { en: briefEn, it: briefIt },
    // flips and rolls need a mode that lets the craft go over
    mode: objectives.some(o => o.type === 'trick') ? 'horizon' : 'angle', free: true, objectives, par, timeLimit: par * 4, fp: 180 + i * 20, shards: 1,
    shardsNeeded, requires: i ? [`${world}-0${i}`] : []
  }));
}

export default [
  ...chapter('giza', 3, [
    ['First light', 'Prima luce', 'Fly through the gate and between the obelisks.', 'Passa il cancello e vola tra gli obelischi.', [gates(0, 1)], 40],
    ['Between the stones', 'Tra le pietre', 'Collect the sparks lost around the obelisks.', 'Raccogli le scintille perse tra gli obelischi.', [collect([-4, 3, 6], [-8, 12, -2], [0, 6, -4], [8, 12, -2], [4, 3, 6])], 55],
    ['The builders’ ride', 'Il passaggio dei costruttori', 'Ride the thermal over the dunes, high and still.', 'Sfrutta la termica sulle dune: in alto e fermo.', [reach(0, 14, -24, 2.5, 3)], 40],
    ['Nile escort', 'Scorta sul Nilo', 'Stay close to the felucca.', 'Resta vicino alla feluca.', [follow('felucca', 10)], 55],
    ['Capstone', 'La cuspide', 'Look at the great pyramid from its summit, then go home.', 'Guarda la grande piramide dalla cima, poi torna.', [reach(-30, 22, -28, 2.5, 2), land()], 70],
    ['Dawn survey', 'Rilievo all’alba', 'All the gates, then the pad.', 'Tutti i cancelli, poi la piazzola.', [gates(0, 1, 2, 3), land()], 75]
  ]),
  ...chapter('colosseum', 6, [
    ['Into the arena', 'Nell’arena', 'Two gates over the sand.', 'Due cancelli sopra la sabbia.', [gates(0, 1)], 35],
    ['Film the race', 'Riprendi la corsa', 'Stay with the chariot.', 'Resta col carro.', [follow('chariot', 12)], 45],
    ['Thread the velarium', 'Infila il velario', 'Slip between the ropes, above and below.', 'Infilati tra le funi, sopra e sotto.', [reach(0, 10, 7), reach(0, 17, 7), reach(0, 17, -9), reach(0, 10, -9)], 50],
    ['Laurel hunt', 'Caccia all’alloro', 'Gather the golden sparks along the walls.', 'Raccogli le scintille lungo le mura.', [collect([-18, 6, -4], [-8, 8, -22], [8, 8, -22], [18, 6, -4], [0, 5, 12])], 65],
    ['Salute the crowd', 'Saluta la folla', 'One roll above the centre, then land.', 'Un rollio sopra il centro, poi atterra.', [reach(0, 8, 6, 2.5), trick('roll', 1), land(24)], 55],
    ['Champion lap', 'Giro del campione', 'Every gate and the chariot to finish.', 'Tutti i cancelli e infine il carro.', [gates(0, 1, 2, 3), follow('chariot', 6)], 80]
  ]),
  ...chapter('fjord', 9, [
    ['Raven water', 'Acque dei corvi', 'Mind the gusts: two gates.', 'Occhio alle raffiche: due cancelli.', [gates(0, 1)], 45],
    ['Ship to ship', 'Di nave in nave', 'Hold over one longship, then the other.', 'Fermati sopra una nave lunga, poi sull’altra.', [reach(-12, 4, 4, 2.2, 2), reach(16, 8, 14, 2.2, 2)], 45],
    ['Black wings', 'Ali nere', 'Fly with the ravens without hitting them.', 'Vola coi corvi senza urtarli.', [follow('raven-1', 8, 7)], 45],
    ['Sea stacks', 'I faraglioni', 'Collect the sparks around the rocks.', 'Raccogli le scintille tra gli scogli.', [collect([-7, 19, -32], [4, 6, -34], [22, 14, -16], [10, 5, -6])], 60],
    ['The falls', 'La cascata', 'Hover before the waterfall.', 'Resta davanti alla cascata.', [reach(-32, 8, -24, 2.5, 4), land()], 70],
    ['Storm run', 'Corsa nella tempesta', 'All gates in the wind, then the pad.', 'Tutti i cancelli nel vento, poi la piazzola.', [gates(0, 1, 2, 3), land()], 90]
  ]),
  ...chapter('kyoto', 12, [
    ['Torii alley', 'Il viale dei torii', 'Fly down the alley to the gate.', 'Percorri il viale fino al cancello.', [reach(0, 2.4, 12), reach(0, 2.4, -8), gates(0)], 40],
    ['Lantern walk', 'Tra le lanterne', 'Follow the great lantern.', 'Segui la grande lanterna.', [follow('lantern', 10)], 45],
    ['Petal wind', 'Vento di petali', 'Hold your place inside the petal wind.', 'Resta fermo nel vento di petali.', [reach(12, 5, -2, 2.2, 4)], 40],
    ['Pagoda climb', 'Scalata della pagoda', 'Reach the roof of the tall pagoda.', 'Raggiungi il tetto della pagoda alta.', [reach(-22, 23, -26, 2.5, 2), land()], 70],
    ['Festival sparks', 'Scintille di festa', 'Five sparks for the festival.', 'Cinque scintille per la festa.', [collect([-6, 3, 20], [-9, 6, -2], [0, 7, -20], [10, 6, -4], [6, 3, 20])], 60],
    ['Night of flight', 'Notte di volo', 'All the gates, a flip, and home.', 'Tutti i cancelli, un flip e a casa.', [gates(0, 1, 2, 3), reach(0, 9, 24, 3), trick('flip', 1), land()], 100]
  ])
];
