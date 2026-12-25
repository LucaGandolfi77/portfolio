import { expect, test } from '@playwright/test';

/* LA CITTÀ SCORDATA: a first hunt with one finger, save and reload, menus, and the game without a network. */
const APP = '/games/citta-scordata/?q=bassa&fixed&lang=it';
test.setTimeout(240_000);
test.use({ video: 'off', trace: 'off', viewport: { width: 844, height: 390 }, hasTouch: true });

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

// a 3D world may be drawn without a GPU here: click through the DOM, without waiting for quiet frames
const click = (page, sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
// Without a GPU a frame takes half a second, and the game would run in slow motion: there, one frame in thirty is drawn. Everything else is the real thing.
const open = async (page, url = APP) => {
  await page.goto(url); await page.waitForFunction(() => window.__cs?.ready, null, { timeout: 120_000 });
  await page.evaluate(() => {
    const e = window.__cs.eng, gl = e.r.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), name = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : '';
    if (!/swiftshader|llvmpipe|software|basic render/i.test(name)) return;
    const draw = e.r.render.bind(e.r); let n = 0; const count = () => { n++; requestAnimationFrame(count); }; count(); e.r.render = (...a) => { if (n % 30 === 1) draw(...a); };
  });
};
const begin = async (page, level = 'caccia') => {
  await click(page, '[data-a=new]'); await click(page, `[data-a="begin:${level}"]`);
  await page.waitForFunction(() => !!document.querySelector('#say .nx'), null, { timeout: 60_000 });
  await page.evaluate(() => { for (let i = 0; i < 40 && window.__cs.sim.dialog; i++) document.querySelector('#say .nx').click(); });
  await page.waitForFunction(() => window.__cs.sim.quests.state.m1.i === 1);
};

// The whole lesson, then one tuned shot at a machine that fights back. Fights to the end are played in Node (test/hunts, test/bosses): here a slow machine would run out of time.
test('the first hunt, with thumbs only', async ({ page }) => {
  await open(page); await begin(page);
  await page.evaluate(() => { const s = window.__cs.sim; Object.assign(s.player, { x: -12, z: -40.5 }); });
  await page.waitForFunction(() => window.__cs.sim.quests.state.m1.i === 2, null, { timeout: 60_000 });
  // thumbs: real pointer events on the real buttons, frame by frame
  await page.evaluate(() => {
    const cs = window.__cs, S = cs.sim, box = document.querySelector('#touch'), $ = (s) => document.querySelector(s);
    const ev = (type, id, x, y, el = box) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true }));
    const tap = (el, id) => { const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; ev('pointerdown', id, x, y, el); ev('pointerup', id, x, y, el); };
    let fire = false, stick = false, look = false, lx = 560, ly = 90, n = 0, last = 0; window.__log = { shots: 0 };
    const NOTE = 0.28, LEN = 0.52, note = (h) => (h < NOTE ? -1 : Math.floor((h - NOTE) / LEN) % 3);
    const release = () => { if (fire) { ev('pointerup', 3, 780, 330, $('#b-fire')); fire = false; } };
    const loop = () => {
      if (window.__log.real || S.quests.state.m1.i > 4) { release(); if (stick) ev('pointerup', 1, 150, 280); window.__log.done = true; return; } requestAnimationFrame(loop); n++;
      const p = S.player, to = S.quests.places()[0] || p, m = S.machines.filter((q) => q.kind === 'lampionaia' && !q.gone).sort((a, b) => Math.hypot(a.x - to.x, a.z - to.z) - Math.hypot(b.x - to.x, b.z - to.z))[0]; if (!m) return;
      const d = Math.hypot(m.x - p.x, m.z - p.z), yaw = Math.atan2(m.x - p.x, m.z - p.z); let off = (yaw - cs.input.yaw) % (Math.PI * 2); if (off > Math.PI) off -= Math.PI * 2; if (off < -Math.PI) off += Math.PI * 2;
      const act = S.prompts[0] && ['dismantle', 'silent'].includes(S.prompts[0].k) && document.querySelector('#prompts button'); if (act) { release(); if (n - last > 20) { last = n; tap(act, 5); } return; }
      if (!look) { ev('pointerdown', 2, lx, ly); look = true; } if (Math.abs(off) > 0.05) { lx -= Math.max(-60, Math.min(60, off / 0.0058 * 0.6)); ev('pointermove', 2, lx, ly); } if (lx < 400 || lx > 700) { ev('pointerup', 2, lx, ly); look = false; lx = 560; }
      const far = m.state === 'stall' ? 1.6 : 11, back = m.atk && d < 6; if (!stick) { ev('pointerdown', 1, 150, 280); stick = true; } ev('pointermove', 1, 150, 280 + (back ? 50 : d > far ? -50 : 0));
      if (S.quests.state.m1.i === 2 || !(S.know.lampionaia || []).length) { if (d < 30 && n - last > 30) { last = n; tap($('#b-listen'), 4); } return; }
      if (m.state === 'stall') { release(); return; } if (p.hp < 45 && n - last > 40) { last = n; tap($('#b-heal'), 6); }
      if (S.ammo.spilli < 2) S.ammo.spilli = 12; if (!fire) { if (d < 24 && p.cool <= 0) { ev('pointerdown', 3, 780, 330, $('#b-fire')); fire = true; } return; }
      const a = S.assist(p.aimYaw, p.aimPitch, 0.09); if (a?.m === m && p.held > NOTE && note(p.held) === m.def.parts[a.id].voice) { release(); window.__log.shots++; if (S.quests.state.m1.i === 4 && m.state === 'fight') window.__log.real = true; } else if (p.held > 5) release();
    };
    requestAnimationFrame(loop);
  });
  await page.waitForFunction(() => window.__log.done || window.__cs.sim.player.state === 'down', null, { timeout: 170_000 });
  const r = await page.evaluate(() => ({ step: window.__cs.sim.quests.state.m1.i, shots: window.__log.shots, kills: window.__cs.sim.kills.lampionaia, device: window.__cs.input.device }));
  expect(r.step).toBeGreaterThan(3); expect(r.shots).toBeGreaterThan(0); expect(r.device).toBe('touch');
});

