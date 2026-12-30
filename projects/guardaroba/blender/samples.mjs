// Turns the exact cut-outs in work/photos into assets/samples. Usage: PORT=4631 node blender/samples.mjs
import { createRequire } from 'node:module'; import { mkdirSync, writeFileSync, existsSync } from 'node:fs'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const D = join(dirname(fileURLToPath(import.meta.url)), '..'), { chromium } = createRequire(join(D, '../../tools/quality/x.js'))('playwright');
const CAT = { tee: 'top', whitetee: 'top', breton: 'top', shirt: 'top', knit: 'top', cami: 'top', blazer: 'outer', coat: 'outer', jeans: 'bottom', black: 'bottom', chino: 'bottom', skirt: 'skirt', dress: 'dress', sneakers: 'shoes', loafers: 'shoes', boots: 'shoes', bag: 'bag', hat: 'hat', beanie: 'hat', scarf: 'scarf', glasses: 'glasses', belt: 'belt', necklace: 'jewel' };
const SEASON = { knit: ['autumn', 'winter'], coat: ['winter'], cami: ['spring', 'summer'], boots: ['autumn', 'winter'], beanie: ['winter'], scarf: ['autumn', 'winter'], hat: ['spring', 'summer', 'autumn'], blazer: ['spring', 'autumn'] };
const b = await chromium.launch(), p = await b.newPage(); await p.goto(`http://127.0.0.1:${process.env.PORT || 4631}/projects/guardaroba/tests/look.html`); mkdirSync(join(D, 'assets/samples'), { recursive: true }); const out = [];
for (const [k, cat] of Object.entries(CAT)) {
  if (!existsSync(join(D, `work/photos/${k}-0-truth.png`))) { console.log('missing', k); continue; }
  const r = await p.evaluate(async (u) => { const P = await import('../js/photo.js'), c = await P.toCanvas(await (await fetch(u)).blob()), x = P.rgbaOf(c), a = new Uint8ClampedArray(x.w * x.h); for (let i = 0; i < a.length; i++) a[i] = x.d[i * 4 + 3]; const f = await P.finish(x, a); const o = new Uint8Array(await f.pics.cut.arrayBuffer()); let s = ''; for (const v of o) s += String.fromCharCode(v); return { b: btoa(s), size: f.size, colours: f.guess.colours, seasons: f.guess.seasons }; }, `../work/photos/${k}-0-truth.png`);
  writeFileSync(join(D, `assets/samples/${k}.webp`), Buffer.from(r.b, 'base64')); out.push({ sample: k, cat, sub: k === 'knit' ? 'knit' : '', ...r.size, colours: r.colours, seasons: SEASON[k] || r.seasons });
}
writeFileSync(join(D, 'assets/samples/samples.json'), `[\n${out.map((x) => `  ${JSON.stringify(x)}`).join(',\n')}\n]\n`); console.log(out.length); await b.close();
