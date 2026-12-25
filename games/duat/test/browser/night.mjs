#!/usr/bin/env node
/* The automatic player inside the real game: every step it takes goes through the game's own frame, with
 * drawing, sound, panels and the scales, so anything that freezes or breaks only on screen shows here.
 *   PLAYWRIGHT=/path/to/tools/quality node games/duat/test/browser/night.mjs [chromium|webkit] [hour,hour,...] [enter|defy|rowers|secret|accept]
 * HZ=120 plays on a fast screen, where some frames carry no step. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), Q = process.env.PLAYWRIGHT || path.resolve(ROOT, '../../tools/quality');
const pw = createRequire(path.join(Q, 'package.json'))('playwright'), ORDER = ['shore', 'isfet', 'wernes', 'sobek', 'rosetau', 'workshop', 'pyramid', 'thoth', 'truths', 'fire', 'apep', 'scales'];
const engine = process.argv[2] || 'chromium', list = process.argv[3] && process.argv[3] !== 'all' ? process.argv[3].split(',') : ORDER, finale = process.argv[4] || 'enter';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.glb': 'model/gltf-binary', '.webp': 'image/webp' };
const LOAD = "import { withText } from '../src/sim/text.js'; const g = f => fetch(new URL('../data/' + f, import.meta.url)).then(r => r.json()); const w = await g('world.json'), en = await g('text/en.json'); export const loadWorld = () => withText(w, en); export const rawText = () => en;";
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(p === '/test/load.mjs' ? LOAD : fs.readFileSync(f));
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const B = await pw[engine].launch(engine === 'chromium' ? { channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] } : {});
let failed = 0; const t0 = Date.now(), errs = [];
try {
  const p = await (await B.newContext({ viewport: { width: 220, height: 420 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'en-GB' })).newPage();
  p.on('pageerror', e => errs.push(e.stack?.slice(0, 300) || e.message)); p.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(m.text().slice(0, 300)); });
  await p.goto(`http://127.0.0.1:${server.address().port}/?dev&nosw`); await p.waitForFunction(() => window.duat && !document.getElementById('title').hidden, null, { timeout: 30000 });
  for (const zone of list) {
    const r = await p.evaluate(async ({ zone, finale, next, hz }) => {
      const { playNight, arrivedAt } = await import('./test/night.mjs'), D = duat.dev;
      duat.hold = false; await duat.newGame('story'); const J = duat.J; J.ui = null; Object.assign(J.state, arrivedAt(zone), { zone }); if (zone === 'scales') { J.state.heart = finale === 'accept' || finale === 'defy' ? 12 : -1; if (finale === 'rowers') J.state.names = [1, 2, 3, 4, 5, 6, 7, 8]; }
      await duat.go(() => J.load(zone), zone); duat.hold = true; J.ui = null; J.mode = 'play';
      /* the bot asks for a step; the game takes it inside a real frame, with the bot's thumbs */
      const real = J.step, aw = J.afterWeighing, draw = D.renderer.render.bind(D.renderer); let want = null, stepped = 0, inFrame = false, frames = 0, longest = 0, out = 0; const jams = [];
      D.renderer.render = (...a) => { if (frames % 12 === 0) draw(...a); };
      const frame = () => { inFrame = true; frames++; try { D.frame(1 / hz); } finally { inFrame = false; } if (duat.failed) throw duat.failed; };
      J.step = (I, dt) => { if (inFrame) { stepped++; return real(want, dt); } want = I; stepped = 0; if (D.busy) { out++; return real(I, dt); } let n = 0; while (!stepped && n++ < 240) { if (J.ui || J.mode !== 'play') { frame(); break; } frame(); } longest = Math.max(longest, n); if (n >= 240) { jams.push(`${J.mode} at ${J.p.x.toFixed(1)},${J.p.z.toFixed(1)}`); throw new Error(`the game stopped: ${jams[0]}`); } };
      J.afterWeighing = () => { if (inFrame) return aw(); for (let n = 0; n < 1500 && !J.ui; n++) frame(); if (!J.ui) throw new Error('the scales never gave a verdict'); };
      const talks = ['interact', 'choose', 'close'].map(k => [k, J[k]]); for (const [k, f] of talks) J[k] = (...a) => { const r = f(...a); if (!inFrame && J.ev.length && !D.busy) frame(); return r; };
      let res, err = ''; try { res = playNight({ journey: J, seed: 5, from: zone, until: next, finale, scarab: finale === 'secret', mood: 'kind', difficulty: 'story' }); } catch (e) { err = e.message; }
      if (J.mode === 'ending') { duat.ui(); }
      const o = { fails: res?.fails || [], err, to: J.zone.id, outcome: J.outcome, shown: !document.getElementById('ending').hidden && document.getElementById('ending-title').textContent, sec: Math.round(res?.B.stats.time || 0), frames, longest, out, boss: J.state.bosses.join() };
      D.renderer.render = draw; J.step = real; J.afterWeighing = aw; for (const [k, f] of talks) J[k] = f; duat.hold = false; return o;
    }, { zone, finale, next: ORDER[ORDER.indexOf(zone) + 1], hz: +(process.env.HZ || 60) });
    const want = ORDER[ORDER.indexOf(zone) + 1], ok = !r.err && !r.fails.length && r.out < 5 && (want ? r.to === want : r.shown && r.outcome === { enter: 'aaru', accept: 'devoured', defy: 'unweighed', rowers: 'rowers', secret: 'secret' }[finale]);
    if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${zone.padEnd(9)} ${r.sec} s of play, ${r.frames} frames${r.boss ? `, beaten: ${r.boss}` : ''}${r.shown ? `, ending: ${r.shown}` : ''}${ok ? '' : ` ${JSON.stringify(r)}`}`);
  }
  if (errs.length) { failed++; console.log('FAIL page errors:', [...new Set(errs)].slice(0, 4).join('\n')); }
} catch (e) { failed++; console.log('FAIL', e.message.slice(0, 500)); } finally { await B.close(); server.close(); }
console.log(`${engine}: ${failed ? `${failed} failed` : 'all passed'} in ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(failed ? 1 : 0);
