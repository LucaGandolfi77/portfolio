/* P6: four jobs in each of the nine later worlds. */
const p = (x, y, z) => ({ x, y, z });
const reach = (x, y, z, radius = 2, hold = 0) => ({ type: 'reach', at: p(x, y, z), radius, ...(hold ? { hold } : {}) });
const gates = (...list) => ({ type: 'gates', list });
const sparks = (...items) => ({ type: 'collect', items: items.map(i => p(...i)), radius: 1.3 });
const follow = (actor, hold, radius = 7) => ({ type: 'follow', actor, radius, hold });
const film = (actor, seconds) => ({ type: 'frame', actor, seconds });
const carry = (from, to, mass, fragile) => ({ type: 'deliver', from: p(...from), to: p(to[0], 0, to[1]), mass, fragile });
const trick = (kind, count) => ({ type: 'trick', kind, count });
const land = { type: 'land', at: p(0, 0, 30), radius: 1.6 };
const RING = [[-6, 4, 14], [-9, 7, 0], [0, 9, -6], [9, 6, 0], [6, 4, 14]];

function chapter(world, shardsNeeded, rows) {
  return rows.map(([en, it, briefEn, briefIt, objectives, par], i) => ({
    id: `${world}-0${i + 1}`, world, title: { en, it }, brief: { en: briefEn, it: briefIt },
    mode: objectives.some(o => o.type === 'trick') ? 'horizon' : 'angle', free: true,
    objectives, par, timeLimit: par * 4, fp: 220 + i * 20, shards: 1, shardsNeeded,
    requires: i ? [`${world}-0${i}`] : []
  }));
}

