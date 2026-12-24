/* Miraggio Hotel — stanze. Solo dati: lo stesso file guida il gioco e gli script Blender
   (node tools/miraggio/export-rooms.mjs -> tools/blender/miraggio_rooms.json).

   Griglia isometrica: casella (c, r); c cresce verso il basso a destra, r verso il basso a sinistra.
   Pareti di fondo: 'R' lungo r = 0 (in alto a destra), 'L' lungo c = 0 (in alto a sinistra).
   Una porta sta su una parete a un indice; 'spawn' è la casella davanti alla porta.
   Una porta con wall 'G' è un varco a terra (bordi davanti, senza parete): si passa dalla casella 'spawn'.
   props: { id, c, r, dir } — dir 0 = largo lungo c, fronte verso r crescente (parete R); 1 = fronte verso c crescente (parete L).
   outdoor: l'immagine riempie lo schermo (paesaggio oltre il bordo); sides = cosa c'è lungo le due pareti di fondo.
   water: si nuota; deck: passerella sopra l'acqua; pond: acqua dove non si cammina; paths: vialetti (solo disegno).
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
  lettino: { foot: [1, 2], solid: true, sit: true },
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
  tappeto_persiano: { foot: [4, 3], solid: false, flat: true },
  libreria: { foot: [2, 1], solid: true },
  biliardo: { foot: [3, 2], solid: true },
  frigo: { foot: [1, 1], solid: true },
  dispensa: { foot: [2, 1], solid: true },
  lampione: { foot: [1, 1], solid: true, light: true, lh: 205 },
  cespuglio: { foot: [1, 1], solid: true, sway: true },
  fontana_grande: { foot: [3, 3], solid: true, splash: true },
  carretto: { foot: [2, 1], solid: true },
  insegna: { foot: [3, 1], solid: true, litBy: 'insegna' },
  cancello: { foot: [1, 2], solid: true },
  cartello: { foot: [1, 1], solid: true },
  torretta: { foot: [1, 1], solid: true },
  barca: { foot: [3, 1], solid: true },
  scoglio: { foot: [1, 1], solid: true },
  falo: { foot: [1, 1], solid: true, fire: 'spiaggia_falo' },
  castello: { foot: [1, 1], solid: true },
  asciugamano: { foot: [1, 2], solid: false, flat: true },
  salvagente: { foot: [1, 1], solid: true },
  staccionata: { foot: [2, 1], solid: true },
  faro: { foot: [3, 3], solid: true, beam: 'faro_acceso' },
  gabbiano: { foot: [1, 1], solid: false, actor: true }   // Tino: disegnato come oggetto animato
};

export const ROOMS = {
  atrio: {
    name: 'Atrio', size: [14, 12], floor: 'marmo', wall: 'crema', music: 'atrio', unlock: null,
    windows: [{ wall: 'L', at: 4 }, { wall: 'L', at: 10 }, { wall: 'R', at: 3 }, { wall: 'R', at: 1 }],
    doors: [
      { wall: 'R', at: 6, to: 'sala_giochi', spawn: [6, 1] },
      { wall: 'L', at: 2, to: 'bar', spawn: [1, 2] },
      { wall: 'R', at: 9, to: 'piscina', spawn: [9, 1] },
      { wall: 'L', at: 7, to: 'camera', spawn: [1, 7] },
      { wall: 'G', to: 'piazzale', spawn: [7, 11] },
      { wall: 'R', at: 12, to: 'registro', spawn: [12, 1], lock: 'registro' }
    ],
    props: [
      { id: 'bancone_reception', c: 3, r: 1, dir: 0 }, { id: 'registro', c: 5, r: 1, dir: 0 }, { id: 'divano', c: 0, r: 4, dir: 1 },
      { id: 'valigia', c: 1, r: 3, dir: 0 }, { id: 'pianta', c: 0, r: 0, dir: 0 }, { id: 'lampada', c: 0, r: 6, dir: 0 },
      { id: 'tappeto_persiano', c: 6, r: 5, dir: 0 }, { id: 'divano', c: 7, r: 4, dir: 0 }, { id: 'poltrona', c: 5, r: 5, dir: 1 },
      { id: 'poltrona', c: 5, r: 7, dir: 1 }, { id: 'tavolino', c: 7, r: 6, dir: 0 }, { id: 'pianola', c: 11, r: 4, dir: 0 },
      { id: 'libreria', c: 0, r: 9, dir: 1 }, { id: 'poltrona', c: 11, r: 8, dir: 1 }, { id: 'tavolino', c: 12, r: 8, dir: 0 },
      { id: 'lampada', c: 12, r: 7, dir: 0 }, { id: 'pianta', c: 13, r: 0, dir: 0 }, { id: 'pianta', c: 13, r: 11, dir: 0 },
      { id: 'pianta', c: 0, r: 11, dir: 0 }, { id: 'pianta', c: 4, r: 11, dir: 0 }, { id: 'pianta', c: 10, r: 11, dir: 0 }
    ],
    spots: {
      desk: { c: 4, r: 0, dir: 'f', act: 'idle' },
      sofa: { c: 0, r: 4, dir: 'f', act: 'sit' },
      sofa2: { c: 0, r: 5, dir: 'f', act: 'sit' },
      armchair: { c: 5, r: 5, dir: 'f', act: 'sit' },
      hall: { c: 9, r: 8, dir: 'f', act: 'idle' }
    },
    playerStart: [5, 9]
  },
  sala_giochi: {
    name: 'Sala Giochi', size: [13, 11], floor: 'moquette', wall: 'notte', music: 'arcade', unlock: null,
    windows: [],
    doors: [
      { wall: 'L', at: 3, to: 'atrio', spawn: [1, 3] },
      { wall: 'R', at: 10, to: 'discoteca', spawn: [10, 1] },
      { wall: 'R', at: 2, to: 'terrazza', spawn: [2, 1], lock: 'terrazza' }
    ],
    props: [
      { id: 'cabinato', c: 0, r: 0, dir: 0 }, { id: 'cabinato_b', c: 1, r: 0, dir: 0 }, { id: 'cabinato', c: 4, r: 0, dir: 0 },
      { id: 'cabinato_b', c: 5, r: 0, dir: 0 }, { id: 'cabinato', c: 6, r: 0, dir: 0 }, { id: 'cabinato_b', c: 7, r: 0, dir: 0 },
      { id: 'cabinato', c: 8, r: 0, dir: 0 }, { id: 'biliardo', c: 7, r: 5, dir: 0 }, { id: 'tavolo_giochi', c: 3, r: 6, dir: 0 },
      { id: 'divano', c: 0, r: 7, dir: 1 }, { id: 'tappeto', c: 1, r: 7, dir: 0 }, { id: 'lampada', c: 0, r: 6, dir: 0 },
      { id: 'cabinato_b', c: 0, r: 9, dir: 1 }, { id: 'cabinato', c: 0, r: 10, dir: 1 }, { id: 'pianta', c: 12, r: 0, dir: 0 },
      { id: 'pianta', c: 12, r: 10, dir: 0 }, { id: 'lampada', c: 12, r: 4, dir: 0 }, { id: 'poltrona', c: 5, r: 9, dir: 1 },
      { id: 'tavolino', c: 6, r: 9, dir: 0 }
    ],
    spots: {
      cabinet: { c: 4, r: 1, dir: 'b', act: 'idle' },
      table: { c: 4, r: 6, dir: 'f', act: 'talk' },
      corner: { c: 10, r: 8, dir: 'f', act: 'dance' },
      chair: { c: 0, r: 7, dir: 'f', act: 'sit' }
    },
    playerStart: [4, 8]
  },
  piscina: {
    name: 'Piscina', size: [16, 13], floor: 'piastrelle', sides: { R: 'siepe', L: 'facciata' }, music: 'piscina', unlock: null, outdoor: true, land: 'prato',
    water: { c0: 5, r0: 4, c1: 11, r1: 8 },
    windows: [{ wall: 'L', at: 4 }, { wall: 'L', at: 7 }],
    doors: [
      { wall: 'L', at: 10, to: 'atrio', spawn: [1, 10] },
      { wall: 'R', at: 14, to: 'giardino', spawn: [14, 1] },
      { wall: 'G', to: 'spiaggia', spawn: [15, 6] }
    ],
    props: [
      { id: 'lettino', c: 5, r: 1, dir: 0 }, { id: 'ombrellone', c: 6, r: 1, dir: 0 }, { id: 'lettino', c: 7, r: 1, dir: 0 },
      { id: 'lettino', c: 9, r: 1, dir: 0 }, { id: 'ombrellone', c: 10, r: 1, dir: 0 }, { id: 'lettino', c: 11, r: 1, dir: 0 },
      { id: 'lettino', c: 1, r: 4, dir: 1 }, { id: 'ombrellone', c: 1, r: 5, dir: 0 }, { id: 'lettino', c: 1, r: 6, dir: 1 },
      { id: 'torretta', c: 12, r: 3, dir: 0 }, { id: 'palma', c: 0, r: 0, dir: 0 }, { id: 'palma', c: 3, r: 1, dir: 0 },
      { id: 'palma', c: 15, r: 3, dir: 0 }, { id: 'tavolino', c: 13, r: 10, dir: 0 }, { id: 'poltrona', c: 12, r: 10, dir: 1 },
      { id: 'ombrellone', c: 13, r: 9, dir: 0 }, { id: 'aiuola', c: 0, r: 2, dir: 0 }, { id: 'aiuola', c: 0, r: 8, dir: 0 },
      { id: 'cespuglio', c: 0, r: 12, dir: 0 }, { id: 'cespuglio', c: 4, r: 12, dir: 0 }, { id: 'aiuola', c: 8, r: 12, dir: 0 },
      { id: 'cespuglio', c: 12, r: 12, dir: 0 }, { id: 'palma', c: 15, r: 12, dir: 0 }, { id: 'lampione', c: 4, r: 10, dir: 0 },
      { id: 'lampione', c: 14, r: 8, dir: 0 }
    ],
    spots: {
      deck: { c: 4, r: 3, dir: 'f', act: 'idle' },
      water: { c: 8, r: 6, dir: 'f', act: 'swim' },
      water2: { c: 6, r: 7, dir: 'b', act: 'swim' },
      lounger: { c: 7, r: 1, dir: 'f', act: 'sit' },
      edge: { c: 8, r: 9, dir: 'b', act: 'idle' }
    },
    playerStart: [3, 10]
  },
  discoteca: {
    name: 'Discoteca', size: [13, 12], floor: 'pista', wall: 'viola', music: 'disco', unlock: null,
    dance: { c0: 3, r0: 3, c1: 9, r1: 9 },
    windows: [],
    doors: [
      { wall: 'L', at: 9, to: 'sala_giochi', spawn: [1, 9] }
    ],
    props: [
      { id: 'console_dj', c: 5, r: 1, dir: 0 }, { id: 'cassa', c: 3, r: 0, dir: 0 }, { id: 'cassa', c: 4, r: 0, dir: 0 },
      { id: 'cassa', c: 7, r: 0, dir: 0 }, { id: 'cassa', c: 8, r: 0, dir: 0 }, { id: 'bancone_bar', c: 1, r: 2, dir: 1 },
      { id: 'sgabello', c: 2, r: 2, dir: 0 }, { id: 'sgabello', c: 2, r: 3, dir: 0 }, { id: 'sgabello', c: 2, r: 4, dir: 0 },
      { id: 'divano', c: 10, r: 0, dir: 0 }, { id: 'tavolino', c: 11, r: 2, dir: 0 }, { id: 'poltrona', c: 0, r: 6, dir: 1 },
      { id: 'poltrona', c: 0, r: 7, dir: 1 }, { id: 'lampada', c: 12, r: 0, dir: 0 }, { id: 'lampada', c: 12, r: 11, dir: 0 },
      { id: 'pianta', c: 0, r: 0, dir: 0 }, { id: 'pianta', c: 0, r: 11, dir: 0 }, { id: 'cassa', c: 12, r: 5, dir: 0 }
    ],
    spots: {
      booth: { c: 5, r: 0, dir: 'f', act: 'dance' },
      floor: { c: 6, r: 6, dir: 'f', act: 'dance' },
      floor2: { c: 5, r: 7, dir: 'b', act: 'dance' },
      couch: { c: 10, r: 0, dir: 'f', act: 'sit' },
      bar: { c: 10, r: 5, dir: 'f', act: 'idle' }
    },
    playerStart: [5, 10]
  },
  giardino: {
    name: 'Giardino', size: [18, 16], floor: 'prato', sides: { R: 'siepe', L: 'siepe' }, music: 'giardino', unlock: null, outdoor: true, land: 'bosco',
    pond: { c0: 11, r0: 8, c1: 14, r1: 10 },
    paths: [[0, 5, 16, 5], [7, 1, 7, 14], [0, 12, 7, 12], [6, 6, 8, 8]],
    windows: [],
    doors: [
      { wall: 'L', at: 5, to: 'piscina', spawn: [1, 5] },
      { wall: 'L', at: 12, to: 'piazzale', spawn: [1, 12] }
    ],
    props: [
      { id: 'panchina', c: 3, r: 0, dir: 0 }, { id: 'albero', c: 0, r: 0, dir: 0 }, { id: 'albero', c: 17, r: 0, dir: 0 },
      { id: 'albero', c: 10, r: 0, dir: 0 }, { id: 'albero', c: 14, r: 3, dir: 0 }, { id: 'albero', c: 2, r: 9, dir: 0 },
      { id: 'fontana', c: 7, r: 7, dir: 0 }, { id: 'aiuola', c: 5, r: 6, dir: 0 }, { id: 'aiuola', c: 9, r: 6, dir: 0 },
      { id: 'aiuola', c: 5, r: 9, dir: 0 }, { id: 'aiuola', c: 9, r: 9, dir: 0 }, { id: 'panchina', c: 12, r: 6, dir: 0 },
      { id: 'cespuglio', c: 15, r: 7, dir: 0 }, { id: 'cespuglio', c: 10, r: 11, dir: 0 }, { id: 'cespuglio', c: 15, r: 11, dir: 0 },
      { id: 'cespuglio', c: 3, r: 14, dir: 0 }, { id: 'cespuglio', c: 12, r: 14, dir: 0 }, { id: 'cespuglio', c: 2, r: 3, dir: 0 },
      { id: 'cespuglio', c: 12, r: 1, dir: 0 }, { id: 'lampione', c: 6, r: 4, dir: 0 }, { id: 'lampione', c: 11, r: 4, dir: 0 },
      { id: 'lampione', c: 8, r: 13, dir: 0 }, { id: 'lampione', c: 3, r: 11, dir: 0 }, { id: 'cartello', c: 2, r: 6, dir: 0 },
      { id: 'albero', c: 16, r: 13, dir: 0 }, { id: 'albero', c: 0, r: 15, dir: 0 }, { id: 'cespuglio', c: 17, r: 9, dir: 0 }
    ],
    spots: {
      bench: { c: 3, r: 0, dir: 'f', act: 'sleep' },
      bench2: { c: 4, r: 0, dir: 'f', act: 'sit' },
      beds: { c: 4, r: 9, dir: 'b', act: 'idle' },
      fountain: { c: 8, r: 8, dir: 'b', act: 'idle' },
      path: { c: 9, r: 12, dir: 'f', act: 'idle' },
      pond: { c: 12, r: 6, dir: 'f', act: 'sit' }
    },
    playerStart: [7, 11]
  },
  bar: {
    name: 'Bar dello Spritz', size: [12, 11], floor: 'legno', wall: 'arancio', music: 'bar', unlock: null,
    windows: [{ wall: 'L', at: 4 }, { wall: 'R', at: 3 }, { wall: 'R', at: 6 }],
    doors: [
      { wall: 'R', at: 8, to: 'atrio', spawn: [8, 1] },
      { wall: 'L', at: 9, to: 'cucina', spawn: [1, 9], lock: 'cucina' }
    ],
    props: [
      { id: 'bancone_bar', c: 2, r: 1, dir: 0 }, { id: 'bancone_bar', c: 5, r: 1, dir: 0 }, { id: 'sgabello', c: 2, r: 2, dir: 0 },
      { id: 'sgabello', c: 3, r: 2, dir: 0 }, { id: 'sgabello', c: 4, r: 2, dir: 0 }, { id: 'sgabello', c: 5, r: 2, dir: 0 },
      { id: 'sgabello', c: 6, r: 2, dir: 0 }, { id: 'sgabello', c: 7, r: 2, dir: 0 }, { id: 'giradischi', c: 0, r: 3, dir: 1 },
      { id: 'divano', c: 0, r: 5, dir: 1 }, { id: 'lampada', c: 0, r: 7, dir: 0 }, { id: 'tappeto_persiano', c: 4, r: 6, dir: 0 },
      { id: 'poltrona', c: 4, r: 6, dir: 1 }, { id: 'tavolino', c: 5, r: 6, dir: 0 }, { id: 'poltrona', c: 8, r: 5, dir: 1 },
      { id: 'tavolino', c: 9, r: 5, dir: 0 }, { id: 'poltrona', c: 9, r: 4, dir: 0 }, { id: 'pianola', c: 10, r: 0, dir: 0 },
      { id: 'pianta', c: 0, r: 0, dir: 0 }, { id: 'pianta', c: 11, r: 10, dir: 0 }, { id: 'pianta', c: 0, r: 10, dir: 0 },
      { id: 'lampada', c: 11, r: 6, dir: 0 }, { id: 'tavolino', c: 3, r: 9, dir: 0 }, { id: 'poltrona', c: 2, r: 9, dir: 1 }
    ],
    spots: {
      counter: { c: 3, r: 0, dir: 'f', act: 'serve' },
      stool: { c: 2, r: 2, dir: 'b', act: 'sit' },
      stool2: { c: 4, r: 2, dir: 'b', act: 'sit' },
      stool3: { c: 6, r: 2, dir: 'b', act: 'sit' },
      table: { c: 4, r: 6, dir: 'f', act: 'sit' },
      table2: { c: 8, r: 5, dir: 'f', act: 'sit' },
      lounge: { c: 6, r: 7, dir: 'f', act: 'talk' },
      lounge2: { c: 9, r: 8, dir: 'f', act: 'idle' },
      couch: { c: 0, r: 5, dir: 'f', act: 'sit' }
    },
    playerStart: [5, 9]
  },
  terrazza: {
    name: 'Terrazza delle Stelle', size: [14, 12], floor: 'cotto', sides: { R: 'parapetto', L: 'parapetto' }, music: 'terrazza', unlock: 'terrazza', outdoor: true, land: 'tetti',
    windows: [],
    doors: [
      { wall: 'L', at: 8, to: 'sala_giochi', spawn: [1, 8] }
    ],
    props: [
      { id: 'telescopio', c: 9, r: 1, dir: 0 }, { id: 'palma', c: 0, r: 0, dir: 0 }, { id: 'palma', c: 13, r: 0, dir: 0 },
      { id: 'panchina', c: 2, r: 1, dir: 0 }, { id: 'panchina', c: 5, r: 1, dir: 0 }, { id: 'aiuola', c: 11, r: 0, dir: 0 },
      { id: 'aiuola', c: 12, r: 0, dir: 0 }, { id: 'aiuola', c: 0, r: 3, dir: 0 }, { id: 'aiuola', c: 0, r: 4, dir: 0 },
      { id: 'aiuola', c: 0, r: 5, dir: 0 }, { id: 'ombrellone', c: 4, r: 5, dir: 0 }, { id: 'tavolino', c: 5, r: 5, dir: 0 },
      { id: 'sedia', c: 5, r: 4, dir: 0 }, { id: 'tappeto', c: 9, r: 6, dir: 0 }, { id: 'poltrona', c: 8, r: 6, dir: 1 },
      { id: 'poltrona', c: 8, r: 7, dir: 1 }, { id: 'lampada', c: 8, r: 5, dir: 0 }, { id: 'lampada', c: 13, r: 11, dir: 0 },
      { id: 'lampada', c: 0, r: 11, dir: 0 }, { id: 'pianta', c: 13, r: 5, dir: 0 }, { id: 'pianta', c: 6, r: 11, dir: 0 }
    ],
    spots: {
      scope: { c: 8, r: 2, dir: 'b', act: 'idle' },
      rail: { c: 12, r: 3, dir: 'b', act: 'idle' },
      bench: { c: 2, r: 1, dir: 'f', act: 'sit' },
      middle: { c: 6, r: 8, dir: 'f', act: 'idle' }
    },
    playerStart: [4, 9]
  },
  cucina: {
    name: 'Cucina di Sergio', size: [10, 9], floor: 'scacchi', wall: 'piastrelle', music: 'cucina', unlock: 'cucina',
    windows: [],
    doors: [
      { wall: 'R', at: 8, to: 'bar', spawn: [8, 1] }
    ],
    props: [
      { id: 'fornelli', c: 1, r: 0, dir: 0 }, { id: 'fornelli', c: 3, r: 0, dir: 0 }, { id: 'frigo', c: 5, r: 0, dir: 0 },
      { id: 'frigo', c: 6, r: 0, dir: 0 }, { id: 'dispensa', c: 0, r: 1, dir: 1 }, { id: 'dispensa', c: 0, r: 3, dir: 1 },
      { id: 'tavolo_cucina', c: 3, r: 3, dir: 0 }, { id: 'tavolo_cucina', c: 4, r: 6, dir: 0 }, { id: 'sedia', c: 4, r: 5, dir: 0 },
      { id: 'sedia', c: 5, r: 5, dir: 0 }, { id: 'pianta', c: 9, r: 8, dir: 0 }, { id: 'pianta', c: 0, r: 8, dir: 0 },
      { id: 'dispensa', c: 0, r: 6, dir: 1 }
    ],
    spots: {
      stove: { c: 2, r: 1, dir: 'b', act: 'serve' },
      table: { c: 4, r: 5, dir: 'f', act: 'sit' },
      table2: { c: 5, r: 5, dir: 'f', act: 'sit' },
      door: { c: 7, r: 3, dir: 'f', act: 'idle' }
    },
    playerStart: [7, 7]
  },
  camera: {
    name: 'La tua camera', size: [9, 9], floor: 'parquet', wall: 'carta', music: 'camera', unlock: null, editable: true,
    windows: [{ wall: 'R', at: 3 }, { wall: 'R', at: 6 }, { wall: 'L', at: 7 }],
    doors: [
      { wall: 'L', at: 4, to: 'atrio', spawn: [1, 4] }
    ],
    props: [
      { id: 'letto', c: 0, r: 0, dir: 0 }
    ],
    spots: {
      visit: { c: 4, r: 4, dir: 'f', act: 'talk' },
      bed: { c: 1, r: 1, dir: 'f', act: 'sit' }
    },
    playerStart: [3, 4]
  },
  registro: {
    name: 'Stanza del Registro', size: [10, 10], floor: 'stelle', wall: 'carta_antica', music: 'registro', unlock: 'registro',
    windows: [{ wall: 'L', at: 8 }],
    doors: [
      { wall: 'L', at: 6, to: 'atrio', spawn: [1, 6] }
    ],
    props: [
      { id: 'leggio', c: 5, r: 3, dir: 0 }, { id: 'mappamondo', c: 0, r: 0, dir: 0 }, { id: 'libreria', c: 1, r: 0, dir: 0 },
      { id: 'libreria', c: 3, r: 0, dir: 0 }, { id: 'libreria', c: 5, r: 0, dir: 0 }, { id: 'libreria', c: 7, r: 0, dir: 0 },
      { id: 'libreria', c: 0, r: 1, dir: 1 }, { id: 'libreria', c: 0, r: 3, dir: 1 }, { id: 'lampada', c: 9, r: 0, dir: 0 },
      { id: 'tappeto_persiano', c: 4, r: 4, dir: 0 }, { id: 'poltrona', c: 0, r: 8, dir: 1 }, { id: 'lampada', c: 0, r: 9, dir: 0 },
      { id: 'tavolino', c: 8, r: 4, dir: 0 }, { id: 'poltrona', c: 7, r: 4, dir: 1 }, { id: 'mappamondo', c: 9, r: 9, dir: 0 }
    ],
    spots: {
      book: { c: 5, r: 4, dir: 'b', act: 'idle' },
      chair: { c: 0, r: 8, dir: 'f', act: 'sit' }
    },
    playerStart: [4, 8]
  },
  piazzale: {
    name: 'Piazzale del Miraggio', size: [18, 15], floor: 'ciottoli', sides: { R: 'facciata', L: 'siepe' }, music: 'piazzale', unlock: null, outdoor: true, land: 'nebbia',
    windows: [{ wall: 'R', at: 2 }, { wall: 'R', at: 5 }, { wall: 'R', at: 11 }, { wall: 'R', at: 14 }],
    doors: [
      { wall: 'R', at: 8, to: 'atrio', spawn: [8, 1] },
      { wall: 'L', at: 10, to: 'giardino', spawn: [1, 10] },
      { wall: 'G', to: 'spiaggia', spawn: [10, 14] }
    ],
    props: [
      { id: 'fontana_grande', c: 7, r: 6, dir: 0 }, { id: 'panchina', c: 5, r: 6, dir: 1 }, { id: 'panchina', c: 12, r: 4, dir: 0 },
      { id: 'lampione', c: 4, r: 4, dir: 0 }, { id: 'lampione', c: 11, r: 4, dir: 0 }, { id: 'lampione', c: 4, r: 11, dir: 0 },
      { id: 'lampione', c: 12, r: 12, dir: 0 }, { id: 'cespuglio', c: 1, r: 0, dir: 0 }, { id: 'cespuglio', c: 4, r: 0, dir: 0 },
      { id: 'cespuglio', c: 6, r: 0, dir: 0 }, { id: 'cespuglio', c: 10, r: 0, dir: 0 }, { id: 'cespuglio', c: 13, r: 0, dir: 0 },
      { id: 'cespuglio', c: 16, r: 0, dir: 0 }, { id: 'aiuola', c: 2, r: 2, dir: 0 }, { id: 'aiuola', c: 3, r: 2, dir: 0 },
      { id: 'aiuola', c: 12, r: 2, dir: 0 }, { id: 'aiuola', c: 13, r: 2, dir: 0 }, { id: 'insegna', c: 13, r: 7, dir: 0 },
      { id: 'carretto', c: 12, r: 10, dir: 0 }, { id: 'ombrellone', c: 14, r: 10, dir: 0 }, { id: 'cancello', c: 17, r: 11, dir: 0 },
      { id: 'cartello', c: 12, r: 14, dir: 0 }, { id: 'albero', c: 0, r: 14, dir: 0 }, { id: 'albero', c: 17, r: 2, dir: 0 },
      { id: 'tavolino', c: 3, r: 8, dir: 0 }, { id: 'sedia', c: 3, r: 7, dir: 0 }, { id: 'aiuola', c: 0, r: 5, dir: 0 },
      { id: 'aiuola', c: 0, r: 6, dir: 0 }, { id: 'cespuglio', c: 6, r: 14, dir: 0 }
    ],
    spots: {
      bench: { c: 5, r: 6, dir: 'f', act: 'sit' },
      bench2: { c: 12, r: 4, dir: 'f', act: 'sit' },
      cart: { c: 12, r: 9, dir: 'f', act: 'serve' },
      hall: { c: 10, r: 10, dir: 'f', act: 'idle' }
    },
    playerStart: [8, 10]
  },
  spiaggia: {
    name: 'Spiaggia', size: [20, 15], floor: 'sabbia', sides: { R: 'dune', L: 'dune' }, music: 'spiaggia', unlock: null, outdoor: true, land: 'mare',
    water: { c0: 0, r0: 11, c1: 19, r1: 14, sea: true },
    deck: { c0: 9, r0: 10, c1: 10, r1: 14 },
    windows: [],
    doors: [
      { wall: 'L', at: 4, to: 'piscina', spawn: [1, 4] },
      { wall: 'R', at: 5, to: 'piazzale', spawn: [5, 1] },
      { wall: 'G', to: 'faro', spawn: [19, 6] }
    ],
    props: [
      { id: 'lettino', c: 2, r: 6, dir: 0 }, { id: 'ombrellone', c: 3, r: 6, dir: 0 }, { id: 'lettino', c: 4, r: 6, dir: 0 },
      { id: 'lettino', c: 6, r: 6, dir: 0 }, { id: 'ombrellone', c: 7, r: 6, dir: 0 }, { id: 'lettino', c: 8, r: 6, dir: 0 },
      { id: 'lettino', c: 13, r: 4, dir: 0 }, { id: 'ombrellone', c: 14, r: 4, dir: 0 }, { id: 'lettino', c: 15, r: 4, dir: 0 },
      { id: 'torretta', c: 11, r: 8, dir: 0 }, { id: 'palma', c: 0, r: 0, dir: 0 }, { id: 'palma', c: 2, r: 1, dir: 0 },
      { id: 'palma', c: 9, r: 1, dir: 0 }, { id: 'palma', c: 13, r: 0, dir: 0 }, { id: 'palma', c: 18, r: 1, dir: 0 },
      { id: 'barca', c: 15, r: 8, dir: 0 }, { id: 'scoglio', c: 0, r: 10, dir: 0 }, { id: 'scoglio', c: 19, r: 10, dir: 0 },
      { id: 'scoglio', c: 18, r: 10, dir: 0 }, { id: 'scoglio', c: 0, r: 9, dir: 0 }, { id: 'falo', c: 13, r: 8, dir: 0 },
      { id: 'castello', c: 6, r: 9, dir: 0 }, { id: 'asciugamano', c: 16, r: 5, dir: 0 }, { id: 'salvagente', c: 8, r: 9, dir: 0 },
      { id: 'cartello', c: 18, r: 7, dir: 0 }, { id: 'cespuglio', c: 7, r: 0, dir: 0 }, { id: 'cespuglio', c: 11, r: 0, dir: 0 },
      { id: 'cespuglio', c: 0, r: 2, dir: 0 }, { id: 'scoglio', c: 19, r: 2, dir: 0 }
    ],
    spots: {
      shore: { c: 7, r: 10, dir: 'f', act: 'idle' },
      tower: { c: 12, r: 8, dir: 'f', act: 'idle' },
      lounger: { c: 4, r: 6, dir: 'f', act: 'sit' },
      lounger2: { c: 13, r: 4, dir: 'f', act: 'sit' },
      pier: { c: 10, r: 13, dir: 'f', act: 'idle' }
    },
    playerStart: [5, 4]
  },
  faro: {
    name: 'Scogliera del Faro', size: [15, 14], floor: 'scogliera', sides: {}, music: 'faro', unlock: null, outdoor: true, land: 'isola',
    paths: [[0, 8, 11, 8], [7, 5, 7, 8]],
    windows: [],
    doors: [
      { wall: 'G', to: 'spiaggia', spawn: [0, 8] }
    ],
    props: [
      { id: 'faro', c: 6, r: 2, dir: 0 }, { id: 'panchina', c: 10, r: 3, dir: 0 }, { id: 'scoglio', c: 0, r: 0, dir: 0 },
      { id: 'scoglio', c: 1, r: 0, dir: 0 }, { id: 'scoglio', c: 14, r: 0, dir: 0 }, { id: 'scoglio', c: 13, r: 1, dir: 0 },
      { id: 'scoglio', c: 0, r: 13, dir: 0 }, { id: 'scoglio', c: 14, r: 13, dir: 0 }, { id: 'scoglio', c: 12, r: 12, dir: 0 },
      { id: 'scoglio', c: 1, r: 12, dir: 0 }, { id: 'cespuglio', c: 3, r: 2, dir: 0 }, { id: 'cespuglio', c: 4, r: 1, dir: 0 },
      { id: 'cespuglio', c: 11, r: 10, dir: 0 }, { id: 'cespuglio', c: 3, r: 11, dir: 0 }, { id: 'cespuglio', c: 2, r: 5, dir: 0 },
      { id: 'lampione', c: 4, r: 7, dir: 0 }, { id: 'lampione', c: 10, r: 7, dir: 0 }, { id: 'salvagente', c: 9, r: 5, dir: 0 },
      { id: 'staccionata', c: 4, r: 13, dir: 0 }, { id: 'staccionata', c: 6, r: 13, dir: 0 }, { id: 'staccionata', c: 8, r: 13, dir: 0 },
      { id: 'staccionata', c: 14, r: 5, dir: 1 }, { id: 'staccionata', c: 14, r: 7, dir: 1 }, { id: 'cartello', c: 1, r: 7, dir: 0 }
    ],
    spots: {
      rocks: { c: 11, r: 6, dir: 'f', act: 'idle' },
      bench: { c: 10, r: 3, dir: 'f', act: 'sit' },
      rail: { c: 12, r: 8, dir: 'f', act: 'idle' }
    },
    playerStart: [2, 9]
  }
};

export const ROOM_ORDER = ['atrio', 'bar', 'cucina', 'sala_giochi', 'discoteca', 'terrazza', 'piscina', 'giardino', 'piazzale', 'spiaggia', 'faro', 'camera', 'registro'];

/* Mappa (diario): posizione schematica di ogni luogo sulla piantina dell'hotel. */
export const MAP_LAYOUT = {
  terrazza: [0, 0], sala_giochi: [1, 0], discoteca: [2, 0],
  cucina: [0, 1], bar: [1, 1], registro: [2, 1],
  camera: [0, 2], atrio: [1, 2], piscina: [2, 2],
  giardino: [0, 3], piazzale: [1, 3], spiaggia: [2, 3],
  faro: [2, 4]
};

