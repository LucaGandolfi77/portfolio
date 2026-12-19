// Avvia prima npm run serve. Richiede Playwright e il suo Chromium.
const engine = process.env.TG_BROWSER === 'webkit' ? 'webkit' : 'chromium';
const assert = require('node:assert/strict');

async function run(browser) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true, hasTouch: true, reducedMotion: 'reduce'
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
  const url = process.env.TG_URL || 'http://localhost:' + (process.env.PORT || 4180) + '/portfolio/games/tg-bar-blu/';
  assert.equal((await page.goto(url)).status(), 200);
  const find = selector => page.locator(selector);
  async function tap(selector) {
    await page.waitForTimeout(600); // Protezione dal doppio tocco
    await find(selector).tap({ timeout: 3000 });
  }
  async function closePoll(accept = true) {
    page.once('dialog', d => accept ? d.accept() : d.dismiss());
    await tap('.close');
  }
  async function reset(accept) {
    page.once('dialog', d => accept ? d.accept() : d.dismiss());
    await tap('#reset');
  }

  for (const width of [320, 375, 430, 1024, 390]) {
    await page.setViewportSize({ width, height: 844 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  assert(await find('.close').isDisabled());
  const box = await find('.choice').first().boundingBox();
  for (let i = 0; i < 2; i++) await page.touchscreen.tap(130, box.y + 30);
  assert.equal(await find('.pass').count(), 1);
  await page.reload();
  assert.equal(await find('.pass').count(), 1);
  assert.equal(await find('.choice, .result').count(), 0);
  await tap('.primary');
  assert.equal(await find('.result').count(), 0);
  await tap('.choice:nth-of-type(2)');
  await closePoll(false);
  assert.equal(await find('.pass').count(), 1);
  await closePoll();
  await page.reload();
  assert.equal(await find('h1').textContent(), 'Edizione doppia');
  assert.deepEqual(await find('.result small').allTextContents(), ['1 voto', '1 voto', '0 voti']);
  assert.equal(await find('.hero').evaluate(el => getComputedStyle(el).animationName), 'none');

  const download = page.waitForEvent('download', { timeout: 5000 });
  await tap('.primary');
  const file = await (await download).path();
  const png = require('node:fs').readFileSync(file);
  assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
  assert.equal(png.readUInt32BE(16), 1080);
  assert.equal(png.readUInt32BE(20), 1920);

  await reset(false);
  assert.equal(await find('.closed').count(), 1);
  await reset(true);
  await page.reload();
  assert(await find('.close').isDisabled());
  // Simula un dispositivo con condivisione nativa di file.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'canShare', { value: data => data.files[0].type === 'image/png' });
    Object.defineProperty(navigator, 'share', { value: data => { window.sent = data.files[0]; } });
  });
  const third = await find('.choice span').last().evaluate(el => el.lastChild.textContent);
  await tap('.choice:nth-of-type(3)');
  await closePoll();
  assert.deepEqual(await find('.winner span').allTextContents(), [third]);

  await tap('.share');
  assert(await page.evaluate(() => window.sent.name === 'tg-bar-blu.png' && window.sent.size > 1000));
  assert.match(await find('h2').textContent(), /1 voto/);

  await reset(true);
  for (let i = 1; i <= 3; i++) {
    await tap('.choice:nth-of-type(' + i + ')');
    if (i < 3) await tap('.primary');
  }
  await closePoll();
  assert.equal(await find('.winner').count(), 3);
  await tap('.close');
  await tap('.mode');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, {timeout: 10000});
  await page.context().setOffline(true);
  await page.reload();
  const finalists = [];
  for (let round = 1; round <= 5; round++) {
    assert.equal(await find('.choice').count(), 3);
    await tap('.choice:nth-of-type(1)');
    await closePoll();
    finalists.push(await find('.winner span').textContent());
    await tap('.close');
  }
  await page.reload();
  assert.deepEqual(await find('.choice span').evaluateAll(nodes => nodes.map(n => n.lastChild.textContent)), finalists);
  await tap('.choice:nth-of-type(5)');
  await closePoll();
  assert.equal(await find('.winner span').textContent(), finalists[4]);
  assert.equal(await find('.close').count(), 0);
  const finale = page.waitForEvent('download', { timeout: 5000 });
  await tap('.primary');
  assert.equal((await finale).suggestedFilename(), 'tg-bar-blu.png');
  await page.context().setOffline(false);
  await page.evaluate(() => localStorage.setItem('tg-bar-blu:serata:v2', '{"phase":"oops"}'));
  await page.reload();
  assert.equal(await find('.result').count(), 0);
  await reset(true);
  assert.equal(await find('.choice').count(), 3);
  assert.deepEqual(errors, []);
  console.log('TG Bar Blu OK in ' + engine + ' ' + browser.version());
}

require('playwright')[engine].launch().then(async browser => {
  try { await run(browser); }
  finally { await browser.close(); }
});
