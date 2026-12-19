import { errands } from '../data/quests';
import { BELL_SPOT, DISCOVERIES, OBELISK, SPAWN, TRAIN_PLATFORM } from '../data/town';
import { PHOTO_SPOTS, type PhotoSpot } from '../data/photo';
import { calendar, memories, type Life } from './life';
import type { GameState } from '../core/GameState';
import type { NpcId } from '../data/types';

export const postcards = [
  [
    'Ada · Il mio primo forno era un carretto. Lo lasciavo qui perché le campane coprivano il cigolio.',
    'Ada · My first bakery was a cart. I parked here so the bells would drown out the squeaking.'
  ],
  [
    'Lidia · Da bambina ascoltavo le prove dalla strada. A casa facevo tutte le parti.',
    'Lidia · As a child I listened to rehearsals from the street. At home I played every part.'
  ],
  [
    'Elio · Il giorno che smisi di consegnare lettere, ne trovai una nella mia borsa. Era per me.',
    'Elio · The day I retired, I found a letter in my satchel. It was for me.'
  ]
];
export function alignment(spot: PhotoSpot, heading: number) {
  const key = memories.find(k => 'photo-' + k === spot.id);
  if (!key) return null;
  const target = key === 'garibaldi' ? OBELISK : DISCOVERIES.find(d => d.id === key)!;
  const angle = Math.atan2(target.x - spot.x, spot.z - target.z) - heading;
  const delta = Math.atan2(Math.sin(angle), Math.cos(angle));
  return { key, delta, aligned: Math.abs(delta) < 0.26 };
}

