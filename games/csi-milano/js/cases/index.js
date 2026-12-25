/* Case list, in play order. Each case is pure data; see js/engine.js for the rules. */
import ripa from './ripa.js';
import isola from './isola.js';
import studi from './studi.js';
import brera from './brera.js';
export const CASES = [ripa, isola, studi, brera];
export const caseById = (id) => CASES.find((c) => c.id === id);
