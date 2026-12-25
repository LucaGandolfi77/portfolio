/* The twelve hours in order, and which hour each brazier burns in. Pure data. */
import * as west from './west.js';

const MODULES = [west];
export const ORDER = ['shore', 'isfet', 'wernes', 'sobek', 'rosetau', 'workshop', 'pyramid', 'thoth', 'truths', 'fire', 'apep', 'scales'];
export function buildZones() {
  const zones = {};
  for (const id of ORDER) for (const m of MODULES) if (m[id]) zones[id] = m[id]();
  const brazierZone = {};
  for (const id of ORDER) for (const b of zones[id]?.braziers || []) brazierZone[b.id] = id;
  return { zones, brazierZone, order: ORDER.filter(i => zones[i]) };
}
