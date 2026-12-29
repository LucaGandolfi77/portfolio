/**
 * Shoots the introduction with the game itself. The pictures go straight to ffmpeg, nothing is left on disk but the clips.
 *   node scripts/film.mjs still <dir> [portrait|wide] [shot@0..1 ...]     one picture per place in a shot
 *   node scripts/film.mjs clip <dir> portrait|wide <shot ...>             one lossless-looking clip per shot
 * Needs ffmpeg. scripts/film/music.py makes the sound, scripts/film/cut.sh puts everything together.
 */
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { pw, serve } from '../test/serve.mjs';
const [mode, dir, shape = 'portrait', ...rest] = process.argv.slice(2), FPS = 30, [w, h] = shape === 'wide' ? [1280, 720] : [720, 1280];
const srv = await serve(), b = await pw().chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--mute-audio'] });
const p = await (await b.newContext({ viewport: { width: w / 2, height: h / 2 }, deviceScaleFactor: 1, locale: 'it-IT' })).newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('CON', m.text()));
await p.goto(`http://127.0.0.1:${srv.address().port}/games/laguna/?seed=5&nosw=1`); await p.waitForFunction(() => document.documentElement.dataset.ready && __laguna.full);
const L = await p.evaluate(async ([w, h]) => { const m = await import('/games/laguna/scripts/film/stage.js'), s = await import('/games/laguna/src/sim/sim.js'); __laguna.BELL = s.BELL; globalThis.F = new m.Stage(__laguna, w, h); return Object.fromEntries(m.ORDER.map((k) => [k, m.SHOTS[k].len])); }, [w, h]);
if (mode === 'still') for (const q of rest.length ? rest : Object.keys(L).map((k) => `${k}@0.5`)) { const [k, at = 0.5] = q.split('@'); await p.evaluate((k) => F.begin(k), k); fs.writeFileSync(path.join(dir, `${k}-${at}.jpg`), Buffer.from(await p.evaluate(([a, c, f]) => F.frame(a * c, c, f, 16), [+at, Math.round(L[k] * FPS), FPS]), 'base64')); console.log(q); if (process.env.DBG) console.log(await p.evaluate(process.env.DBG)); }
else for (const k of rest) {
  const N = Math.round(L[k] * FPS), t0 = Date.now(), ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'fast', '-crf', '10', '-pix_fmt', 'yuv420p', path.join(dir, `${shape}-${k}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
  await p.evaluate((k) => F.begin(k), k); for (let n = 0; n < N; n++) { const j = Buffer.from(await p.evaluate(([a, c, f]) => F.frame(a, c, f), [n, N, FPS]), 'base64'); if (!ff.stdin.write(j)) await new Promise((r) => ff.stdin.once('drain', r)); }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r)); console.log(k, N, 'frames', ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
await b.close(); srv.close();