export default [
  ...chapter('workshop', 15, [
    ['The open window', 'La finestra aperta', 'Two gates through the great hall.', 'Due cancelli nel salone.', [gates(0, 1)], 40],
    ['Loose pigments', 'Pigmenti sparsi', 'Gather the five sparks.', 'Raccogli le cinque scintille.', [sparks(...RING)], 60],
    ['Chase the prototype', 'Insegui il prototipo', 'Stay with the flying machine.', 'Resta con la macchina volante.', [follow('glider', 10)], 55],
    ['A gear for the master', 'Un ingranaggio per il maestro', 'Carry the part to the far bench.', 'Porta il pezzo al banco in fondo.', [carry([8, 1.5, 10], [-8, -14], 0.3)], 55]
  ]),
  ...chapter('steam', 18, [
    ['Smokestack run', 'Tra le ciminiere', 'Three gates through the works.', 'Tre cancelli tra le officine.', [gates(0, 1, 2)], 50],
    ['Ride the vent', 'Sul getto di vapore', 'Hold high above the steam vent.', 'Resta in alto sopra lo sfiato.', [reach(0, 15, -22, 2.5, 3)], 40],
    ['Catch the train', 'Prendi il treno', 'Stay close to the train.', 'Resta vicino al treno.', [follow('train', 10)], 60],
    ['Mail by air', 'Posta aerea', 'Deliver the mailbag, then go home.', 'Consegna il sacco e torna.', [carry([-6, 1.5, 12], [10, -8], 0.4), land], 80]
  ]),
  ...chapter('jade', 21, [
    ['Canopy path', 'Sentiero tra le chiome', 'All four gates.', 'Tutti e quattro i cancelli.', [gates(0, 1, 2, 3)], 70],
    ['Jade sparks', 'Scintille di giada', 'Five sparks for the temple.', 'Cinque scintille per il tempio.', [sparks(...RING)], 60],
    ['Feathered guide', 'La guida piumata', 'Film the great flyer.', 'Riprendi il grande volatore.', [film('quetzal', 12)], 60],
    ['Temple summit', 'In cima al tempio', 'Reach the summit of the great pyramid.', 'Raggiungi la cima della grande piramide.', [reach(-30, 22, -28, 2.5, 2), land], 80]
  ]),
  ...chapter('neon', 24, [
    ['Below the maglev', 'Sotto il maglev', 'Two gates between the police drones.', 'Due cancelli tra i droni della polizia.', [gates(0, 1)], 45],
    ['Dead zone', 'Zona d’ombra', 'Hold steady inside the interference.', 'Resta fermo nelle interferenze.', [reach(12, 5, -6, 2.5, 4)], 45],
    ['Data drop', 'Consegna dati', 'Take the chip across the district.', 'Porta il chip dall’altra parte.', [carry([-8, 1.5, 12], [8, -14], 0.2)], 55],
    ['Rooftop signal', 'Segnale sul tetto', 'Climb over the holo-bridge and back.', 'Sali sopra il ponte olografico e torna.', [reach(0, 18, -20, 2.5), land], 70]
  ]),
  ...chapter('shard', 27, [
    ['Do not look down', 'Non guardare giù', 'Two gates over the void.', 'Due cancelli sopra il vuoto.', [gates(0, 1)], 40],
    ['Low-gravity pocket', 'Sacca di bassa gravità', 'Let the pocket lift you and hold.', 'Fatti sollevare dalla sacca e resta.', [reach(0, 16, -22, 3, 3)], 45],
    ['Sky ray', 'La manta del cielo', 'Fly with the sky ray.', 'Vola con la manta.', [follow('manta', 10)], 55],
    ['Island hopping', 'Di isola in isola', 'Visit two islands from above, then the pad.', 'Visita due isole dall’alto, poi la piazzola.', [reach(-24, 11, -22, 2.5), reach(-28, 19, 10, 2.5), land], 90]
  ]),
  ...chapter('abyss', 30, [
    ['Thick air', 'Aria densa', 'Everything is slower here: two gates.', 'Qui tutto è più lento: due cancelli.', [gates(0, 1)], 60],
    ['In the current', 'Nella corrente', 'Hold your place in the current.', 'Mantieni la posizione nella corrente.', [reach(8, 5, -8, 2.5, 4)], 55],
    ['Song of the whale', 'Il canto della balena', 'Film the whale without touching it.', 'Riprendi la balena senza toccarla.', [film('whale', 12)], 80],
    ['Pearls', 'Perle', 'Gather the five pearls.', 'Raccogli le cinque perle.', [sparks(...RING)], 90]
  ]),
  ...chapter('selene', 33, [
    ['One sixth', 'Un sesto', 'Moon gravity, no air: reach and hold.', 'Gravità lunare, niente aria: arriva e resta.', [reach(0, 6, 8, 2.5, 3)], 50],
    ['Slow gates', 'Cancelli lenti', 'Two gates. Brake early.', 'Due cancelli. Frena per tempo.', [gates(0, 1)], 70],
    ['Rover escort', 'Scorta al rover', 'Stay near the rover.', 'Resta vicino al rover.', [follow('rover', 10)], 70],
    ['Earthrise', 'Alba della Terra', 'Climb high, then land softly.', 'Sali in alto, poi atterra piano.', [reach(0, 22, 0, 3), land], 90]
  ]),
  ...chapter('paper', 36, [
    ['First fold', 'La prima piega', 'Fragile: every knock tears you. Two gates.', 'Fragile: ogni urto ti strappa. Due cancelli.', [gates(0, 1)], 45],
    ['Turning page', 'La pagina che gira', 'Hold still while the page turns.', 'Resta fermo mentre la pagina gira.', [reach(0, 6, 0, 2, 6)], 45],
    ['Paper crane', 'La gru di carta', 'Fly beside the crane.', 'Vola accanto alla gru.', [follow('crane', 10)], 55],
    ['Folded loop', 'Giro piegato', 'One flip above the page, then land.', 'Un flip sopra la pagina, poi atterra.', [reach(0, 9, 20, 3), trick('flip', 1), land], 60]
  ]),
  ...chapter('dino', 39, [
    ['Fern flats', 'La piana delle felci', 'All four gates.', 'Tutti e quattro i cancelli.', [gates(0, 1, 2, 3)], 70],
    ['Photo: pterosaur', 'Foto: pterosauro', 'Keep the pterosaur framed.', 'Tieni lo pterosauro nell’inquadratura.', [film('ptera', 10)], 55],
    ['Photo: the herd', 'Foto: il branco', 'Now the herd on the plain.', 'Ora il branco nella piana.', [film('herd', 10)], 55],
    ['Ash and heat', 'Cenere e calore', 'Rise on the thermal, then come home.', 'Sali sulla termica, poi torna.', [reach(-10, 15, -20, 3, 2), land], 70]
  ])
];