export const clues = [
  [
    'Dodici tessere. Cerca la tredicesima dove Ada guarda il Duomo, vicino al treppiede.',
    'Twelve tiles. Look near the tripod where Ada sees the cathedral.'
  ],
  ['«Dove finiva il borgo» · passa sotto la Porta.', '“Where town once ended.” Walk through the gate.'],
  [
    'Sul tabellone della stazione, un orario è cerchiato: 18:42. Torna al binario quando arriva il treno.',
    'One time is circled on the station board: 18:42. Return to the platform when the train arrives.'
  ],
  [
    'Il capostazione ti porge un biglietto senza data. Sul retro, una nota musicale: cerca l’ouverture al Teatro.',
    'The stationmaster hands you an undated ticket. A musical note on the back points to the theatre overture.'
  ],
  [
    'Una voce dietro il sipario sussurra: «Quando le ombre si allungano, torna alla campana».',
    'A voice behind the curtain whispers: “When the shadows grow long, return to the bell.”'
  ],
  [
    'La campana suona due volte. Sulla tessera a specchio ora c’è una data: domani.',
    'The bell rings twice. A date appears on the mirror tile: tomorrow.'
  ],
  [
    'Nel mosaico appare una tredicesima tessera: uno specchio. Sullo sfondo, qualcuno ti osserva dalla stazione.',
    'A thirteenth tile appears in the mosaic: a mirror. In its reflection, someone watches from the station.'
  ]
];
export const bikeTrail = [
  { x: SPAWN.x + 1, z: SPAWN.z + 5 },
  { x: -300, z: -30 },
  { x: -304, z: -36 },
  { x: -320, z: -60 }
];
export const visitors = [
  ['Una violinista cerca il Teatro Magnani.', 'A violinist is looking for the theatre.'],
  ['Una fotografa cerca il treppiede al Duomo.', 'A photographer needs the cathedral tripod.'],
  ['Un pellegrino cerca la Porta.', 'A pilgrim needs the town gate.'],
  ['Una vecchia amica cerca l’obelisco.', 'An old friend wants to see the obelisk.'],
  ['Una valigia dimenticata va al campanile.', 'A forgotten suitcase belongs at the bell tower.']
];
const destinations = [PHOTO_SPOTS[1], PHOTO_SPOTS[0], bikeTrail[2], OBELISK, BELL_SPOT];
const thanks = [
  ['Dal palco senti un violino provare la tua melodia.', 'A violin plays your tune from the stage.'],
  ['Ti lascia una stampa con la data di oggi.', 'She leaves you a print dated today.'],
  ['Sul tuo taccuino disegna una conchiglia.', 'He draws a shell in your notebook.'],
  [
    '«Mi ricordavo più alta della piazza». Sorride.',
    '“I remember being taller than this square.” She smiles.'
  ],
  ['Nella valigia ci sono spartiti per la festa.', 'The suitcase holds sheet music for the feast.']
];
export function storyStep(s: GameState, p: { x: number; z: number }, arriving: boolean) {
  const l = s.life,
    i = s.settings.lang === 'it' ? 0 : 1,
    c = calendar(s.elapsed, l.offset);
  const close = (q: { x: number; z: number }, r = 6) => Math.hypot(q.x - p.x, q.z - p.z) < r;
  if (
    s.tiles.length === 12 &&
    ((l.mystery === 0 && close(PHOTO_SPOTS[0])) ||
      (l.mystery === 1 && close(bikeTrail[2], 16)) ||
      (l.mystery === 2 && arriving && close(TRAIN_PLATFORM, 75)) ||
      (l.mystery === 4 && c.hour >= 17 && c.hour < 20 && close(BELL_SPOT)))
  ) {
    return clues[++l.mystery][i];
  }
  if (l.visitor > 0 && close(destinations[l.visitor - 1], 10)) {
    const message = thanks[l.visitor - 1][i];
    l.visitor = 0;
    l.helped = Math.min(5, l.helped + 1);
    return message;
  }
  if (!l.visitor && l.helped < 5 && arriving && close(TRAIN_PLATFORM, 75)) {
    l.visitor = l.helped + 1;
    return visitors[l.visitor - 1][i];
  }
  if (
    l.bicycle < 4 &&
    (l.bicycle > 0 || (c.hour >= 17 && c.hour < 20)) &&
    close(bikeTrail[l.bicycle], 3)
  ) {
    l.bicycle++;
    return l.bicycle === 4
      ? [
          'Sul sellino leggi «Ada, primo giro con papà».',
          'The saddle reads “Ada, first ride with Dad”.'
        ][i]
      : [
          'La bici rossa si sposta verso la Porta. Seguila!',
          'The red bicycle moves towards the gate. Follow it!'
        ][i];
  }
  return null;
}
export function friendship(s: GameState, id: NpcId) {
  const quest = errands[id];
  return Math.min(
    5,
    (s.life.visits[id] ?? 0) +
      (s.quests[quest] === 'done' ? 2 : 0) +
      (id === 'ada' && s.life.warm ? 1 : 0)
  );
}
export const confidences: Record<NpcId, [string, string]> = {
  ada: [
    'Ti ho tenuto la crosta più croccante. Prendila prima che arrivi Elio.',
    'I saved the crispest crust for you. Take it before Elio comes.'
  ],
  elio: [
    'C’è una lettera che non ho mai spedito. Guarda sotto l’obelisco.',
    'There’s one letter I never sent. Look under the obelisk.'
  ],
  marta: [
    'Le viole di sera profumano di più. Ne ho lasciate in piazza.',
    'Violets smell sweeter at dusk. I left some in the square.'
  ],
  nino: [
    'Per suonare aspetto sempre che passi il treno. Anche il silenzio ha il suo turno.',
    'I always wait for the train to pass. Silence gets a turn too.'
  ],
  beppe: [
    'Quando piove faccio finta di leggere e ascolto le grondaie.',
    'When it rains I pretend to read and listen to the gutters.'
  ],
  lidia: [
    'La mia poltrona è la quarta. Da lì vedo anche le quinte.',
    'My seat is the fourth one. You can see the wings from there.'
  ],
  sara: [
    'Il primo caffè è per chi arriva, l’ultimo per chi resta.',
    'The first coffee is for arrivals, the last for those who stay.'
  ]
};
export function weatherLabel(l: Life, elapsed: number, i: number, weather=l.weather) {
  const c = calendar(elapsed, l.offset,weather);
  return (
    c.time +
    ' · ' +
    [
      ['Primavera', 'Estate', 'Autunno', 'Inverno'],
      ['Spring', 'Summer', 'Autumn', 'Winter']
    ][i][c.season] +
    (c.snow
      ? [' · Neve', ' · Snow'][i]
      : c.rain
        ? [' · Pioggia', ' · Rain'][i]
        : c.fog
          ? c.mist >= 1 ? [' · Nebbia fitta', ' · Thick fog'][i] : [' · Foschia', ' · Mist'][i]
          : '')
  );
}
