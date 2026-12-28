/**
 * The lagoon: one height field, three water levels.
 * Axes: x east, z south, y up, metres. Everything that depends on water
 * (walking, boating, gathering, routes) is a function of (cell, level).
 */
import { noise2 } from './rng.js';

export const HALF = 96;                 // the playable square is 192 x 192 m; the first lagoon was the middle 96, the second the middle 144
export const N = HALF * 2;              // navigation cells, 1 m
export const LEVEL_Y = [-1.4, 0, 0.9];  // low, half, high
export const WADE = 0.45;               // deeper than this you are in your boat
export const STEP = 0.95;               // tallest step between two cells

/** Land masses: ellipse, top height, width of the slope around it. */
export const LANDS = [
  { id: 'paese', x: 0, z: -4, rx: 15, rz: 10.5, h: 1.5, slope: 5 },
  { id: 'chiusa', x: -17, z: -25, rx: 9.5, rz: 7, h: 1.6, slope: 4.5 },
  { id: 'forno', x: 31, z: 22, rx: 7, rz: 6, h: 1.5, slope: 4.5 },
  { id: 'nives', x: -33, z: 33, rx: 5.5, rz: 5, h: 1.6, slope: 3.5 },
  { id: 'saline', x: 28, z: -9, rx: 12, rz: 9.5, h: -0.22, slope: 3 },
  { id: 'canneto', x: -29, z: 1, rx: 10, rz: 13, h: 0.02, slope: 4 },
  { id: 'barena', x: 1, z: 29, rx: 17, rz: 10, h: 0.24, slope: 4 },
  // the outer lagoon, added around the first one without moving it
  { id: 'faro', x: 52, z: -53, rx: 9, rz: 7.5, h: 1.7, slope: 5 },
  { id: 'lido', x: 25, z: -56, rx: 21, rz: 5.5, h: 0.42, slope: 6 },
  { id: 'convento', x: -57, z: -17, rx: 9, rz: 9.5, h: 1.7, slope: 4.5 },
  { id: 'aironi', x: -58, z: 22, rx: 7.5, rz: 9, h: 1.35, slope: 5 },
  { id: 'squero', x: 3, z: 59, rx: 11, rz: 6.5, h: 1.5, slope: 4.5 },
  { id: 'valle', x: 47, z: 54, rx: 10, rz: 8, h: 0.1, slope: 4 },
  { id: 'valle', x: 37, z: 49.4, rx: 2.4, rz: 2.4, h: 0.75, slope: 3.4 }, // the step up to the fishing walkway
  { id: 'borgo', x: 58, z: 14, rx: 10.5, rz: 13, h: -1.02, slope: 3 },
  // the far ring, added around the others without moving them
  { id: 'mulino', x: 82, z: -21, rx: 8.5, rz: 8, h: 1.6, slope: 5 },
  { id: 'teatro', x: -83, z: -14, rx: 7.5, rz: 7.5, h: 1.5, slope: 5 },
  { id: 'bosco', x: -79, z: 50, rx: 12, rz: 13, h: -0.18, slope: 4 },
  { id: 'bosco', x: -71, z: 43.6, rx: 2.4, rz: 2.4, h: 0.72, slope: 3.4 }, // the step up to the tree walkway
  { id: 'nuvole', x: -50, z: -76, rx: 8.5, rz: 7.5, h: 2.2, slope: 8 },
  { id: 'vapori', x: 80, z: 79, rx: 10.5, rz: 9, h: 1.4, slope: 5 }
];
const DRY = ['paese', 'chiusa', 'forno', 'nives', 'faro', 'convento', 'aironi', 'squero', 'mulino', 'teatro', 'nuvole', 'vapori'];
/** Channels that keep water at every level. */
const CANALS = [
  [[-72, 2], [-56, 1.5], [-48, -13], [-30, -15], [-18, -13.5], [-19, -2], [-16, 10], [-19, 24], [-17, 48], [-15, 72]],
  [[-16, 13], [0, 14.5], [16, 11], [21, 2], [20, -16], [14, -26], [16, -48]],
  [[16, 11], [21, 22], [20, 34], [28, 48], [30, 72]],
  [[72, -5], [45, 0], [44.5, 24], [36, 42], [28, 48]],
  [[-56, 1.5], [-46, 10], [-47, 48], [-17, 48]],
  [[-72, 2], [-84, 1.4], [-96, 5]], [[-15, 72], [-13, 96]], [[30, 72], [33, 84], [33, 96]], [[33, 84], [56, 87], [69, 71]], [[72, -5], [96, -7]]
];
/** The stone dam that holds the lagoon back from the sea; boats go through a small lock. */
export const DAM = { z: -33.2, half: 1.5, gate: 15, gw: 2.4 };
/** Boardwalks on posts: always dry. [x0, z0, x1, z1, half width] */
export const DECKS = [
  { id: 'nord', a: [-9, -11], b: [-14, -19.5], w: 1.05 },
  { id: 'molo', a: [4, 4], b: [4, 11.5], w: 1.3 },
  { id: 'est', a: [13, -5], b: [19.6, -6.6], w: 1.05 },
  { id: 'forno', a: [24.5, 21], b: [27, 21.4], w: 1.1 },
  { id: 'faro', a: [47, -46], b: [48.6, -49.4], w: 1.1 },
  { id: 'convento', a: [-46.4, -14], b: [-51, -15.2], w: 1.1 },
  { id: 'squero', a: [5, 49.6], b: [5, 54.4], w: 1.2 },
  { id: 'valle1', a: [38, 50], b: [50, 53], w: 1.15 },
  { id: 'valle2', a: [50, 53], b: [51, 60.5], w: 1.15 },
  { id: 'mulino', a: [71.6, -16.6], b: [76.6, -18.4], w: 1.1 },
  { id: 'teatro', a: [-82.6, -7.6], b: [-82.6, -2.4], w: 1.3 },
  { id: 'bosco1', a: [-71.4, 44], b: [-80, 48.4], w: 1.15 },
  { id: 'bosco2', a: [-80, 48.4], b: [-82, 56.4], w: 1.15 },
  { id: 'nuvole', a: [-43.4, -67], b: [-45.6, -70.6], w: 1.1 },
  { id: 'vapori', a: [69.6, 73], b: [74, 75.4], w: 1.2 }
];
export const DECK_Y = 1.32;

