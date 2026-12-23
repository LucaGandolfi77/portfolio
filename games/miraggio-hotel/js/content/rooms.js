/* Miraggio Hotel — stanze. Solo dati: lo stesso file guida il gioco e gli script Blender
   (node tools/miraggio/export-rooms.mjs -> tools/blender/miraggio_rooms.json).

   Griglia isometrica: casella (c, r); c cresce verso il basso a destra, r verso il basso a sinistra.
   Pareti di fondo: 'R' lungo r = 0 (in alto a destra), 'L' lungo c = 0 (in alto a sinistra).
   Una porta sta su una parete a un indice; 'spawn' è la casella davanti alla porta.
   props: { id, c, r, dir } — dir 0 = fronte verso il basso a destra, 1 = verso il basso a sinistra.
   spots: posti dove gli ospiti stanno e cosa fanno lì (act = animazione).
*/

/* Catalogo degli oggetti di scena (sprite in assets/v2/props). foot = [lungo c, lungo r] con dir 0. */
export const PROPS = {
  bancone_reception: { foot: [2, 1], solid: true },
  registro: { foot: [1, 1], solid: true },
  divano: { foot: [2, 1], solid: true, sit: true },
  poltrona: { foot: [1, 1], solid: true, sit: true },
  pianta: { foot: [1, 1], solid: true, sway: true },
  palma: { foot: [1, 1], solid: true, sway: true },
  albero: { foot: [1, 1], solid: true, sway: true },
  aiuola: { foot: [1, 1], solid: true, bloom: true },
  lampada: { foot: [1, 1], solid: true, light: true },
  valigia: { foot: [1, 1], solid: true },
  cabinato: { foot: [1, 1], solid: true, screen: true },
  cabinato_b: { foot: [1, 1], solid: true, screen: true },
  tavolo_giochi: { foot: [1, 1], solid: true },
  lettino: { foot: [2, 1], solid: true, sit: true },
  ombrellone: { foot: [1, 1], solid: true },
  bancone_bar: { foot: [3, 1], solid: true },
  sgabello: { foot: [1, 1], solid: false, sit: true },
  console_dj: { foot: [2, 1], solid: true, light: true },
  cassa: { foot: [1, 1], solid: true, pulse: true },
  panchina: { foot: [2, 1], solid: true, sit: true },
  telescopio: { foot: [1, 1], solid: true },
  fornelli: { foot: [2, 1], solid: true, steam: true },
  tavolo_cucina: { foot: [2, 1], solid: true },
  sedia: { foot: [1, 1], solid: false, sit: true },
  giradischi: { foot: [1, 1], solid: true },
  letto: { foot: [2, 2], solid: true, sit: true },
  pianola: { foot: [2, 1], solid: true },
  vasca: { foot: [2, 2], solid: true },
  orsetto: { foot: [1, 1], solid: true },
  sveglia: { foot: [1, 1], solid: true },
  quadro: { foot: [1, 1], solid: false, wall: true },
  mappamondo: { foot: [1, 1], solid: true, light: true },
  tappeto: { foot: [2, 2], solid: false, flat: true },
  tavolino: { foot: [1, 1], solid: true },
  leggio: { foot: [1, 1], solid: true },
  fontana: { foot: [1, 1], solid: true },
  gabbiano: { foot: [1, 1], solid: false, actor: true }   // Tino: disegnato come oggetto animato
};

