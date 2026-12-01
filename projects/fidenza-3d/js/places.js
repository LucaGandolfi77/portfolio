/**
 * Words for the places marked in the Blender scene (empties named poi_<id>).
 * `y` lifts the pin above the roof; `main` places stay labelled from afar;
 * `from` is the compass bearing (0 = north, 90 = east) the camera looks from
 * when flying there, so façades are seen from the front.
 */
export const CATEGORY = {
  church: { label: 'Chiesa', icon: '⛪' },
  square: { label: 'Piazza', icon: '◻️' },
  monument: { label: 'Monumento', icon: '🏛️' },
  theatre: { label: 'Teatro', icon: '🎭' },
  civic: { label: 'Edificio pubblico', icon: '🏛️' },
  museum: { label: 'Museo', icon: '🖼️' },
  station: { label: 'Stazione', icon: '🚉' },
  nature: { label: 'Natura', icon: '🌿' },
  park: { label: 'Parco', icon: '🌳' },
  service: { label: 'Servizi', icon: '➕' },
};

export const PLACES = {
  duomo: {
    y: 34, main: true, from: 255,
    text: 'La cattedrale romanica dedicata a San Donnino, il martire da cui la città prese il nome di Borgo San Donnino. La facciata, con i portali e le sculture della scuola di Benedetto Antelami, è una tappa storica della Via Francigena.',
  },
  'piazza-duomo': { y: 4, text: 'La piazza davanti alla facciata del Duomo, dove arrivavano i pellegrini della Via Francigena.' },
  porta: {
    y: 22, main: true, from: 320,
    text: 'L’ultima porta rimasta delle mura medievali. La torre in mattoni con i merli segna ancora uno degli ingressi al centro storico.',
  },
  ponte: { y: 4, text: 'I resti del ponte romano che attraversava lo Stirone, a pochi passi dalla Porta di San Donnino.' },
  teatro: {
    y: 24, main: true, from: 70,
    text: 'Il teatro della città, intitolato a Girolamo Magnani, scenografo nato a Borgo San Donnino nell’Ottocento.',
  },
  comunale: {
    y: 22, main: true,
    text: 'Il Palazzo Comunale, sede del Comune, affacciato su Piazza Garibaldi nel cuore del centro storico.',
  },
  granmadre: { y: 30, main: true, text: 'Il Santuario della Gran Madre di Dio, uno dei luoghi di culto più grandi della città.' },
  sanpietro: { y: 20, text: 'Una delle chiese del centro storico, a sud del Duomo.' },
  musini: { y: 14, text: 'Il museo dedicato al Risorgimento e a Luigi Musini, garibaldino nato a Borgo San Donnino.' },
  stazione: { y: 20, main: true, text: 'La stazione sulla linea Milano–Bologna, nodo anche per Salsomaggiore, Cremona e Fornovo.' },
  stirone: { y: 6, main: true, text: 'Il torrente a ovest della città, che dà il nome al Parco regionale dello Stirone e del Piacenziano.' },
  obelisco: { y: 14, text: 'L’obelisco nella zona di Piazza Garibaldi.' },
  'piazza-garibaldi': { y: 4, main: true, text: 'La piazza principale, con il Palazzo Comunale: il salotto della città.' },
  'piazza-verdi': { y: 4, text: 'La piazza dedicata a Giuseppe Verdi, vicino al Teatro Magnani.' },
  'piazza-matteotti': { y: 4, text: 'Una delle piazze del centro, a sud di Piazza Garibaldi.' },
  'piazza-repubblica': { y: 4, text: 'La piazza davanti alla stazione.' },
  'chiesa-santa-maria': { y: 20, text: 'La chiesa di Santa Maria Annunziata, nel centro storico.' },
  'chiesa-san-paolo': { y: 18, text: 'La chiesa di San Paolo, nei quartieri a sud-ovest.' },
  'chiesa-sant-antonio': { y: 14, text: 'La chiesa di Sant’Antonio Abate, a ovest del centro.' },
  'parco-vittorio-veneto': { y: 8, main: true, text: 'Il Parco Vittorio Veneto, il verde a sud del centro.' },
  'parco-della-pace': { y: 8, text: 'Il Parco della Pace, nei quartieri a sud-est.' },
  'farmacia-cavour': { y: 12, text: 'Una farmacia nel centro storico.' },
};

/** Duplicates in the data: same spot as another place. */
export const HIDDEN = new Set(['comune-uffici']);