/** Places people and the story refer to. */
export const PLACES = {
  piazza: [0, -3], lavagna: [-2.6, -5.2], pozzo: [2, -0.6], molo: [4, 10.2], moloAlto: [4, 5],
  casa: [-21, -24.2], ruota: [-13.6, -26.6], giardino: [-17, -21.5],
  ide: [7.2, 2.2], posta: [9.2, -6.2], mirta: [-7.4, -2.4], olmo: [5.6, 0.6], bruna: [18.4, -6.4],
  saline: [27, -8], salineNord: [30, -13], canneto: [-24, 2], cannetoSud: [-27, 10],
  barena: [-3, 26], barenaEst: [9, 28], forno: [30, 23.4], fornoRiva: [27.5, 24.5], nives: [-32.4, 34.6],
  relitto: [11, 18.5], gradini: [-9, 13.4], orto: [-10.6, 1], tavolo: [-5, -0.4],
  faro: [50.4, -50.6], faroCasa: [47.4, -52.6], lido: [24, -56], arnie: [-52.6, -20], chiostro: [-57, -14.6], convento: [-53.4, -13.4],
  aironi: [-56.6, 25], squero: [0.4, 60], squeroRiva: [5, 55.2], valle: [49.6, 53], borgo: [57, 15], borgoTorre: [57.6, 8.4], borgoFonte: [58.4, 18.6],
  mulino: [80.4, -18.4], mulinoRiva: [77.8, -20.8], mulinoOrto: [83.6, -16.4], teatro: [-81.6, -11.6], teatroPalco: [-82.6, -4], teatroPanche: [-79.6, -15.6],
  bosco: [-79.4, 48.2], boscoCapanna: [-81.4, 54.6], boscoRadura: [-75.4, 52.4], nuvole: [-48.4, -74.4], nuvoleCima: [-46.4, -78], nuvolePorta: [-51.6, -75.6], vapori: [77, 77], vaporiBordo: [81.2, 79.6], vaporiPorta: [84, 78.8]
};
/** Landing stages where the mail boat puts in: visit one to know it. */
export const DOCKS = [ // x, z where one stands; px, pz the post with the pennant
  { id: 'paese', x: 5.9, z: 4.6, px: 5.8, pz: 5.8 }, { id: 'chiusa', x: -12.4, z: -21.4, px: -11.6, pz: -20.4 }, { id: 'forno', x: 26.6, z: 23, px: 25.6, pz: 23.4 }, { id: 'faro', x: 46.6, z: -49.6, px: 46, pz: -48.4 },
  { id: 'convento', x: -50.6, z: -13, px: -49.6, pz: -12.6 }, { id: 'squero', x: 7.2, z: 54.6, px: 7.4, pz: 53.4 }, { id: 'valle', x: 40, z: 51.6, px: 41, pz: 52.4 },
  { id: 'mulino', x: 74.6, z: -17.6, px: 73.6, pz: -18.4 }, { id: 'teatro', x: -81.6, z: -6.6, px: -81, pz: -5.6 }, { id: 'bosco', x: -73.4, z: 45, px: -73.4, pz: 46.4 },
  { id: 'nuvole', x: -45, z: -69.6, px: -43.4, pz: -69.2 }, { id: 'vapori', x: 72, z: 74.4, px: 71.4, pz: 75.6 }
];
/** Small things standing about: [model, x, z, turn, scale]. Each one takes the cell it stands on. */
export const PROPS = [
  ['lampione', 2.2, 3.4, 0.2], ['lampione', -9.8, -6.4, 0], ['lampione', 5.8, -5.4, 3.1], ['barili', 11.5, -9.4, 1.2], ['casse', 1.6, 4.9, 0.4], ['nasse', 0.3, 5.4, 1], ['remiera', 13.2, 0.8, 1.2], ['panni', -8.8, 3.5, 0.25],
  ['cespuglio', -13.4, -6, 1], ['cespuglio', 11.9, -11.6, 2, 1.1], ['cespuglio', 4.2, -12.6, 3], ['cespuglio', -5.4, -10.4, 4, 1.1], ['cespuglio', 12.6, -2, 5], ['cespuglio', -3.4, 5.2, 0.6, 0.9],
  ['barili', -24.4, -26.4, 2.6], ['cespuglio', -24.8, -28.8, 1, 1.2], ['cespuglio', -9.6, -24.2, 2], ['cespuglio', -20, -19.6, 3, 0.9],
  ['casse', 29, 19.2, 0.5], ['barili', 35.6, 21.8, 1.4], ['cespuglio', 28.6, 26.2, 1], ['cespuglio', 36, 25.6, 2, 1.1], ['remiera', -30.6, 31.8, 1.3], ['cespuglio', -36.6, 33.6, 1],
  ['barili', 57.2, -55, 2], ['nasse', 50.6, -56, 0.4], ['cespuglio', 44.8, -54, 1], ['cespuglio', 57.8, -51.6, 2, 1.1], ['lampione', 49.6, -52.8, 0.4],
  ['cipresso', -63.4, -14.4], ['cipresso', -61.6, -11.2, 2, 0.9], ['cipresso', -51.4, -10.8, 1, 0.95], ['cipresso', -57.4, -26, 3, 1.05], ['cespuglio', -58.4, -9.4, 1], ['cespuglio', -50.4, -16.8, 2], ['casse', -53.6, -25.6, 0.3],
  ['cespuglio', -62.8, 22.6, 1, 1.1], ['cespuglio', -55, 21.4, 2], ['cespuglio', -58.4, 27.6, 4],
  ['barili', 3, 63, 0.4], ['casse', 11.6, 60, 0.9], ['remiera', 10.4, 57.4, 0.1], ['panni', -7.8, 60.6, 0.2], ['lampione', 2.6, 55.6, 0], ['cespuglio', 0, 63.4, 1], ['cespuglio', -8.4, 57, 2],
  ['nasse', 47.2, 53.8, 2],
  ['barili', 79.6, -24.6, 1], ['casse', 81.2, -26, 0.4], ['cespuglio', 87.4, -17.4, 1, 1.1], ['cespuglio', 76.4, -23.4, 2], ['sacchi', 81.6, -20.4, 0.3], ['sacchi', 86.6, -18.6, 1.4], ['lampione', 78.6, -16.6, 0.4],
  ['panni', -87.4, -11.4, 0.3], ['casse', -79.4, -18.4, 0.4], ['cespuglio', -77.6, -12, 1], ['cespuglio', -88.6, -15, 2, 1.1], ['cespuglio', -83.6, -20, 3], ['lampione', -80.4, -9.4, 0], ['pancaccia', -81.4, -14.6, 3.1], ['pancaccia', -83.8, -14.4, 3.2],
  ['ontano', -74.6, 41.6, 0, 1.1], ['ontano', -78.4, 44, 1, 0.95], ['ontano', -84, 43, 2, 1.15], ['ontano', -87.6, 47, 3], ['ontano', -84.4, 50.4, 4, 1.05], ['ontano', -76.4, 49.6, 5, 1.1], ['ontano', -72, 50, 0.6, 0.95], ['ontano', -70.6, 55, 1.6, 1.05], ['ontano', -77.4, 57, 2.6, 1.15], ['ontano', -87.4, 55.6, 3.6, 0.95], ['ontano', -79.4, 61, 4.6, 1.1], ['ontano', -74, 60, 5.6], ['ontano', -84, 61.6, 0.3, 1.05], ['ontano', -89, 51.4, 1.3, 1.1],
  ['maniche', -44.6, -75.2, 0.4], ['maniche', -55.4, -73.4, 1.4], ['cespuglio', -54.6, -80.6, 1], ['cespuglio', -45.4, -80.4, 2, 0.9], ['casse', -48.4, -80.6, 0.5], ['barili', -55.6, -77, 1],
  ['cespuglio', 73.4, 79.4, 1, 1.1], ['cespuglio', 88, 80.4, 2], ['cespuglio', 86.4, 85, 3, 1.1], ['lampione', 75.6, 78.4, 0.3], ['panni', 88, 77.4, 1.2], ['barili', 80, 73.4, 1], ['cipresso', 74.6, 84, 0], ['cipresso', 90, 78, 2, 0.95], ['cespuglio', 81, 87, 1, 1.05]
];
/** Buildings and big fixed props: circle or box blockers. */
export const BUILDINGS = [
  { id: 'casa', x: -21, z: -27.6, w: 5.2, d: 4.2, r: 0 },
  { id: 'chiusa', x: -13.4, z: -29.6, w: 6.4, d: 2.6, r: 0 },
  { id: 'ide', x: 9.6, z: 0.6, w: 4, d: 3.6, r: -0.35 },
  { id: 'posta', x: 8.6, z: -9.6, w: 4.4, d: 3.8, r: 0 },
  { id: 'mirta', x: -10.6, z: -3, w: 3.6, d: 4.2, r: 0.3 },
  { id: 'bruna', x: 1.2, z: -10.6, w: 4.2, d: 3.6, r: 0 },
  { id: 'forno', x: 32.4, z: 20, w: 4.6, d: 4.4, r: 0 },
  { id: 'nives', x: -33.8, z: 31.4, w: 3.8, d: 3.4, r: 0.2 },
  { id: 'relitto', x: 12.6, z: 20.8, w: 7, d: 2.4, r: 0.5 },
  { id: 'pozzo', x: 3.6, z: -2.4, w: 1.6, d: 1.6, r: 0 },
  { id: 'lavagna', x: -2.6, z: -6.4, w: 2, d: 0.6, r: 0 },
  { id: 'faro', x: 54, z: -54.4, w: 4.2, d: 4.2, r: 0 },
  { id: 'farocasa', x: 47.6, z: -55.6, w: 4, d: 3.2, r: 0.15 },
  { id: 'chiesa', x: -61, z: -20.4, w: 5, d: 7.4, r: 0 },
  { id: 'portico', x: -55.4, z: -23.6, w: 6.2, d: 2.2, r: 0 },
  { id: 'capanno', x: -60.6, z: 20, w: 2.6, d: 2.6, r: 0.4 },
  { id: 'cantiere', x: 7.6, z: 61.2, w: 6.4, d: 4.6, r: 0 },
  { id: 'scafo', x: -4.4, z: 57.4, w: 2.6, d: 6.4, r: 0.12 },
  { id: 'casone', x: 53.6, z: 54.4, w: 3.8, d: 3.2, r: 0.1 },
  { id: 'torre', x: 57.6, z: 4.6, w: 3.4, d: 3.4, r: 0 },
  { id: 'rovina1', x: 51.6, z: 10.6, w: 4.6, d: 3.8, r: 0.2 },
  { id: 'rovina2', x: 63.8, z: 11.4, w: 4.2, d: 3.8, r: -0.25 },
  { id: 'rovina3', x: 52, z: 20.4, w: 4.4, d: 3.6, r: -0.1 },
  { id: 'rovina4', x: 64, z: 21, w: 4.6, d: 3.6, r: 0.15 },
  { id: 'fonte', x: 58.4, z: 20.6, w: 1.8, d: 1.8, r: 0 },
  { id: 'burcio1', x: -30, z: 57, w: 7.4, d: 2.6, r: 0.7 },
  { id: 'burcio2', x: 44, z: -22, w: 7.4, d: 2.6, r: -0.4 },
  { id: 'mulino', x: 85, z: -23, w: 6.6, d: 5.4, r: 0 },
  { id: 'baracca', x: -86, z: -16.8, w: 4.2, d: 3.4, r: 0.25 },
  { id: 'palco', x: -82.6, z: 1.2, w: 9, d: 5.6, r: 0 },
  { id: 'palafitta', x: -83.6, z: 58.4, w: 4, d: 3.6, r: 0.1 },
  { id: 'osservatorio', x: -51.6, z: -79, w: 4.6, d: 4.6, r: 0 },
  { id: 'terme', x: 84, z: 75.4, w: 6.6, d: 4.4, r: 0 },
  { id: 'vasca1', x: 78, z: 81.8, w: 3.8, d: 3.8, r: 0 },
  { id: 'vasca2', x: 84, z: 82.6, w: 3.2, d: 3.2, r: 0 },
  { id: 'burcio3', x: 58, z: -76, w: 7.4, d: 2.6, r: 0.9 }
];
/** Mooring posts, some with old nets hanging where only a high boat reaches. */
export const BRICOLE = [
  [16, 13], [21, 4], [-16, 8], [-19, 20], [-17.5, 33], [22, 27], [-1, 15.4], [20, -18], [-19, -8], [24, 36], [-24, 25], [6, 40],
  [-46, 3], [-48, 34], [-46, 50], [45, 6], [44, 28], [30, 58], [-13, 60], [38, -42], [12, -40], [64, -30], [-60, 40], [66, 34],
  [70, -12], [88, -8], [-70, 5], [-90, 7], [-66, 48], [-68, 62], [-38, -66], [-40, -48], [66, 68], [60, 84], [36, 78], [-18, 80], [90, 30], [84, 46], [-86, 28], [-40, 82], [6, 86], [78, -62], [30, -82], [-84, -48]
];
/** Ring of soft mud: a boat passes over it only when the water is high. */
export const MUD = { x: -33, z: 33, r0: 8.4, r1: 12.4, h: -0.12 };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const segDist = (x, z, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
};

