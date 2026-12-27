/* Takes the photographs of the notebook and the icons from the game itself.
   Serve the repository, then: node games/anolini/scripts/photos.mjs http://127.0.0.1:8791/games/anolini/ <temporary folder>
   Needs the Playwright of tools/quality and cwebp. */
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(new URL('../../../tools/quality/package.json', import.meta.url))('playwright');
const [, , url, tmp] = process.argv, art = fileURLToPath(new URL('../art/', import.meta.url));
const browser = await chromium.launch({ args: process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [] });
async function table(save, size, scale, view, only) {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: scale, serviceWorkers: 'block' });
  await page.addInitScript((s) => localStorage.setItem('casa-anolini-v1', s), JSON.stringify({ v: 2, moves: [], step: 5, cooked: 'right', open: true, sound: false, ...save }));
  await page.goto(url); await page.waitForFunction(() => globalThis.__casa?.cur); await page.addStyleTag({ content: '#paper,header{visibility:hidden!important}' });
  await page.evaluate(([w, h, scale, view, only]) => {
    const { stage, game } = globalThis.__casa, u = game.supper; u.grater.visible = u.cheese.visible = false;
    if (only) { for (const o of u.table.children) o.visible = o === u.tcloth; const p = u.served[0]; p.visible = true; p.position.set(0, 0.1, 0.4); p.rotation.set(0, 0.3, 0); p.scale.setScalar(3.1); }
    stage.resize(w, h, { x: 0, y: 0, w, h }, scale); stage.look(view, true);
  }, [size.width, size.height, scale, view, only]); await page.waitForTimeout(500);
  return page;
}
for (const [recipe, cloth, plate] of [['parma', 'quadri', 'filo'], ['piacenza', 'righe', 'salvia'], ['erbetta', 'pois', 'terra']]) {
  const page = await table({ recipe, cloth, plate, cheese: 0.45 }, { width: 480, height: 360 }, 3, { x: 28, y: 0.2, z: 0.05, w: 4.6, d: 3.6, el: 56 });
  await page.locator('#scene').screenshot({ path: `${tmp}/${recipe}.png` }); execFileSync('cwebp', ['-quiet', '-q', '80', '-resize', '720', '540', `${tmp}/${recipe}.png`, '-o', `${art}${recipe}.webp`]); await page.close();
}
for (const px of [192, 512]) { const page = await table({}, { width: px, height: px }, 1, { x: 28, y: 0.25, z: 0.36, w: 3.7, d: 3.2, el: 62 }, true); await page.locator('#scene').screenshot({ path: `${art}${px}.png` }); await page.close(); }
await browser.close();