test('the journey survives a reload', async ({ page }) => {
  await open(page); await begin(page, 'storia');
  await page.evaluate(() => { const s = window.__cs.sim; Object.assign(s.player, { x: -12, z: -40.5 }); s.coins = 77; s.quests.gainXp(150); });
  await page.waitForFunction(() => window.__cs.sim.quests.state.m1.i === 2, null, { timeout: 60_000 });
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('citta-scordata.save') || '{}').state?.m1?.i === 2, null, { timeout: 60_000 });
  await open(page); await click(page, '[data-a=continue]'); await page.waitForFunction(() => window.__cs.app.playing, null, { timeout: 60_000 });
  const s = await page.evaluate(() => { const g = window.__cs.sim; return { i: g.quests.state.m1.i, coins: g.coins, level: g.quests.level, z: Math.round(g.player.z), diff: g.difficulty }; });
  expect(s).toEqual({ i: 2, coins: 77, level: 2, z: expect.any(Number), diff: 'storia' }); expect(Math.abs(s.z + 40)).toBeLessThan(4);
});

test('menus: two languages, left hand, thumbs fit, nothing spills when the phone is upright', async ({ page }) => {
  await open(page); await click(page, '[data-a=options]'); await click(page, '[data-a="set:lang:en"]'); await expect(page.locator('.book h2')).toHaveText('Options');
  await click(page, '[data-a="tog:left"]'); expect(await page.evaluate(() => document.documentElement.classList.contains('lefty'))).toBe(true); await click(page, '[data-a=optback]'); await begin(page);
  const small = () => page.evaluate(() => [...document.querySelectorAll('#pad button,#b-pause,#screens button,#prompts button')].filter((b) => b.offsetParent).map((b) => [b.id || b.dataset.a, b.getBoundingClientRect()]).filter(([, r]) => r.width < 43.5 || r.height < 43.5).map(([k]) => k));
  const spill = () => page.evaluate(() => { const b = document.querySelector('.book'), r = b.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || [...b.querySelectorAll('.body')].some((e) => e.scrollWidth > e.clientWidth + 1); });
  expect((await small()).filter((k) => k !== 'b-ess')).toEqual([]);
  await page.evaluate(async () => { if (document.fullscreenElement) await document.exitFullscreen(); });
  await page.evaluate(() => { const Q = window.__cs.sim.quests; Q.gainXp(500); Q.camps.add('canal'); Q.home = 'canal'; });
  for (const size of [{ width: 844, height: 390 }, { width: 390, height: 844 }]) { await page.setViewportSize(size); for (const tab of ['map', 'quests', 'skills', 'book', 'gear', 'workshop', 'trade', 'board', 'coats', 'rest']) { await page.evaluate((t) => window.__cs.screens.book(t), tab); expect(await small(), tab).toEqual([]); expect(await spill(), `${tab} ${size.width}`).toBe(false); } }
  await page.evaluate(() => { const q = window.__cs.sim.quests; q.learn('ear1'); }); expect(await page.evaluate(() => window.__cs.sim.stat.listenT)).toBeGreaterThan(8);
});

test('the city keeps the ending that was chosen', async ({ page }) => {
  await open(page); await begin(page);
  await page.evaluate(() => { const Q = window.__cs.sim.quests; for (let i = 1; i < 10; i++) Q.state[`m${i}`] = { i: 99, done: true }; Q.state.m10 = { i: 3, n: 0, got: [] }; Q.finale('accordo'); });
  await page.waitForFunction(() => !!document.querySelector('[data-a=finnext]'), null, { timeout: 60_000 });
  await page.evaluate(() => { for (let i = 0; i < 9; i++) document.querySelector('[data-a=finnext]')?.click(); document.querySelector('[data-a=after]').click(); });
  // some frames have to go by: the drawing side must not undo what the city has become
  const calm = () => page.waitForFunction(() => { const s = window.__cs.sim; return s.city === 'accordo' && s.time > 2 && s.peace; }, null, { timeout: 60_000 });
  await calm(); await page.reload(); await page.waitForFunction(() => window.__cs?.ready, null, { timeout: 120_000 }); await click(page, '[data-a=continue]'); await calm();
  // and people are out in the street, on screen too
  await page.evaluate(() => { const s = window.__cs.sim; Object.assign(s.player, { x: 20, y: 0, z: 110, fallY: 0 }); });
  await page.waitForFunction(() => window.__cs.view.crowd.views.size > 0, null, { timeout: 90_000 });
});

test('it plays without a network', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium can switch the network off under a service worker here');
  await open(page); await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 120_000 }); await context.setOffline(true);
  await page.reload(); await page.waitForFunction(() => window.__cs?.all, null, { timeout: 120_000 }); await begin(page); expect(await page.evaluate(() => Object.keys(window.__cs.packs).length)).toBe(15); await context.setOffline(false);
});
