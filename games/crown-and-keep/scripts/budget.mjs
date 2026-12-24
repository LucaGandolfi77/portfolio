/**
 * npm run budget: checks the built game (site/) against its limits.
 * Sizes are always checked. Draw calls, triangles, frame time and offline start need Playwright with Chromium:
 * set PLAYWRIGHT to its folder, or install it in the repository's tools/quality.
 */
import { createServer } from 'node:http';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const site = resolve(fileURLToPath(import.meta.url), '../../site');
const LIMIT = { download: 3.0, models: 1.75, people: 0.12, textures: 32, triangles: 350_000, calls: 110, cpu: 6, heap: 90 };
let failed = 0;
const check = (name, value, limit, unit, digits = 2) => {
  const ok = value <= limit;
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'OVER'} ${name.padEnd(46)} ${value.toFixed(digits).padStart(9)} / ${limit} ${unit}`);
};

const files = (dir) => readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? files(join(dir, name)) : [join(dir, name)]));
const all = files(site);
/** Models of the other peoples: each is fetched when somebody chooses it. */
const later = (f) => /folk_(?!crown)/.test(f);
const packed = (file) => (/\.(ckp|png|jpg)$/.test(file) ? statSync(file).size : gzipSync(readFileSync(file)).length);
check('first download, compressed', all.filter((f) => !/screenshot/.test(f) && !later(f)).reduce((sum, f) => sum + packed(f), 0) / 1e6, LIMIT.download, 'MB');
check('models and animations', all.filter((f) => f.endsWith('.ckp') && !later(f)).reduce((sum, f) => sum + packed(f), 0) / 1e6, LIMIT.models, 'MB');
check('models of one people, fetched when chosen', Math.max(...all.filter(later).map(packed)) / 1e6, LIMIT.people, 'MB');
const early = (readFileSync(join(site, 'sw.js'), 'utf8').match(/folk_\w+\.ckp/g) ?? []).filter(later);
check('peoples fetched before being chosen', early.length, 0, '', 0);

const home = [process.env.PLAYWRIGHT, resolve(site, '../../../tools/quality/node_modules/playwright')].find((p) => p && existsSync(p));
if (!home) {
  console.log('skip  running checks: Playwright not found (set PLAYWRIGHT)');
  process.exit(failed ? 1 : 0);
}
const { chromium } = await import(pathToFileURL(join(home, 'index.mjs')).href);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer((req, res) => {
  const path = join(site, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!path.startsWith(site) || !existsSync(path)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(readFileSync(path));
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const url = `http://127.0.0.1:${server.address().port}/?debug`;
const browser = await chromium.launch({ channel: 'chromium', args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] });
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const page = await context.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
const ready = () => page.waitForFunction(() => window.crownKeep?.state === 'menu', null, { timeout: 60000 });
await page.goto(url);
await ready();
const asked = [];
page.on('request', (r) => later(r.url()) && asked.push(r.url().replace(/.*folk_|\.ckp.*/g, '')));
const battle = await page.evaluate(async () => {
  const g = window.crownKeep;
  // The two peoples with the most to draw, in the Age with the most armour, in the rain.
  g.startSkirmish({ map: 'meadow', difficulty: 'normal', wealth: 1, civ: 'emus', rival: 'snails', weather: 'rain' });
  while (g.state !== 'playing') await new Promise((r) => setTimeout(r, 50));
  const w = g.world;
  w.silenceAi();
  w.setStartingAge(0, 3);
  w.setStartingAge(1, 3);
  const s = w.map.playerStart;
  for (let i = 0; i < 100; i++) {
    const kind = ['militia', 'spearman', 'archer', 'scout'][i % 4];
    w.placeStartingUnit(0, kind, s.x + 11 - (i % 10) * 0.6, s.z - 3 + Math.floor(i / 10) * 0.7);
    w.placeStartingUnit(1, kind, s.x + 19 + (i % 10) * 0.6, s.z - 3 + Math.floor(i / 10) * 0.7);
  }
  for (const o of [0, 1]) w.orderMove(w.getMilitary(o).map((u) => u.id), s.x + 15, s.z, true);
  g.cameraRig.setZoom(0.75, true);
  g.cameraRig.focusTile(s.x + 15, s.z, true);
  await new Promise((r) => setTimeout(r, 2500));
  const cpu = [];
  const frames = [];
  let spent = 0;
  let last = 0;
  let worst = { calls: 0, triangles: 0 };
  const time = (host, name, after) => {
    const run = host[name].bind(host);
    host[name] = (...a) => {
      const at = performance.now();
      run(...a);
      spent += performance.now() - at;
      after?.();
    };
  };
  time(w, 'update');
  time(g.view, 'render', () => {
    cpu.push(spent);
    spent = 0;
    const now = performance.now();
    if (last) frames.push(now - last);
    last = now;
    const { calls, triangles } = g.view.stats();
    worst = { calls: Math.max(worst.calls, calls), triangles: Math.max(worst.triangles, triangles) };
  });
  await new Promise((r) => setTimeout(r, 5000));
  const mid = (list) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];
  return { ...worst, cpu: mid(cpu), frame: mid(frames), units: w.units.length, bytes: g.view.textureBytes(), heap: performance.memory ? performance.memory.usedJSHeapSize / 1e6 : 0, quality: g.view.activeQuality };
});
console.log(`      battle of ${battle.units} at 844x390@3x, quality ${battle.quality}, median frame ${battle.frame.toFixed(1)} ms on this computer`);
check('draw calls, shadows included', battle.calls, LIMIT.calls, '', 0);
check('triangles, shadows included', battle.triangles, LIMIT.triangles, '', 0);
check('texture memory', battle.bytes / 1e6, LIMIT.textures, 'MB');
check('script time per frame', battle.cpu, LIMIT.cpu, 'ms');
check('JavaScript heap', battle.heap, LIMIT.heap, 'MB', 0);

await page.evaluate(() => navigator.serviceWorker.ready.then(() => new Promise((r) => setTimeout(r, 1500))));
await context.setOffline(true);
server.closeAllConnections();
server.close();
await page.reload();
await ready();
console.log('ok   starts again without a network');
check('packs fetched for two peoples', new Set(asked.slice(0, 2)).size === 2 ? asked.length : 99, 2, '', 0);
const kept = await page.evaluate(async () => {
  const g = window.crownKeep;
  await g.summon(['emus']);
  await g.summon(['geese']);
  return [g.dressed('emus'), g.dressed('geese')];
});
check('a people already played is missing offline', kept[0] ? 0 : 1, 0, '', 0);
check('a people never chosen appears offline', kept[1] ? 1 : 0, 0, '', 0);
const real = errors.filter((e) => !/ERR_INTERNET_DISCONNECTED|ERR_FAILED/.test(e));
check('errors in the console', real.length, 0, '', 0);
if (real.length) console.log(real.slice(0, 5).join('\n'));
await browser.close();
process.exit(failed ? 1 : 0);
