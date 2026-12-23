/* Photographs every set, shot, light and prop from the game itself, for the version without WebGL.
     python3 tools/serve.py 8877 &   PLAYWRIGHT=… node tools/stills.mjs     (needs cwebp) */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const PW = await import(process.env.PLAYWRIGHT || 'playwright'), root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), W = 600, H = 1066, tmp = fs.mkdtempSync(path.join(process.env.FC_TMP || os.tmpdir(), 'st-'));
const b = await PW.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: W, height: H } }), only = process.argv[2];
await p.goto(process.env.URL || 'http://127.0.0.1:8877/games/roma-forensics/'); await p.waitForFunction(() => window.__fc);
await p.evaluate(async () => { document.body.innerHTML = '<div id="s" style="position:fixed;inset:0"></div>'; const m = await import('./js/world.js'); window.W = m.createWorld(document.getElementById('s'), { quality: 'high', reduced: true }); });
for (const d of ['stills', 'props']) fs.mkdirSync(path.join(root, 'art', d), { recursive: true });
const file = path.join(root, 'art/stills/map.json'), map = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : { w: W, h: H, sets: {} }, web = (n, out, q, crop = []) => execFileSync('cwebp', ['-quiet', '-q', String(q), '-m', '6', ...crop, n, '-o', path.join(root, 'art', out)]);
for (const c of await p.evaluate(() => __fc.CASES.map((c) => ({ set: c.set, id: c.id })))) {
  if (only && only !== c.set) continue; await p.evaluate(async (id) => { const c = __fc.CASES.find((x) => x.id === id); await W.load(c.set, { finds: c.finds, people: c.people, spots: c.spots, dress: c.dress, cast: [...Object.keys(c.people), ...(c.extras || [])] }); W.quiet(true); }, c.id); const n = await p.evaluate(() => W.shots), poi = {};
  for (let i = 0; i < n; i++) { for (const m of ['scena', 'servizio']) { await p.evaluate(([i, m]) => { W.goShot(i); W.setMode(m); }, [i, m]); await p.waitForTimeout(1600); const f = path.join(tmp, 'x.png'); await p.screenshot({ path: f }); web(f, `stills/${c.set}_${i + 1}_${m}.webp`, 62); }
    Object.assign(poi, await p.evaluate(([id, i, poi]) => { for (const f of __fc.CASES.find((x) => x.id === id).finds) { const q = W.project(f.id); if (q?.[2]) (poi[f.poi || f.id] ||= [])[i] = [+q[0].toFixed(3), +q[1].toFixed(3)]; } return poi; }, [c.id, i, poi])); }
  map.sets[c.set] = { shots: n, poi };
}
if (!only || only === 'props') for (const id of await p.evaluate(() => [...new Set(__fc.CASES.flatMap((c) => c.finds.map((f) => f.prop).filter(Boolean)))])) for (const back of [0, 1]) { await p.evaluate(async ([id, back]) => { if (!back) await W.prop(id); else W.revealProp(); }, [id, back]); await p.waitForTimeout(500); const f = path.join(tmp, 'p.png'); await p.screenshot({ path: f, clip: { x: 0, y: 0, width: W, height: W } }); web(f, `props/${id}${back ? '_b' : ''}.webp`, 72, ['-resize', '480', '480']); }
fs.writeFileSync(file, JSON.stringify(map)); fs.rmSync(tmp, { recursive: true }); await b.close();