const BEDS = CANALS.flatMap((c) => c.slice(1).map((b, i) => ({ a: c[i], b, x0: Math.min(c[i][0], b[0]) - 6, x1: Math.max(c[i][0], b[0]) + 6, z0: Math.min(c[i][1], b[1]) - 6, z1: Math.max(c[i][1], b[1]) + 6 })));
function rawHeight(x, z) {
  const wob = (noise2(x * 0.16 + 7, z * 0.16 + 3) - 0.5);
  let h = -0.95 + wob * 0.34 + (noise2(x * 0.5, z * 0.5) - 0.5) * 0.12;
  // open sea beyond the sluice and at the rim
  const rim = Math.max(Math.abs(x), Math.abs(z)) - (HALF - 5);
  if (rim > 0) h -= rim * 0.35;
  h -= smooth(-30, -36, z) * 1.5;
  let canal = 99;
  for (const c of BEDS) if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) canal = Math.min(canal, segDist(x, z, c.a, c.b));
  canal += wob * 1.4;
  h -= smooth(4.4, 1.6, canal) * 1.55;
  for (const l of LANDS) {
    const far = l.slope + 3; if (Math.abs(x - l.x) > l.rx * (1 + far / Math.min(l.rx, l.rz)) || Math.abs(z - l.z) > l.rz * (1 + far / Math.min(l.rx, l.rz))) continue;
    const k = Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz);
    const d = (k - 1) * Math.min(l.rx, l.rz) + wob * 3.2;
    const m = smooth(l.slope, 0, d);
    if (m <= 0) continue;
    let top = l.h;
    if (DRY.includes(l.id)) top += (noise2(x * 0.3, z * 0.3) - 0.5) * 0.12;
    if (l.id === 'barena') { // winding creeks
      const cr = Math.abs(noise2(x * 0.13 + 40, z * 0.13 + 9) - 0.5);
      top -= smooth(0.075, 0.02, cr) * 0.62;
      top += (noise2(x * 0.6, z * 0.6) - 0.5) * 0.1;
    }
    if (l.id === 'lido') top += (1 - k) * 0.35 + (noise2(x * 0.2, z * 0.5) - 0.5) * 0.3;
    if (l.id === 'valle' && l.rx > 5) top += (noise2(x * 0.35 + 9, z * 0.35) - 0.5) * 0.5;
    if (l.id === 'borgo') { h += (top - h) * m; continue; } // a floor that used to be a square
    if (l.id === 'canneto') top += (noise2(x * 0.4 + 5, z * 0.4) - 0.5) * 0.24;
    if (top > h) h += (top - h) * m;
  }
  // salt pans: flat basins between low banks
  if (Math.abs(x - 28) < 10 && Math.abs(z + 9) < 8) {
    const gx = Math.abs(((x - 18) / 5) % 1 - 0.5), gz = Math.abs(((z + 17) / 5.333) % 1 - 0.5);
    const bank = Math.max(smooth(0.4, 0.46, gx), smooth(0.4, 0.46, gz));
    h = -0.22 + bank * 0.34;
  }
  const md = Math.hypot(x - MUD.x, z - MUD.z);
  const ring = smooth(MUD.r0 - 1.2, MUD.r0, md) * smooth(MUD.r1 + 1.6, MUD.r1, md);
  if (ring > 0) h += (MUD.h - h) * ring;
  const dz = Math.abs(z - DAM.z), dam = smooth(DAM.half + 1.1, DAM.half, dz) * smooth(DAM.gw - 0.4, DAM.gw + 0.5, Math.abs(x - DAM.gate));
  if (dam > 0) h += (1.75 - h) * dam;
  if (dz < 4 && Math.abs(x - DAM.gate) < DAM.gw) h = Math.min(h, -2.3);
  return h;
}

