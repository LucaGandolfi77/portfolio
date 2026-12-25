/* The twelve hours in order, and which hour each brazier burns in. Pure data. */
import * as west from './west.js';
import * as delta from './delta.js';
import * as deep from './deep.js';
import * as heights from './heights.js';
import * as dawn from './dawn.js';

const MODULES = [west, delta, deep, heights, dawn];
export const ORDER = ['shore', 'isfet', 'wernes', 'sobek', 'rosetau', 'workshop', 'pyramid', 'thoth', 'truths', 'fire', 'apep', 'scales'];
export function buildZones() {
  const zones = {};
  for (const id of ORDER) for (const m of MODULES) if (m[id]) zones[id] = m[id]();
  const brazierZone = {};
  for (const id of ORDER) for (const b of zones[id]?.braziers || []) brazierZone[b.id] = id;
  return { zones, brazierZone, order: ORDER.filter(i => zones[i]) };
}
