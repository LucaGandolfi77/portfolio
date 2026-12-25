/* Does every bench test with a finger: real touch events on a phone screen, a few pixels off target, never the solve() shortcut
   that tools/playthrough.mjs uses. First a wrong answer (it must be refused and teach nothing), then the right one.
     PLAYWRIGHT=… node tools/hands.mjs [--case id] [--small] [--shots DIR]   (Chromium: it needs CDP touch) */
const arg = (n) => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true; };
const PW = await import(process.env.PLAYWRIGHT || 'playwright'), b = await PW.chromium.launch(), ctx = await b.newContext({ viewport: arg('--small') ? { width: 320, height: 568 } : { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' }), p = await ctx.newPage(), cdp = await ctx.newCDPSession(p), errs = []; let bad = 0;
p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await p.addInitScript(() => localStorage.setItem('fuori-campo.v1', JSON.stringify({ v: 1, settings: { lang: 'it', music: 0, sfx: 0 } }))); await p.goto((arg('--url') || 'http://127.0.0.1:8877/games/roma-forensics/') + '?2d'); await p.waitForFunction(() => window.__fc);
const send = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, radiusX: 9, radiusY: 9 }] }), wait = (n) => p.waitForTimeout(n);
const box = async (s) => { const l = typeof s === 'string' ? p.locator(s).first() : s; await l.scrollIntoViewIfNeeded(); await wait(60); const r = await l.boundingBox(); if (!r) throw new Error('not on screen: ' + s); return r; };
const tapAt = async (x, y) => { await p.touchscreen.tap(x, y); await wait(90); }, tap = async (s) => { const r = await box(s); await tapAt(r.x + r.width / 2 + 3, r.y + r.height / 2 - 3); };
const drag = async (x0, y0, x1, y1) => { await send('touchStart', x0, y0); for (let i = 1; i <= 12; i++) { await send('touchMove', x0 + (x1 - x0) * i / 12, y0 + (y1 - y0) * i / 12); await wait(12); } await send('touchEnd'); await wait(120); };
/* a slider: the thumb is dragged to a value, landing 2 px off like a finger does */
const slide = async (s, v) => { const r = await box(s), i = await p.locator(s).first().evaluate((e) => [+e.min, +e.max, +e.value]), T = 26, X = (q) => r.x + T / 2 + (r.width - T) * (q - i[0]) / (i[1] - i[0]); await drag(X(i[2]), r.y + r.height / 2, X(v) + 2, r.y + r.height / 2); return p.locator(s).first().evaluate((e) => +e.value); };
const go = () => tap('.lab .btn.main'), L = '.lab', pick = (i, j) => tap(`${L} .row.wrap button >> nth=${i}`);
const HAND = {
  async blood(q, wrong, key = 'blood') { for (const i of q.samples.keys()) { await tap(`.sample >> nth=${i}`); if (wrong && !i) { await tap('[data-step="1"]'); await tap('[data-step="0"]'); if (await p.locator('.lab [data-v]').count()) throw new Error('spoiled test still gives an answer'); await tap('.lab .btn.ghost'); } await tap('[data-step="0"]'); await tap('[data-step="1"]'); await tap(`[data-v="${wrong ? !q.samples[i][key] : !!q.samples[i][key]}"]`); } },
  glass: (q, wrong) => HAND.blood(q, wrong, 'sugar'),
  async rush(q, wrong) { const a = q.answer, r = q.reels.findIndex((x) => x.id === a.reel); await tap(`.sample >> nth=${wrong ? 1 - r : r}`); await slide('.scrub', Math.round((a.from + a.to) / 2)); const g = await box('.gate img'); await tapAt(g.x + g.width * a.x + 8, g.y + g.height * a.y + 8); await go(); },
  async sun(q, wrong) { const v = await slide('.scrub', wrong ? q.target - 25 : q.target); if (!wrong && Math.abs(v - q.target) > q.tol) throw new Error(`slider too coarse: ${v}`); await go(); },
  async chroma(q, wrong) { if (!await p.locator('.lab .row.wrap button').count()) { await go(); await p.waitForSelector('.lab .row.wrap button', { timeout: 9000 }); } const m = q.refs.findIndex((r) => r.id === q.match); if (wrong) await pick((m + 1) % q.refs.length); else { const c = await box('.lab-canvas'); await tapAt(c.x + c.width * (m + 1.5) / (q.refs.length + 1), c.y + c.height * .4); } await go(); },
  async compare(q, wrong) { const m = q.samples.findIndex((s) => s.id === q.match); await pick(wrong ? (m + 1) % q.samples.length : m); const [home] = await p.evaluate(() => __fc.lab.at()); if (home < .15 || home > .85) throw new Error('alignment at the end of the slider'); if (wrong) await slide('.scrub', home * 200); else { const c = await box('.lab-canvas'), at = await p.evaluate(() => __fc.lab.at()); const y = c.y + c.height / 2; await drag(c.x + c.width * .7, y, c.x + c.width * .7, y + (at[0] - at[1]) * c.height + 1); } await go(); },
  async sound(q, wrong) { const at = await p.evaluate(() => __fc.lab.at), c = await box('.lab-canvas'), k = wrong ? 2 : q.odd; await tapAt(c.x + c.width * (at[k] + .015), c.y + c.height * .4); await go(); },
  async torn(q, wrong) { if (wrong) return tap('.torn button >> nth=0').then(() => tap('.torn button >> nth=0')); for (let i = 0; i < 6; i++) { const o = await p.evaluate(() => __fc.lab.order()), j = o.indexOf(i); if (j !== i) { await tap(`.torn button >> nth=${j}`); await tap(`.torn button >> nth=${i}`); } } },
  async smoke(q, wrong) { const c = await box('.lab-canvas'), v = await p.locator('.scrub').inputValue() / 100, y = c.y + c.height * .8; if (!wrong) await drag(c.x + c.width * v, y, c.x + c.width * q.x + 4, y); await go(); },
  async soot(q, wrong) { const m = q.shapes.findIndex((s) => s.id === q.match); await pick(wrong ? (m + 1) % q.shapes.length : m); const c = await box('.lab-canvas'); await drag(c.x + c.width / 2, c.y + c.height * .2, c.x + c.width * .5 + 4, c.y + c.height * .56 + 4); await go(); },
  async photo(q, wrong) { if (!await p.locator('.photo.flip').count()) { for (let i = 0; i < q.clues.length; i++) await tap(`.clue >> nth=${i}`); await go(); } await tap(`[data-m="${wrong ? q.times.find((x) => x !== q.answer) : q.answer}"]`); }
};
for (const [id, labs] of await p.evaluate(() => __fc.CASES.map((c) => [c.id, c.labs.map((l) => ({ id: l.id, type: l.type, params: l.params }))]))) {
  if (arg('--case') && arg('--case') !== id) continue;
  await p.evaluate((x) => { for (const c of __fc.CASES) { if (c.id === x) break; __fc.save.cases[c.id] ??= { result: 'true', grade: 3 }; } __fc.films(); }, id); await tap(`[data-case=${id}]`); await wait(300); await tap('.sheet-foot .main'); await p.waitForSelector('.lines'); while (await p.locator('.lines').count()) { await p.locator('.l-next').first().click({ timeout: 3000 }).catch(() => {}); await wait(60); }
  // everything that can be known without the bench, so every test opens as it does in play
  await p.evaluate(() => { const { E, K, S } = __fc; for (let i = 0; i < 900; i++) { const n = E.nextActions(K, S).find((a) => a.type !== 'lab'); if (!n) break; E.apply(K, S, n); } });
  for (let left = labs.slice(), guard = 0; left.length && guard++ < 12;) {
    const l = left.shift(); if (!await p.evaluate((x) => __fc.E.canLab(__fc.K, __fc.S, __fc.K.labs.find((q) => q.id === x)), l.id)) { left.push(l); continue; }
    try {
      await tap('[data-tab=lab]'); await wait(400); await tap(`[data-lab=${l.id}]`); await wait(600); const n0 = await p.evaluate(() => __fc.S.facts.length);
      await HAND[l.type](l.params, true); await wait(150); const early = await p.locator('[data-labok]').count(), n1 = await p.evaluate(() => __fc.S.facts.length); if (early || n1 !== n0) throw new Error('a wrong answer was accepted'); const said = (await p.locator('.lab-msg').textContent()).trim(); if (!said && l.type !== 'torn') throw new Error('a wrong answer got no explanation');
      if (arg('--shots')) await p.screenshot({ path: `${arg('--shots')}/hand-${id}-${l.id}.png` });
      await HAND[l.type](l.params, false); await p.waitForSelector('[data-labok]', { timeout: 4000 }).catch(() => { throw new Error('the right answer was not accepted: ' + l.type); }); await wait(500); await tap('[data-labok]'); await wait(300); console.log(`ok   ${id} ${l.id} (${l.type})`);
    } catch (e) { bad++; console.log(`FAIL ${id} ${l.id} (${l.type}): ${e.message.split('\n')[0]}`); if (arg('--shots')) await p.screenshot({ path: `${arg('--shots')}/hand-FAIL-${id}-${l.id}.png` }); }
    for (let i = 0; i < 3 && await p.locator('.sheet .close').count(); i++) { await p.locator('.sheet .close').last().click({ timeout: 2000 }).catch(() => {}); await wait(250); }
    await p.evaluate((x) => { const { E, K, S } = __fc; if (!S.labs.includes(x)) E.lab(K, S, x); for (let i = 0; i < 900; i++) { const n = E.nextActions(K, S).find((a) => a.type !== 'lab'); if (!n) break; E.apply(K, S, n); } }, l.id);
  }
}
errs.forEach((e) => console.log('  console: ' + e)); await b.close(); process.exit(bad || errs.length ? 1 : 0);
