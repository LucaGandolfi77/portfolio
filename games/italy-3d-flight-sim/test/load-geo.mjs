/* Loads the real map data into js/geo.js for the headless tests. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initGeo } from '../js/geo.js';
import { decodeHeights } from '../js/height-codec.js';

const base = new URL('../data/', import.meta.url);
export const json = name => JSON.parse(readFileSync(new URL(name, base), 'utf8'));
export const meta = json('italy-meta.json');
export const vectors = json('italy-vector.json');
export const heights = decodeHeights(new Uint8Array(gunzipSync(readFileSync(new URL('italy-height.dem', base)))), meta.cols, meta.rows);
initGeo(heights, meta, vectors);