/* Caselle d'acqua dove si nuota (la passerella no) e caselle dove non si cammina (laghetto). */
const inRect = (w, c, r) => !!w && c >= w.c0 && c <= w.c1 && r >= w.r0 && r <= w.r1;
export function isSwim(room, c, r) { return inRect(room.water, c, r) && !inRect(room.deck, c, r); }
export function isPond(room, c, r) { return inRect(room.pond, c, r); }
/* Caselle bloccate (chiave r * colonne + c) da mobili e laghetto. */
export function blockedTiles(room, props = room.props) {
  const set = new Set();
  const cols = room.size[0];
  for (const p of props) if (PROPS[p.id] && PROPS[p.id].solid) for (const [c, r] of footprint(p)) set.add(r * cols + c);
  if (room.pond) for (let c = room.pond.c0; c <= room.pond.c1; c++) for (let r = room.pond.r0; r <= room.pond.r1; r++) set.add(r * cols + c);
  return set;
}

/* Caselle occupate da un oggetto (impronta ruotata da dir). */
export function footprint(p) {
  const def = PROPS[p.id] || { foot: [1, 1] };
  const [fc, fr] = p.dir === 1 ? [def.foot[1], def.foot[0]] : def.foot;
  const out = [];
  for (let i = 0; i < fc; i++) for (let j = 0; j < fr; j++) out.push([p.c + i, p.r + j]);
  return out;
}
