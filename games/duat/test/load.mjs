import fs from 'node:fs';
import { withText } from '../src/sim/text.js';
const read = f => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
export function loadWorld(lang = 'en') {
  const W = withText(read('world.json'), read(`text/${lang}.json`));
  for (const [k, v] of Object.entries(W.enemies)) v.id = k;
  return W;
}
export const rawText = lang => read(`text/${lang}.json`);
