import type { Localized } from './types';

/**
 * Original bars around Piazza Garibaldi. Unlike the OSM bars in
 * `content/shops.json` these are fictional, so they live here as plain data:
 * exterior door, façade anchor, interior palette, staff, tasting and stamp.
 * `facade` is a point on the real building outline; the door stands 2.3 m
 * in front of it along `front` (the same convention as Caffè Nuovo).
 */
export interface SquareBar {
  id: 'dolcevita' | 'lastrega' | 'obelisco' | 'meridiana';
  name: Localized;
  address: Localized;
  facade: { x: number; z: number };
  front: { x: number; z: number };
  roomX: number;
  awning: number;
  floor: number;
  wall: number;
  ceiling: number;
  staff: { name: string; special: 'espresso' | 'cappuccino' | 'macchiato' | 'tea' | 'cioccolata' | 'aperitivo' };
  look: 'bright' | 'dark';
  open: [number, number];
  place: Localized;
  order: Localized;
  flavor: Localized;
  tip: Localized;
  stamp: Localized;
}

const DOOR_DEPTH = 2.3;
const r1 = (n: number) => Math.round(n * 10) / 10;
export const squareBarDoor = (bar: SquareBar) => ({
  x: r1(bar.facade.x + bar.front.x * DOOR_DEPTH),
  z: r1(bar.facade.z + bar.front.z * DOOR_DEPTH)
});

export const SQUARE_BARS: SquareBar[] = [
  {
    id: 'dolcevita',
    name: { it: 'Dolce Vita', en: 'Dolce Vita' },
    address: { it: 'Piazza Garibaldi, lato est', en: 'Piazza Garibaldi, east side' },
    facade: { x: 4.2, z: 31.9 }, front: { x: -0.894, z: -0.447 },
    roomX: 6200, awning: 0xf2b6c0, floor: 0xd9b99a, wall: 0xf6dfd0, ceiling: 0xfff3e2,
    staff: { name: 'Gioia', special: 'cioccolata' }, look: 'bright', open: [7, 23],
    place: { it: 'La sala rosa del dopocena, tra bomboniere, ventagli e un jukebox sempre acceso.',
      en: 'The pink after-dinner parlour with sweet jars, paper fans and a jukebox that never rests.' },
    order: { it: 'Ordina una cioccolata con panna', en: 'Order a hot chocolate with cream' },
    flavor: { it: 'Cioccolata densa e un biscotto allo zenzero', en: 'Thick chocolate and a ginger biscuit' },
    tip: { it: 'Gioia sussurra: «Dal nostro dehors vedi l’Obelisco prendere il sole all’ultimo minuto.»',
      en: 'Gioia whispers: “From our terrace you can watch the Obelisk catch the last of the sun.”' },
    stamp: { it: 'Un dolce a fine giornata sul lato est di Piazza Garibaldi.',
      en: 'A sweet end to the day on the east side of Piazza Garibaldi.' }
  },
  {
    id: 'lastrega',
    name: { it: 'La Strega', en: 'La Strega' },
    address: { it: 'Angolo sud-est di Piazza Garibaldi', en: 'South-east corner of Piazza Garibaldi' },
    facade: { x: -2.0, z: 44.7 }, front: { x: -0.903, z: -0.43 },
    roomX: 6300, awning: 0x5c3a6b, floor: 0x3e2d36, wall: 0x4a5a4d, ceiling: 0x6b5a62,
    staff: { name: 'Morgana', special: 'tea' }, look: 'dark', open: [16, 24],
    place: { it: 'Il bar delle erbe e delle storie di paese: lanterne verdi, scope appese e infusi in barattolo.',
      en: 'The bar of herbs and village tales: green lanterns, hanging brooms and infusions in jars.' },
    order: { it: 'Ordina l’infuso della casa', en: 'Order the house infusion' },
    flavor: { it: 'Melissa, miele e una foglia di salvia', en: 'Lemon balm, honey and a sage leaf' },
    tip: { it: 'Morgana ride piano: «Si dice che la sera il gatto nero porti fortuna, ma solo a chi lascia la mancia.»',
      en: 'Morgana laughs softly: “They say the black cat brings luck at dusk, but only to those who tip.”' },
    stamp: { it: 'Un infuso di erbe nella casa della Strega, all’ombra del Palazzo Comunale.',
      en: 'An herbal infusion in the Witch’s house, in the shadow of the Town Hall.' }
  },
  {
    id: 'obelisco',
    name: { it: 'Caffè dell’Obelisco', en: 'Caffè dell’Obelisco' },
    address: { it: 'Piazza Garibaldi, portico nord-ovest', en: 'Piazza Garibaldi, north-west arcade' },
    facade: { x: -30.4, z: 14.7 }, front: { x: 0.915, z: 0.403 },
    roomX: 6400, awning: 0xc9d8c0, floor: 0xcdbb9c, wall: 0xe8dcc0, ceiling: 0xf6ecd6,
    staff: { name: 'Ettore', special: 'espresso' }, look: 'bright', open: [6, 21],
    place: { it: 'Il caffè dei giornali e dei tavolini al sole, con la vista migliore sull’Obelisco.',
      en: 'The café of newspapers and sunny tables with the best view of the Obelisk.' },
    order: { it: 'Ordina un espresso al banco', en: 'Order an espresso at the counter' },
    flavor: { it: 'Espresso corto e un bicchiere d’acqua fresca', en: 'A short espresso and a glass of cold water' },
    tip: { it: 'Ettore indica la piazza: «Chi vuole capire Fidenza si siede qui e guarda passare la gente.»',
      en: 'Ettore points at the square: “If you want to understand Fidenza, sit here and watch people go by.”' },
    stamp: { it: 'Un espresso al banco con l’Obelisco di fronte.', en: 'An espresso at the counter facing the Obelisk.' }
  },
  {
    id: 'meridiana',
    name: { it: 'Bar Meridiana', en: 'Bar Meridiana' },
    address: { it: 'Piazza Garibaldi, portico sud-ovest', en: 'Piazza Garibaldi, south-west arcade' },
    facade: { x: -39.7, z: 35.7 }, front: { x: 0.915, z: 0.403 },
    roomX: 6500, awning: 0xe6c27a, floor: 0xb9976f, wall: 0xe9d3a8, ceiling: 0xf7ecd0,
    staff: { name: 'Lia', special: 'macchiato' }, look: 'bright', open: [7, 20],
    place: { it: 'Il bar della meridiana: l’ora giusta si legge sulla parete, il macchiato è sempre perfetto.',
      en: 'The sundial bar: the hour is read off the wall and the macchiato is always right.' },
    order: { it: 'Ordina un macchiato', en: 'Order a macchiato' },
    flavor: { it: 'Caffè con una nuvola di latte caldo', en: 'Coffee with a cloud of warm milk' },
    tip: { it: 'Lia batte sul vetro: «La meridiana segna sempre l’ora del caffè. Provare per credere.»',
      en: 'Lia taps the glass: “The sundial always shows coffee time. See for yourself.”' },
    stamp: { it: 'Un macchiato sotto la meridiana, sul lato sud-ovest della piazza.',
      en: 'A macchiato under the sundial on the south-west side of the square.' }
  }
];

export const SQUARE_BAR_BY_ID = new Map(SQUARE_BARS.map((bar) => [bar.id, bar]));
