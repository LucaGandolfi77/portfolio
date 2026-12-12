import { join } from 'node:path';
export default async function ({ page, ctx, base, OUT, ok, tap, stroke, newPage }) {
  const G = (f, a) => page.evaluate(f, a);
  const shot = (n) => page.screenshot({ path: join(OUT, n + '.png') });
  const frames = await G(() => new Promise((res) => { let n = 0; const t0 = performance.now(); (function f() { n++; performance.now() - t0 < 1500 ? requestAnimationFrame(f) : res(n / 1.5); })(); }));
  console.log('fps (software GL, 390x844 @2x):', frames.toFixed(1));
  await page.fill('#shelter input', 'Pip'); await page.click('#shelter .btn.primary');
  await page.waitForSelector('#hud:not(.hidden)'); await page.waitForTimeout(2500);
  ok(await G(() => __pt.state.pets.length === 1 && __pt.mode === 'home'), 'adopted a pet and reached the home room');
  ok(await G(() => !__pt.active.model.isProc), 'pet uses the Blender model');
  // park the pet in the middle, freeze autonomy, and return its on-screen position
  const place = async () => { await G(() => { const a = __pt.active; a.x = 0; a.z = 0.2; a.autonomy = false; a.mode = 'idle'; a.timer = 99; a.model.play('sitidle'); a.clip = 'sitidle'; }); await page.waitForTimeout(400); return G(() => __pt.screenOf(__pt.active, 0.35)); };
  const rub = async (c, n = 44) => { const pts = []; for (let i = 0; i < n; i++) pts.push([c.x + Math.sin(i / 3) * 38, c.y + Math.cos(i / 3) * 12]); await stroke(page, pts, 22); };
  const tool = (name) => page.click(`#tray button:has-text("${name}")`);
  // --- cuddle
  let c = await place(); const b0 = await G(() => __pt.state.pets[0].bond); await rub(c); const b1 = await G(() => __pt.state.pets[0].bond);
  ok(b1 > b0, `cuddling raises bond (${b0.toFixed(2)} -> ${b1.toFixed(2)})`); await shot('03-cuddle');
  // --- brush
  await tool('Brush'); await G(() => { __pt.state.pets[0].clean = 40; }); c = await place(); await rub(c);
  ok(await G(() => __pt.state.pets[0].clean) > 40, 'brushing raises cleanliness'); await shot('04-brush');
  // --- bath: lather then rinse
  await tool('Bath'); await G(() => { __pt.state.pets[0].clean = 10; __pt.state.pets[0].foam = 0; }); c = await place();
  await rub(c, 90); await shot('05-bath-lather');
  const foam = await G(() => __pt.state.pets[0].foam); ok(foam > 0.5, `lathering builds foam (${foam.toFixed(2)})`);
  await rub(c, 90); await rub(c, 90); await page.waitForTimeout(300);
  ok(await G(() => __pt.state.pets[0].clean) > 60, `rinsing finishes the bath (clean ${Math.round(await G(() => __pt.state.pets[0].clean))})`);
  // --- feed + water
  await G(() => { __pt.state.pets[0].hunger = 20; __pt.state.pets[0].thirst = 20; });
  await tool('Feed'); await page.waitForSelector('#sheet:not(.hidden)'); await shot('06-feed-sheet'); await page.click('#sheet button:has-text("Kibble")'); await page.waitForTimeout(9000);
  ok(await G(() => __pt.state.pets[0].hunger) > 40, 'feeding raises hunger');
  await tool('Water'); await page.waitForTimeout(9000);
  ok(await G(() => __pt.state.pets[0].thirst) > 40, 'water raises thirst'); await shot('07-after-water');
  // --- sleep
  await tool('Sleep'); await page.waitForTimeout(7000); await shot('08-sleep');
  const sl = await G(() => __pt.state.pets[0].sleeping); ok(sl, 'sleep puts the pet to bed');
  await tool('Cuddle'); c = await G(() => __pt.screenOf(__pt.active, 0.2)); await tap(page, c.x, c.y); await page.waitForTimeout(500);
  ok(!(await G(() => __pt.state.pets[0].sleeping)), 'tapping wakes the pet');
  // --- training: sit by swiping up (chance based, so repeat), then give a treat
  await tool('Train'); c = await place(); await G(() => { __pt.state.treats = 5; });
  const before = await G(() => JSON.stringify(__pt.state.pets[0].tricks));
  for (let k = 0; k < 10 && !(await G(() => !!__pt.treatFor)); k++) { c = await place(); await stroke(page, [[c.x, c.y + 80], [c.x, c.y + 40], [c.x, c.y], [c.x, c.y - 40], [c.x, c.y - 80]], 25); await page.waitForTimeout(1300); }
  await shot('09-train');
  ok(await G(() => !!__pt.treatFor), 'a swipe-up makes the dog do a trick and offers a treat');
  if (await G(() => !!__pt.treatFor)) { await page.click('#treatbtn'); await page.waitForTimeout(800); }
  console.log('tricks', before, '->', await G(() => JSON.stringify(__pt.state.pets[0].tricks)));
  ok(await G(() => JSON.stringify(__pt.state.pets[0].tricks)) !== before, 'the treat teaches the trick');
  // --- sheets: every side button and tray sheet opens, draws, and closes
  const close = async () => { await page.click('#sheet-close'); await page.waitForTimeout(350); };
  for (const [name, sel] of [['decor', '#side button:nth-child(1)'], ['wear', '#side button:nth-child(2)'], ['tricks', '#side button:nth-child(3)'], ['shop', '#tray button:has-text("Shop")'], ['play', '#tray button:has-text("Play")']]) {
    await page.click(sel); await page.waitForSelector('#sheet:not(.hidden)'); await page.waitForTimeout(500); await shot('10-' + name);
    ok(await G(() => document.querySelector('#sheet-body').children.length > 0), `${name} sheet has content`); await close();
  }
  // buy something
  await page.click('#tray button:has-text("Shop")'); await page.waitForSelector('#sheet:not(.hidden)');
  const coins0 = await G(() => __pt.state.coins); await page.click('#sheet-body button:not([disabled]) >> nth=1').catch(() => {}); await page.waitForTimeout(400);
  console.log('coins', coins0, '->', await G(() => __pt.state.coins)); await close();
  await page.click('#btn-menu'); await page.waitForTimeout(600); await shot('11-settings'); await close();
  // --- persistence + offline
  await G(() => { window.dispatchEvent(new Event('pagehide')); }); await page.waitForTimeout(500);
  await page.reload(); await page.waitForSelector('#btn-continue:not(.hidden)', { timeout: 20000 }); await shot('12-title');
  ok(await G(() => __pt.state.pets.length === 1 && __pt.state.pets[0].name === 'Pip'), 'the pet survives a reload');
  const sw = await G(async () => { const r = await navigator.serviceWorker.getRegistration(); if (!r) return 'none'; await navigator.serviceWorker.ready; return r.active ? 'active' : 'waiting'; });
  console.log('service worker', sw); ok(sw === 'active', 'service worker active');
  await page.waitForTimeout(3000);
  await ctx.setOffline(true); await page.reload(); await page.waitForSelector('#btn-continue:not(.hidden)', { timeout: 30000 });
  await page.click('#btn-continue'); await page.waitForTimeout(1500); await page.keyboard.press('Escape'); await page.waitForTimeout(800); await shot('13-offline-home');
  ok(await G(() => __pt.mode === 'home' && !__pt.active.model.isProc), 'offline reload works and still uses the Blender models');
  await ctx.setOffline(false);
}