export const ROOMS = {
  atrio: {
    name: 'Atrio', size: [8, 8], floor: 'marmo', wall: 'crema', music: 'atrio', unlock: null,
    windows: [{ wall: 'L', at: 5 }, { wall: 'R', at: 2 }],
    doors: [
      { wall: 'R', at: 5, to: 'sala_giochi', spawn: [5, 1] },
      { wall: 'L', at: 2, to: 'bar', spawn: [1, 2] },
      { wall: 'R', at: 7, to: 'piscina', spawn: [7, 1] },
      { wall: 'L', at: 7, to: 'camera', spawn: [1, 7] }
    ],
    props: [
      { id: 'bancone_reception', c: 2, r: 1, dir: 0 },
      { id: 'registro', c: 4, r: 1, dir: 0 },
      { id: 'divano', c: 0, r: 4, dir: 1 },
      { id: 'valigia', c: 1, r: 3, dir: 0 },
      { id: 'pianta', c: 0, r: 0, dir: 0 },
      { id: 'lampada', c: 0, r: 6, dir: 0 },
      { id: 'poltrona', c: 4, r: 4, dir: 1 },
      { id: 'tappeto', c: 3, r: 4, dir: 0 },
      { id: 'pianta', c: 7, r: 7, dir: 0 }
    ],
    spots: {
      desk: { c: 3, r: 0, dir: 'f', act: 'idle' },
      sofa: { c: 0, r: 4, dir: 'f', act: 'sit' },
      sofa2: { c: 0, r: 5, dir: 'f', act: 'sit' },
      armchair: { c: 4, r: 4, dir: 'f', act: 'sit' },
      hall: { c: 5, r: 5, dir: 'f', act: 'idle' }
    },
    playerStart: [4, 6]
  },
  sala_giochi: {
    name: 'Sala Giochi', size: [8, 7], floor: 'moquette', wall: 'notte', music: 'arcade', unlock: null,
    windows: [],
    doors: [
      { wall: 'L', at: 3, to: 'atrio', spawn: [1, 3] },
      { wall: 'R', at: 6, to: 'discoteca', spawn: [6, 1] },
      { wall: 'R', at: 2, to: 'terrazza', spawn: [2, 1], lock: 'terrazza' }
    ],
    props: [
      { id: 'cabinato', c: 0, r: 0, dir: 0 },
      { id: 'cabinato_b', c: 1, r: 0, dir: 0 },
      { id: 'cabinato', c: 4, r: 0, dir: 0 },
      { id: 'tavolo_giochi', c: 4, r: 4, dir: 0 },
      { id: 'poltrona', c: 0, r: 5, dir: 1 },
      { id: 'lampada', c: 7, r: 0, dir: 0 },
      { id: 'pianta', c: 7, r: 6, dir: 0 }
    ],
    spots: {
      cabinet: { c: 1, r: 1, dir: 'b', act: 'idle' },
      table: { c: 3, r: 4, dir: 'f', act: 'talk' },
      corner: { c: 6, r: 4, dir: 'f', act: 'dance' },
      chair: { c: 0, r: 5, dir: 'f', act: 'sit' }
    },
    playerStart: [3, 5]
  },
  piscina: {
    name: 'Piscina', size: [9, 8], floor: 'piastrelle', wall: 'azzurro', music: 'piscina', unlock: null,
    windows: [{ wall: 'L', at: 2 }, { wall: 'L', at: 5 }, { wall: 'R', at: 4 }],
    water: { c0: 3, r0: 2, c1: 7, r1: 5 },
    doors: [
      { wall: 'L', at: 7, to: 'atrio', spawn: [1, 7] },
      { wall: 'R', at: 7, to: 'giardino', spawn: [7, 1] }
    ],
    props: [
      { id: 'lettino', c: 0, r: 1, dir: 1 },
      { id: 'lettino', c: 0, r: 4, dir: 1 },
      { id: 'ombrellone', c: 1, r: 3, dir: 0 },
      { id: 'palma', c: 0, r: 0, dir: 0 },
      { id: 'palma', c: 8, r: 0, dir: 0 },
      { id: 'pianta', c: 8, r: 7, dir: 0 }
    ],
    spots: {
      chair: { c: 2, r: 2, dir: 'f', act: 'idle' },
      water: { c: 5, r: 3, dir: 'f', act: 'swim' },
      water2: { c: 4, r: 4, dir: 'b', act: 'swim' },
      lounger: { c: 0, r: 1, dir: 'f', act: 'sit' },
      edge: { c: 5, r: 6, dir: 'b', act: 'idle' }
    },
    playerStart: [2, 6]
  },
  discoteca: {
    name: 'Discoteca', size: [8, 8], floor: 'pista', wall: 'viola', music: 'disco', unlock: null,
    windows: [],
    doors: [
      { wall: 'L', at: 6, to: 'sala_giochi', spawn: [1, 6] }
    ],
    props: [
      { id: 'console_dj', c: 3, r: 0, dir: 0 },
      { id: 'cassa', c: 1, r: 0, dir: 0 },
      { id: 'cassa', c: 6, r: 0, dir: 0 },
      { id: 'poltrona', c: 0, r: 2, dir: 1 },
      { id: 'lampada', c: 7, r: 7, dir: 0 }
    ],
    dance: { c0: 2, r0: 2, c1: 6, r1: 6 },
    spots: {
      booth: { c: 4, r: 1, dir: 'f', act: 'dance' },
      floor: { c: 4, r: 4, dir: 'f', act: 'dance' },
      floor2: { c: 3, r: 5, dir: 'b', act: 'dance' },
      couch: { c: 0, r: 2, dir: 'f', act: 'sit' },
      bar: { c: 6, r: 3, dir: 'f', act: 'idle' }
    },
    playerStart: [4, 6]
  },
  giardino: {
    name: 'Giardino', size: [9, 9], floor: 'prato', wall: 'siepe', music: 'giardino', unlock: null, outdoor: true,
    windows: [],
    doors: [
      { wall: 'L', at: 4, to: 'piscina', spawn: [1, 4] }
    ],
    props: [
      { id: 'panchina', c: 3, r: 0, dir: 0 },
      { id: 'albero', c: 0, r: 0, dir: 0 },
      { id: 'albero', c: 8, r: 0, dir: 0 },
      { id: 'aiuola', c: 1, r: 6, dir: 0 },
      { id: 'aiuola', c: 2, r: 7, dir: 0 },
      { id: 'aiuola', c: 6, r: 3, dir: 0 },
      { id: 'aiuola', c: 7, r: 4, dir: 0 },
      { id: 'fontana', c: 4, r: 4, dir: 0 },
      { id: 'albero', c: 8, r: 8, dir: 0 }
    ],
    spots: {
      bench: { c: 3, r: 0, dir: 'f', act: 'sleep' },
      bench2: { c: 4, r: 0, dir: 'f', act: 'sit' },
      beds: { c: 2, r: 6, dir: 'b', act: 'idle' },
      fountain: { c: 5, r: 5, dir: 'b', act: 'idle' },
      path: { c: 6, r: 6, dir: 'f', act: 'idle' }
    },
    playerStart: [4, 7]
  },
  bar: {
    name: 'Bar dello Spritz', size: [7, 7], floor: 'legno', wall: 'arancio', music: 'bar', unlock: null,
    windows: [{ wall: 'L', at: 4 }],
    doors: [
      { wall: 'R', at: 5, to: 'atrio', spawn: [5, 1] },
      { wall: 'L', at: 6, to: 'cucina', spawn: [1, 6], lock: 'cucina' }
    ],
    props: [
      { id: 'bancone_bar', c: 1, r: 1, dir: 0 },
      { id: 'sgabello', c: 1, r: 2, dir: 0 },
      { id: 'sgabello', c: 2, r: 2, dir: 0 },
      { id: 'sgabello', c: 3, r: 2, dir: 0 },
      { id: 'tavolino', c: 4, r: 4, dir: 0 },
      { id: 'poltrona', c: 5, r: 4, dir: 1 },
      { id: 'giradischi', c: 0, r: 4, dir: 1 },
      { id: 'pianta', c: 6, r: 6, dir: 0 }
    ],
    spots: {
      counter: { c: 2, r: 0, dir: 'f', act: 'serve' },
      stool: { c: 1, r: 2, dir: 'b', act: 'sit' },
      stool2: { c: 3, r: 2, dir: 'b', act: 'sit' },
      table: { c: 5, r: 4, dir: 'f', act: 'sit' },
      lounge: { c: 3, r: 5, dir: 'f', act: 'talk' }
    },
    playerStart: [3, 5]
  },
  terrazza: {
    name: 'Terrazza delle Stelle', size: [8, 7], floor: 'cotto', wall: 'parapetto', music: 'terrazza', unlock: 'terrazza', outdoor: true,
    windows: [],
    doors: [
      { wall: 'L', at: 5, to: 'sala_giochi', spawn: [1, 5] }
    ],
    props: [
      { id: 'telescopio', c: 5, r: 1, dir: 0 },
      { id: 'pianta', c: 0, r: 0, dir: 0 },
      { id: 'palma', c: 7, r: 0, dir: 0 },
      { id: 'panchina', c: 1, r: 1, dir: 0 },
      { id: 'lampada', c: 7, r: 6, dir: 0 }
    ],
    spots: {
      scope: { c: 4, r: 1, dir: 'b', act: 'idle' },
      rail: { c: 6, r: 3, dir: 'b', act: 'idle' },
      bench: { c: 1, r: 1, dir: 'f', act: 'sit' },
      middle: { c: 3, r: 4, dir: 'f', act: 'idle' }
    },
    playerStart: [3, 5]
  },
  cucina: {
    name: 'Cucina di Sergio', size: [7, 6], floor: 'scacchi', wall: 'piastrelle', music: 'cucina', unlock: 'cucina',
    windows: [{ wall: 'L', at: 2 }],
    doors: [
      { wall: 'R', at: 5, to: 'bar', spawn: [5, 1] }
    ],
    props: [
      { id: 'fornelli', c: 1, r: 0, dir: 0 },
      { id: 'tavolo_cucina', c: 2, r: 3, dir: 0 },
      { id: 'sedia', c: 2, r: 4, dir: 1 },
      { id: 'sedia', c: 3, r: 4, dir: 1 },
      { id: 'pianta', c: 6, r: 5, dir: 0 }
    ],
    spots: {
      stove: { c: 2, r: 1, dir: 'b', act: 'serve' },
      table: { c: 2, r: 4, dir: 'b', act: 'sit' },
      table2: { c: 3, r: 4, dir: 'b', act: 'sit' },
      door: { c: 5, r: 3, dir: 'f', act: 'idle' }
    },
    playerStart: [4, 4]
  },
  camera: {
    name: 'La tua camera', size: [6, 6], floor: 'parquet', wall: 'carta', music: 'camera', unlock: null, editable: true,
    windows: [{ wall: 'R', at: 3 }],
    doors: [
      { wall: 'L', at: 4, to: 'atrio', spawn: [1, 4] }
    ],
    props: [{ id: 'letto', c: 0, r: 0, dir: 0 }],
    spots: {
      visit: { c: 3, r: 3, dir: 'f', act: 'talk' },
      bed: { c: 0, r: 0, dir: 'f', act: 'sit' }
    },
    playerStart: [3, 4]
  },
  registro: {
    name: 'Stanza del Registro', size: [6, 6], floor: 'stelle', wall: 'carta_antica', music: 'registro', unlock: 'registro',
    windows: [{ wall: 'L', at: 2 }, { wall: 'R', at: 3 }],
    doors: [
      { wall: 'L', at: 4, to: 'atrio', spawn: [1, 4] }
    ],
    props: [
      { id: 'leggio', c: 3, r: 1, dir: 0 },
      { id: 'mappamondo', c: 0, r: 0, dir: 0 },
      { id: 'lampada', c: 5, r: 0, dir: 0 },
      { id: 'poltrona', c: 0, r: 2, dir: 1 }
    ],
    spots: {
      book: { c: 3, r: 2, dir: 'b', act: 'idle' },
      chair: { c: 0, r: 2, dir: 'f', act: 'sit' }
    },
    playerStart: [3, 4]
  }
};

export const ROOM_ORDER = ['atrio', 'bar', 'cucina', 'sala_giochi', 'discoteca', 'terrazza', 'piscina', 'giardino', 'camera', 'registro'];

/* Mappa (diario): posizione schematica di ogni stanza sulla piantina dell'hotel. */
export const MAP_LAYOUT = {
  terrazza: [1, 0], discoteca: [2, 0],
  bar: [0, 1], sala_giochi: [1, 1], registro: [2, 1],
  cucina: [0, 2], atrio: [1, 2], piscina: [2, 2],
  camera: [1, 3], giardino: [2, 3]
};

/* Caselle occupate da un oggetto (impronta ruotata da dir). */
export function footprint(p) {
  const def = PROPS[p.id] || { foot: [1, 1] };
  const [fc, fr] = p.dir === 1 ? [def.foot[1], def.foot[0]] : def.foot;
  const out = [];
  for (let i = 0; i < fc; i++) for (let j = 0; j < fr; j++) out.push([p.c + i, p.r + j]);
  return out;
}