const G = N * 2 + 1; // height samples every half metre
export const heights = new Float32Array(G * G);
for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) heights[j * G + i] = rawHeight(i / 2 - HALF, j / 2 - HALF);
export const GRID = G;

export function ground(x, z) {
  const u = clamp((x + HALF) * 2, 0, G - 1.001), v = clamp((z + HALF) * 2, 0, G - 1.001);
  const i = u | 0, j = v | 0, fx = u - i, fz = v - j, k = j * G + i;
  return (heights[k] * (1 - fx) + heights[k + 1] * fx) * (1 - fz) + (heights[k + G] * (1 - fx) + heights[k + G + 1] * fx) * fz;
}
export const inBox = (b, x, z, pad = 0) => {
  const c = Math.cos(b.r), s = Math.sin(b.r), dx = x - b.x, dz = z - b.z;
  return Math.abs(dx * c - dz * s) < b.w / 2 + pad && Math.abs(dx * s + dz * c) < b.d / 2 + pad;
};
export const onDeck = (x, z) => DECKS.some((d) => segDist(x, z, d.a, d.b) < d.w);

/* ---------- cells ---------- */
export const OPEN = 0, SOLID = 1, BOAT_ONLY = 2;
export const cellOf = (x, z) => clamp(Math.floor(z + HALF), 0, N - 1) * N + clamp(Math.floor(x + HALF), 0, N - 1);
export const cellX = (c) => (c % N) - HALF + 0.5;
export const cellZ = (c) => ((c / N) | 0) - HALF + 0.5;
export const kind = new Uint8Array(N * N);
export const deck = new Uint8Array(N * N);
export const cellH = new Float32Array(N * N);
for (let c = 0; c < N * N; c++) {
  const x = cellX(c), z = cellZ(c);
  cellH[c] = ground(x, z);
  deck[c] = onDeck(x, z) ? 1 : 0;
  if (!deck[c] && BUILDINGS.some((b) => inBox(b, x, z, 0.35))) kind[c] = SOLID;
  if (BRICOLE.some(([bx, bz]) => Math.hypot(bx - x, bz - z) < 0.6)) kind[c] = SOLID;
  if (PROPS.some((p) => Math.floor(p[1]) + 0.5 === x && Math.floor(p[2]) + 0.5 === z)) kind[c] = SOLID;
  const md = Math.hypot(x - MUD.x, z - MUD.z);
  if (md > MUD.r0 && md < MUD.r1) kind[c] = BOAT_ONLY;
  if (Math.abs(x) > HALF - 2.5 || Math.abs(z) > HALF - 2.5 || (Math.abs(z - DAM.z) < DAM.half + 0.7 && Math.abs(x - DAM.gate) > DAM.gw - 0.6)) kind[c] = SOLID;
}
export const depth = (c, level) => LEVEL_Y[level] - cellH[c];
export const afloat = (c, level) => !deck[c] && depth(c, level) > WADE;
export const passable = (c, level) => kind[c] === OPEN || deck[c] === 1 || (kind[c] === BOAT_ONLY && afloat(c, level));
/** Height of the feet (or of the boat). */
export const footing = (c, level) => deck[c] ? DECK_Y : Math.max(cellH[c], depth(c, level) > WADE ? LEVEL_Y[level] : -99);
export const canStep = (a, b, level, blocked) => passable(b, level) && !(blocked && blocked.has(b)) && Math.abs(footing(a, level) - footing(b, level)) < STEP;

