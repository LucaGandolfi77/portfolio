import vetro from './vetro.js'; import nodo from './nodo.js'; import gatta from './gatta.js'; import buio from './buio.js'; import ago from './ago.js'; import bolle from './bolle.js'; import letti from './letti.js'; import cantante from './cantante.js'; import nives from './nives.js';
export const OPS = [vetro, nodo, gatta, buio, ago, bolle, letti, cantante, nives];
export const byId = Object.fromEntries(OPS.map((o) => [o.id, o]));
