// Draws the icons with the game's own glass painter (Blender tiles).
// node icons.mjs <folder with @playwright/test> : writes ../icons/*.png
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import { writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const here = fileURLToPath(new URL('.', import.meta.url)), root = fileURLToPath(new URL('../../..', import.meta.url)); const { chromium } = createRequire(process.argv[2] + '/x.js')('@playwright/test');
const s = spawn('node', [`${root}/tools/quality/serve.mjs`], { env: { ...process.env, PORT: 8973 } }); await new Promise((r) => setTimeout(r, 700)); const b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu'] }); const p = await b.newPage(); await p.goto('http://127.0.0.1:8973/games/tetris/index.html?debug&notut'); await p.waitForSelector('body[data-ready]');
for (const [name, size, scale] of [['icon-512', 512, 1], ['icon-192', 192, 1], ['icon-180', 180, 1], ['icon-512-maskable', 512, 0.8]]) {
  const url = await p.evaluate(([size, scale]) => {
    const { app } = window.vitralume, P = app.painter, k = 2, S = size * k; app.loop = () => {}; P.resize(S, S); P.begin(); const st = P.state; st.board = [-S * 0.2, -S * 0.3, S * 0.2, 1]; st.wall = [0, 0]; st.calm = 1; st.dim = 1; st.light = [0, 0]; st.time = 1; st.marks = 0.9;
    const z = (S * scale) / 3.7, o = (S - z * 3) / 2; const rows = [[1, 1, 3], [2, 1, 3], [2, 1, 1]];
    rows.forEach((r, y) => r.forEach((c, x) => { let m = 0; [[0, -1, 1], [1, 0, 2], [0, 1, 4], [-1, 0, 8], [1, -1, 16], [1, 1, 32], [-1, 1, 64], [-1, -1, 128]].forEach(([a, d, b]) => { if (rows[y + d]?.[x + a] === c) m |= b; }); P.quad(o + (x + 0.5) * z, o + (y + 0.5) * z, z, 0, c, m, 0, 0, 0, c === 1 ? 0.12 : 0, 1, 0); }));
    P.end(); const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(P.canvas, 0, 0, size, size); return c.toDataURL('image/png'); }, [size, scale]);
  writeFileSync(`${here}../icons/${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
}
await b.close(); s.kill();