const DIRS = [1, -1, N, -N, N + 1, N - 1, -N + 1, -N - 1];
/** Breadth-first set of cells reachable from one cell. */
export function flood(start, level, blocked) {
  const seen = new Uint8Array(N * N), q = [start]; seen[start] = 1;
  for (let h = 0; h < q.length; h++) for (let k = 0; k < 4; k++) {
    const b = q[h] + DIRS[k];
    if (b < 0 || b >= N * N || seen[b] || !canStep(q[h], b, level, blocked)) continue;
    seen[b] = 1; q.push(b);
  }
  return seen;
}
export function nearestOpen(x, z, level, blocked) {
  let best = -1, bd = 1e9;
  const c0 = cellOf(x, z);
  if (passable(c0, level) && !(blocked && blocked.has(c0))) return c0;
  for (let r = 1; r < 14 && best < 0; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const c = cellOf(x + dx, z + dz), d = Math.hypot(cellX(c) - x, cellZ(c) - z);
    if (d < bd && passable(c, level) && !(blocked && blocked.has(c))) { bd = d; best = c; }
  }
  return best;
}

/** A* with a binary heap; returns waypoints [[x, z], ...] or null. */
export function route(x0, z0, x1, z1, level, blocked, near = 0) {
  const a = nearestOpen(x0, z0, level, blocked), g = nearestOpen(x1, z1, level, blocked);
  if (a < 0 || g < 0) return null;
  if (a === g) return [[x1, z1]];
  const cost = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1);
  const heap = [], push = (f, c) => { let i = heap.push([f, c]) - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) { heap[0] = last; let i = 0; for (;;) { let m = i, l = 2 * i + 1; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (l + 1 < heap.length && heap[l + 1][0] < heap[m][0]) m = l + 1; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } }
    return top;
  };
  const gx = cellX(g), gz = cellZ(g), est = (c) => Math.hypot(cellX(c) - gx, cellZ(c) - gz);
  cost[a] = 0; push(est(a), a);
  let end = -1;
  while (heap.length) {
    const [f, c] = pop();
    if (c === g || Math.hypot(cellX(c) - x1, cellZ(c) - z1) <= near) { end = c; break; }
    if (f - est(c) > cost[c] + 1e-3) continue;
    for (let k = 0; k < 8; k++) {
      const b = c + DIRS[k];
      if (b < 0 || b >= N * N || !canStep(c, b, level, blocked)) continue;
      if (k > 3) { // no cutting corners
        const s = DIRS[k] > 0 ? N : -N, e = DIRS[k] - s;
        if (!canStep(c, c + s, level, blocked) || !canStep(c, c + e, level, blocked) || !canStep(c + s, b, level, blocked) || !canStep(c + e, b, level, blocked)) continue;
      }
      const n = cost[c] + (k > 3 ? 1.414 : 1) * (deck[b] ? 0.9 : afloat(b, level) ? 1.15 : 1);
      if (n < cost[b]) { cost[b] = n; from[b] = c; push(n + est(b), b); }
    }
  }
  if (end < 0) return null;
  const cells = []; for (let c = end; c !== a; c = from[c]) cells.push(c);
  cells.reverse();
  const out = []; // drop the points in the middle of straight runs
  for (let i = 0; i < cells.length; i++) if (i === cells.length - 1 || cells[i + 1] - cells[i] !== cells[i] - (i ? cells[i - 1] : a)) out.push([cellX(cells[i]), cellZ(cells[i])]);
  if (end === g && passable(cellOf(x1, z1), level) && out.length) out[out.length - 1] = [x1, z1];
  return out;
}

/** Which part of the lagoon a point belongs to. */
export function zoneAt(x, z) {
  for (const l of LANDS) if (Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz) < 1.12) return l.id;
  return 'fondale';
}
