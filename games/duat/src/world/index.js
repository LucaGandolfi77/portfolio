/* The twelve hours, in order, and which brazier stands where. */
import { shore, isfet } from './west.js';

const list = [shore(), isfet()];
export const ZONES = Object.fromEntries(list.map(z => [z.id, z]));
export const ZONE_ORDER = list.map(z => z.id);
export const BRAZIER_ZONE = Object.fromEntries(list.flatMap(z => z.braziers.map(b => [b.id, z.id])));
