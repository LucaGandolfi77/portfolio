import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { World } from '../js/sim/world.js';
const at = (p) => new URL(`../data/${p}`, import.meta.url);
export const loadWorld = () => new World(JSON.parse(readFileSync(at('town.json'), 'utf8')), new Uint8Array(inflateRawSync(readFileSync(at('surface.bin')))), new Uint8Array(inflateRawSync(readFileSync(at('sky.bin')))));
export const seeded = (s = 1) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
