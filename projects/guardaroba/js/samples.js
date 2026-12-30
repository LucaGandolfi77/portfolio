/* Sample garments: original renders made for this app (see blender/), always labelled, removable with one tap. */
import { S, emit, item, savePics, today } from './state.js';
import { alphaBlob, free, toCanvas } from './photo.js';
import { wornChanged } from './stage.js';
const BASE = new URL('../assets/samples/', import.meta.url).href;
export async function addSamples() {
  const r = await fetch(`${BASE}samples.json`); if (!r.ok) throw new Error('samples'); const list = await r.json(), now = Date.now();
  const got = await Promise.all(list.map(async (x) => { if (item(`sample-${x.sample}`)) return null; const f = await fetch(`${BASE}${x.sample}.webp`); if (!f.ok) throw new Error('samples'); return [x, await f.blob()]; }));
  let n = 0; for (const g of got) { if (!g) continue; const [x, cut] = g, c = await toCanvas(cut, 320), thumb = await alphaBlob(c, 0.85); free(c); await savePics({ occasions: [], cutSure: 1, catSure: 1, ok: true, name: '', rev: 0, ...x, id: `sample-${x.sample}`, added: today(), at: now - ++n }, { cut, thumb }); }
  if (!S.worn.length) { S.worn = ['tee', 'jeans', 'sneakers'].filter((k) => item(`sample-${k}`)).map((k) => ({ id: `sample-${k}`, cat: item(`sample-${k}`).cat })); wornChanged(); } emit('items');
}
