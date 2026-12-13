// Browser smoke test (not part of `node --test`): node test/e2e.mjs [port]   Needs Playwright (resolved from PLAYWRIGHT_DIR or the main checkout's tools/quality).
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const REPO = join(here, '..', '..', '..');
const PW = process.env.PLAYWRIGHT_DIR || '/Users/lgandolfi/Desktop/AI/Github/portfolio/tools/quality/node_modules/playwright';
const { chromium, devices } = createRequire(import.meta.url)(PW);
const OUT = process.env.SHOTS || '/private/tmp/claude-501/s/405888565181/scratchpad/shots';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml' };
const server = createServer(async (req, res) => {
  try { let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = join(REPO, p); await stat(f); res.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' }); res.end(await readFile(f)); }
  catch { res.writeHead(404); res.end('nf'); }
});
await new Promise((r) => server.listen(Number(process.argv[2]) || 0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/games/pocket-tails/index.html`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errors = []; let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
async function newPage(size = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 2, hasTouch: true, isMobile: true, userAgent: devices['iPhone 13'].userAgent, serviceWorkers: 'allow' });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  return { ctx, page };
}
const tap = (page, x, y) => page.touchscreen.tap(x, y);
async function stroke(page, pts, step = 16) { // a touch drag through pts using CDP so pointer events are real touches
  const c = await page.context().newCDPSession(page);
  const send = (type, p) => c.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
  await send('touchStart', pts[0]); for (const p of pts.slice(1)) { await send('touchMove', p); await page.waitForTimeout(step); } await send('touchEnd');
}
export { tap, stroke, ok };

const { ctx, page } = await newPage();
await page.goto(base + '?hour=14&weather=clear'); await page.waitForSelector('#shelter:not(.hidden)', { timeout: 30000 });
await page.waitForTimeout(1500); await page.screenshot({ path: join(OUT, '01-shelter.png') });
console.log('SERVER', base);
const steps = (await import(process.env.STEPS || './e2e-steps.mjs').catch(() => ({ default: null }))).default;
if (steps) await steps({ page, ctx, base, OUT, ok, tap, stroke, newPage, browser });
console.log('errors:', errors.length ? errors : 'none'); ok(errors.length === 0, 'no console errors');
await browser.close(); server.close(); process.exit(fails ? 1 : 0);
