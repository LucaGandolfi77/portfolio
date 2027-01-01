import { expect, test } from '@playwright/test';

const APP = '/games/ember-meridian/?debug=1';
test.use({ video: 'off', deviceScaleFactor: 1 });
test.setTimeout(120000);
let errors;
test.beforeEach(({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
});
test.afterEach(() => { expect(errors).toEqual([]); });

const launch = async (page) => {
  await page.goto(APP);
  await page.waitForFunction(() => window.__game?.engine);
  // A tap on a phone: a mouse click would hand the controls back to mouse and keyboard
  const go = page.locator('#btnLaunch');
  await (test.info().title.includes('joystick is there') ? go.tap() : go.click());
  await expect(page.locator('body')).toHaveClass(/in-game/);
  await page.evaluate(() => { window.__game.engine.state.immortalMode = true; });
};
const shown = (page) => page.locator('#actionMain .act-btn:visible, #btnMore:visible');

test.describe('desktop', () => {
  test.use({ viewport: { width: 1280, height: 760 } });

  test('a light bar without joystick, and the site bar steps aside', async ({ page }) => {
    await launch(page);
    await expect(shown(page)).toHaveCount(4);
    await expect(page.locator('#joystickZone')).toBeHidden();
    await expect(page.locator('#site-top-bar')).toBeHidden();
  });

  test('slow or missing models never stop the game', async ({ page }) => {
    let n = 0;
    await page.route('**/*.glb', async (route) => {
      if (route.request().url().includes('goliath')) return route.fulfill({ status: 200, body: 'not a model' });
      await new Promise((ok) => setTimeout(ok, (n++ % 8) * 350));
      return route.continue();
    });
    await launch(page);
    await expect.poll(() => page.evaluate(() => window.__game.renderer.scenery.traffic.length), { timeout: 60000 }).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.__game.renderer.templates.has('goliath'))).toBe(false);
  });

  test('levels unlock actions, the rest waits in the tray', async ({ page }) => {
    await launch(page);
    await expect(page.locator('#btnMore')).toBeHidden();
    await page.evaluate(() => { window.__game.engine.state.level = 9; });
    await expect(shown(page)).toHaveCount(6); // five actions and the tray button
    await page.locator('#btnMore').click();
    await expect(page.locator('#actionTray')).toBeVisible();
    await expect(page.locator('#actionTray #btnCloak')).toBeVisible();
  });

  for (const [width, height] of [[1280, 720], [1100, 700]]) {
    test(`windows keep clear of each other at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await launch(page);
      await page.evaluate(() => {
        const { engine: e } = window.__game;
        const s = e.state;
        e.skipGuide();
        s.level = 12;
        for (const k of ['lcb10', 'mcb25', 'mcb50', 'ucb100', 'sab50', 'rsb75']) s.ammo[k] = 12345; // the widest bar
        s.targetId = e.spawnAlien('sibelon', s.player.x + 200, s.player.y, { mode: 'idle' }).id;
      });
      await expect(page.locator('#targetInspector')).toBeVisible();
      await expect(page.locator('.ammo-btn:visible')).toHaveCount(6);
      const clash = await page.evaluate(() => {
        const boxes = ['.menu-bar', '.hud-user', '.hud-vitals', '.target-inspector', '.hud-sector', '.minimap-wrap', '#opsPanel', '.comms-log', '.hud-bottom', '#btnQuickAttack']
          .map((q) => [q, document.querySelector(q).getBoundingClientRect()]).filter(([, r]) => r.width && r.height);
        const out = boxes.filter(([, r]) => r.left < 0 || r.right > innerWidth || r.bottom > innerHeight).map(([q]) => `${q} outside`);
        boxes.forEach(([p, A], i) => boxes.slice(i + 1).forEach(([q, B]) => {
          if (Math.min(A.right, B.right) - Math.max(A.left, B.left) > 1 && Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top) > 1) out.push(`${p} ${q}`);
        }));
        return out;
      });
      expect(clash).toEqual([]);
    });
  }

  test('windows move, go away, come back and remember their place', async ({ page }) => {
    await launch(page);
    await page.evaluate(() => window.__game.engine.skipGuide());
    const box = (id) => page.locator(id).boundingBox();
    const from = await box('#radarCard');
    await page.mouse.move(from.x + 40, from.y + 10);
    await page.mouse.down();
    await page.mouse.move(from.x + 340, from.y + 110, { steps: 4 });
    await page.mouse.up();
    await expect.poll(async () => Math.round((await box('#radarCard')).x - from.x)).toBe(300);
    await expect(page.locator('#radarList')).toBeVisible(); // the end of a drag does not fold the list
    await page.locator('#shipCard .win-min').click();
    await expect(page.locator('#shipCard')).toBeHidden();
    // Dragged past the edge, a window stops at the edge
    const map = await box('#mapCard');
    await page.mouse.move(map.x + 60, map.y + 10);
    await page.mouse.down();
    await page.mouse.move(1270, 755, { steps: 3 });
    await page.mouse.up();
    const edge = await box('#mapCard');
    expect(edge.x + edge.width).toBeLessThanOrEqual(1281);
    await page.evaluate(() => localStorage.setItem('darkorbit_reborn_save_v1', window.__game.engine.serialize()));
    await page.reload();
    await page.locator('#btnResume').click();
    await expect(page.locator('#shipCard')).toBeHidden();
    await expect.poll(async () => Math.round((await box('#radarCard')).x - from.x)).toBe(300);
    await page.locator('#menuBar [data-win="ship"]').click();
    await expect(page.locator('#shipCard')).toBeVisible();
    await page.locator('#btnOptions').click();
    await page.locator('#btnTidy').click();
    await expect.poll(async () => Math.round((await box('#radarCard')).x - from.x)).toBe(0);
    await page.locator('#menuBar [data-deck="shop:auction"]').click();
    await expect(page.locator('[data-do="section:auction"]')).toHaveClass(/active/);
    await expect(page.locator('#modalTitle')).toHaveText('Shop');
  });

  test('a click lands where it points, and the chase camera comes and goes', async ({ page }) => {
    await launch(page);
    const miss = () => page.evaluate(async () => {
      const { engine: e, renderer: r } = window.__game;
      const p = e.state.player;
      await new Promise((ok) => setTimeout(ok, 400));
      const at = r._project(p.x + 150, p.y - 90, 0);
      const back = r.screenToWorld(at.x, at.y);
      return Math.hypot(back.x - p.x - 150, back.y - p.y + 90);
    });
    expect(await miss()).toBeLessThan(2);
    const wide = await page.evaluate(() => window.__game.renderer.camera.fov);
    await page.keyboard.press('k');
    await expect.poll(() => page.evaluate(() => window.__game.renderer.camera.fov)).toBeGreaterThan(wide);
    await page.keyboard.press('k');
    await expect.poll(() => page.evaluate(() => window.__game.renderer.camera.fov)).toBe(wide);
    expect(await miss()).toBeLessThan(2);
  });

  test('a destroyed enemy breaks apart, in 3D and without errors in 2D', async ({ page }) => {
    await launch(page);
    const kill = () => page.evaluate(async () => {
      const { engine: e, renderer: r } = window.__game;
      const p = e.state.player;
      const a = e.spawnAlien('saimon', p.x + 150, p.y);
      const frame = () => new Promise((ok) => requestAnimationFrame(ok));
      for (let i = 0; i < 4; i++) await frame();
      e.damageAlien(a, 1e6, true);
      for (let i = 0; i < 3; i++) await frame();
      return { gone: !e.state.aliens.includes(a), pieces: r.remains.pool.filter((q) => q.life > 0).length };
    });
    const solid = await kill();
    expect(solid.gone).toBe(true);
    expect(solid.pieces).toBeGreaterThan(2);
    // Killed right on top of the player, only the enemy breaks
    const close = await page.evaluate(async () => {
      const { engine: e, renderer: r } = window.__game;
      const frame = () => new Promise((ok) => requestAnimationFrame(ok));
      const a = e.spawnAlien('streuner', e.state.player.x + 10, e.state.player.y);
      for (let i = 0; i < 3; i++) await frame();
      const ship = r.instances.get('player');
      const drawn = r.instances.has(a.id);
      e.damageAlien(a, 1e6, true);
      for (let i = 0; i < 3; i++) await frame();
      return { drawn, ship: !!ship && r.instances.get('player') === ship, alien: r.instances.has(a.id) };
    });
    expect(close).toEqual({ drawn: true, ship: true, alien: false });
    await page.evaluate(() => window.__game.renderer.setMode2D(true));
    expect((await kill()).gone).toBe(true);
  });

  test('lessons start on launch, answer to play, and can be skipped', async ({ page }) => {
    await launch(page);
    await expect(page.locator('#missionCard')).toContainText('Lesson 1 of 7');
    await expect(page.locator('#radioCard')).toBeVisible();
    await expect(page.locator('#bountyCard')).toBeHidden();
    await page.keyboard.down('KeyD');
    // Flying fills the lesson; the last stretch is shortened because software rendering is slow
    await expect(page.locator('#missionCard')).toContainText(/[1-9]\d?%/, { timeout: 15000 });
    await page.evaluate(() => { window.__game.engine.state.mission.count = 99; });
    await expect(page.locator('#missionCard')).toContainText('Lesson 2 of 7', { timeout: 15000 });
    await page.keyboard.up('KeyD');
    await page.locator('[data-cmd="skipGuide"]').click();
    await expect(page.locator('#missionCard')).toContainText('Chapter 1 of 6');
    // The first module is already aboard: fit it in the hangar
    await page.locator('#btnCommand').click();
    const fit = page.locator('[data-do="module:prism"]');
    await expect(fit).toBeInViewport(); // what to do now is on top
    await fit.click();
    await expect(fit).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => window.__game.engine.state.mods.fit)).toEqual(['prism']);
  });

  test('the score plays, turns to combat near a fight and survives menus and mute', async ({ page }) => {
    await launch(page);
    // The fade follows the audio clock, which crawls on a busy computer
    const slow = { timeout: 25000 };
    const music = () => page.evaluate(async () => {
      const { audio } = await import('./src/audio.js');
      return { ctx: audio.ctx?.state, theme: audio.score?.theme, gain: audio.musicOut?.gain.value };
    });
    await expect.poll(async () => (await music()).theme, { timeout: 15000 }).toBe('explore');
    expect((await music()).ctx).toBe('running');
    await expect.poll(async () => (await music()).gain, slow).toBeGreaterThan(0.25);
    await page.evaluate(() => {
      const { engine: e } = window.__game;
      e.skipGuide();
      e.state.immortalMode = true;
      Object.assign(e.state.player, { x: 3600, y: 1500 });
      const a = e.spawnAlien('sibelon', 3800, 1500, { mode: 'fight' });
      a.hp = a.maxHp = 1e9;
    });
    await expect.poll(async () => (await music()).theme, { timeout: 15000 }).toBe('combat');
    await page.locator('#btnCommand').click();
    const beat = () => page.evaluate(async () => { const { audio } = await import('./src/audio.js'); return audio.score.bar * 16 + audio.score.step; });
    const b0 = await beat();
    await expect.poll(beat).not.toBe(b0);
    await page.evaluate(async () => { const { audio } = await import('./src/audio.js'); audio.setMuted(true); });
    await expect.poll(async () => (await music()).gain, slow).toBeLessThan(0.02);
    await page.evaluate(async () => { const { audio } = await import('./src/audio.js'); audio.setMuted(false); });
    await expect.poll(async () => (await music()).gain, slow).toBeGreaterThan(0.25);
  });

  test('a save from before the campaign resumes at chapter one', async ({ page }) => {
    await launch(page);
    await page.evaluate(() => {
      const d = JSON.parse(window.__game.engine.serialize());
      delete d.campaign;
      delete d.mods;
      localStorage.setItem('darkorbit_reborn_save_v1', JSON.stringify(d));
      window.__game.engine.serialize = () => null; // the autosave must not write over it before the reload
    });
    await page.reload();
    await page.locator('#btnResume').click();
    await expect(page.locator('#missionCard')).toContainText('Chapter 1 of 6');
  });

  test('every kind of mission draws without errors, in 3D and 2D, with all modules', async ({ page }) => {
    await launch(page);
    await page.evaluate(() => {
      const { engine: e } = window.__game;
      e.skipGuide();
      for (const id of ['prism', 'coil', 'veil', 'wake', 'heart', 'skip', 'nest', 'anchor']) e.state.mods.owned[id] = 3;
    });
    for (const [ch, step, fit] of [[0, 0, ['prism', 'nest']], [1, 0, ['wake', 'veil']], [2, 0, ['coil', 'heart']], [3, 0, ['skip', 'anchor']], [5, 0, ['prism', 'coil']]]) {
      const phase = await page.evaluate(async ([c, i, f]) => {
        const { engine: e, renderer: r, updateHUD } = window.__game;
        const s = e.state;
        s.level = 6;
        s.mods.fit = f;
        Object.assign(s.campaign, { ch: c, step: i });
        e.buildMapEntities(e.missionMap());
        const m = e._point(e.currentStep().at);
        Object.assign(s.player, { x: m.x - 60, y: m.y + 60 });
        const frames = async (n) => { for (let k = 0; k < n; k++) await new Promise((ok) => requestAnimationFrame(ok)); };
        await frames(6);
        const seen = s.mission.phase;
        e.quickAttack();
        s.modBurst = true;
        s.wake.push({ x: s.player.x, y: s.player.y, t: 2 });
        r.setMode2D(true);
        await frames(4);
        r.setMode2D(false);
        await frames(4);
        updateHUD();
        return seen;
      }, [ch, step, fit]);
      expect(phase).toBe('live');
    }
  });
});

/** Nothing in the deck may need sideways scrolling, except the map inside its own frame. */
const deckFits = (page) => page.evaluate(() => {
  const wide = [];
  const look = (name) => { const b = document.querySelector('#modalBody'); if (b.scrollWidth > b.clientWidth + 1) wide.push(name); };
  for (const tab of document.querySelectorAll('.tab-btn')) {
    tab.click();
    look(tab.dataset.tab);
    for (const c of [...document.querySelectorAll('#modalBody .chip')].map((x) => x.dataset.do)) { document.querySelector(`[data-do="${c}"]`).click(); look(c); }
  }
  const r = document.querySelector('.tabs').getBoundingClientRect();
  return { wide, tabs: [...document.querySelectorAll('.tab-btn')].every((t) => t.getBoundingClientRect().right <= r.right + 1) };
});

test.describe('deck', () => {
  test.use({ viewport: { width: 1280, height: 760 } });

  test('a sector shows its choices first, flying is free and Escape closes', async ({ page }) => {
    await launch(page);
    await page.evaluate(() => window.__game.engine.skipGuide());
    const purse = () => page.evaluate(() => window.__game.engine.state.uridium);
    const before = await purse();
    await page.keyboard.press('m');
    await page.locator('[data-sector="1-2"] .node-hit').click();
    await expect(page.locator('.sector-card')).toContainText('Khar Frontier');
    expect(await purse()).toBe(before); // a tap on the map no longer spends anything
    await page.locator('[data-do="fly:1-2"]').click();
    await expect(page.locator('#commandModal')).toBeHidden();
    await expect(page.locator('#gpsBar')).toBeVisible();
    expect(await purse()).toBe(before);
    await page.keyboard.press('h');
    await expect(page.locator('#commandModal')).toBeVisible();
    const rockets = () => page.evaluate(() => window.__game.engine.state.rockets.plt2026);
    const n = await rockets();
    await page.locator('[data-tab="growth"]').focus();
    await page.keyboard.press('Space'); // presses the tab, fires nothing
    await expect(page.locator('[data-tab="growth"]')).toHaveClass(/active/);
    expect(await rockets()).toBe(n);
    await page.keyboard.press('Escape');
    await expect(page.locator('#commandModal')).toBeHidden();
  });

  test('Halcite is traded, and erasing the pilot asks twice', async ({ page }) => {
    await launch(page);
    await page.evaluate(() => { window.__game.engine.state.palladium = 31; });
    await page.keyboard.press('h');
    await page.locator('[data-tab="missions"]').click();
    await page.locator('[data-do="section:crucibles"]').click();
    await page.locator('[data-do="halcite"]').click();
    await expect(page.locator('#modalNote')).toContainText('+2 Charge');
    expect(await page.evaluate(() => window.__game.engine.state.palladium)).toBe(1);
    await page.locator('[data-tab="system"]').click();
    await page.locator('[data-do="sys:reset"]').click();
    await expect(page.locator('[data-do="sys:reset"]')).toContainText('Press again');
    expect(await page.evaluate(() => !!localStorage.getItem('darkorbit_reborn_save_v1'))).toBe(true);
    await page.locator('[data-do="sys:reset"]').click();
    await page.waitForFunction(() => window.__game?.engine && !window.__game.engine.state && !document.querySelector('#startScreen').classList.contains('hidden'));
    expect(await page.evaluate(() => localStorage.getItem('darkorbit_reborn_save_v1'))).toBe(null);
  });

  test('with a save, going on is the first choice and a new pilot the second', async ({ page }) => {
    await launch(page);
    await page.reload();
    await expect(page.locator('#btnResume')).toBeVisible();
    await expect(page.locator('#btnLaunch')).toBeHidden();
    await page.locator('#btnNewPilot').click();
    await expect(page.locator('#newPilotWarn')).toBeVisible();
    await expect(page.locator('#btnLaunch')).toBeVisible();
  });

  test.describe('Italian browser', () => {
    test.use({ locale: 'it-IT' });
    test('speaks Italian from the first screen', async ({ page }) => {
      await launch(page);
      await expect(page.locator('#missionCard')).toContainText('Lezione 1 di 7');
      await page.keyboard.press('h');
      await expect(page.locator('#commandModal')).toContainText('La tua nave');
      expect(await deckFits(page)).toEqual({ wide: [], tabs: true });
    });
  });
});

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });

  test('the action row fits the screen and the joystick is there', async ({ page }) => {
    await launch(page);
    await expect(page.locator('#joystickZone')).toBeVisible();
    await page.evaluate(() => { window.__game.engine.state.level = 9; });
    await expect(shown(page)).toHaveCount(6);
    for (const b of await shown(page).all()) {
      const box = await b.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(390);
    }
  });

  test('the deck fits the screen and the lessons say how to fly', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await launch(page);
    await expect(page.locator('#radioCard')).toBeVisible();
    await expect(page.locator('.mission-text')).toBeVisible();
    await expect(page.locator('#ammoBar')).toBeHidden();
    await page.evaluate(() => { const s = window.__game.engine.state; window.__game.engine.skipGuide(); s.level = 9; s.immortalMode = true; });
    await expect(page.locator('#ammoBar')).toBeVisible();
    // All six kinds, with long numbers, stay on a narrow screen
    await page.setViewportSize({ width: 360, height: 640 });
    await page.evaluate(() => { const s = window.__game.engine.state; for (const k of Object.keys(s.ammo)) s.ammo[k] = 12345; });
    await expect(page.locator('.ammo-btn:visible')).toHaveCount(6);
    await expect.poll(() => page.locator('.ammo-btn').evaluateAll((l) => l.every((b) => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }))).toBe(true);
    await page.setViewportSize({ width: 375, height: 667 });
    const top = await page.locator('#hudTop').evaluate((n) => [...n.querySelectorAll('button')].every((b) => !b.offsetParent || b.getBoundingClientRect().right <= innerWidth));
    expect(top).toBe(true);
    await page.locator('#btnStarMap').tap();
    await page.locator('[data-sector="4-2"] .node-hit').tap();
    await expect(page.locator('[data-do="fly:4-2"]')).toBeInViewport({ ratio: 1 }); // no scrolling to answer
    expect(await deckFits(page)).toEqual({ wide: [], tabs: true });
  });

  test('the story card and radio leave the controls free', async ({ page }) => {
    await launch(page);
    await expect(page.locator('#radioCard')).toBeVisible();
    const box = (id) => page.locator(id).boundingBox();
    const [card, radio, attack, bar] = [await box('#missionCard'), await box('#radioCard'), await box('#btnQuickAttack'), await box('.hud-bottom')];
    expect(card.x + card.width).toBeLessThan(260);
    expect(radio.y).toBeGreaterThan(card.y + card.height);
    expect(radio.y + radio.height).toBeLessThanOrEqual(attack.y);
    expect(bar.y + bar.height).toBeLessThanOrEqual(780);
  });

  for (const height of [812, 667]) {
    test(`card, target, toasts, radio and notices do not overlap at 375x${height}`, async ({ page }) => {
      await page.setViewportSize({ width: 375, height });
      await launch(page);
      const clash = await page.evaluate(async () => {
        const { engine: e, updateHUD } = window.__game;
        const s = e.state;
        s.campaign.step = 1;
        e._missionReset();
        s.immortalMode = true;
        const a = e.spawnAlien('sibelon', s.player.x + 300, s.player.y - 200, { mode: 'idle' });
        s.targetId = a.id;
        e.toast('New action: Volley rack [B]');
        e.toast('A longer message that needs two or three lines on a phone');
        for (let i = 0; i < 20; i++) await new Promise((ok) => requestAnimationFrame(ok));
        updateHUD();
        const boxes = ['.target-inspector', '#missionCard', '.toast-stack', '#radioCard', '.notice-stack', '#btnQuickAttack', '.hud-bottom']
          .map((q) => [q, document.querySelector(q).getBoundingClientRect()]).filter(([, r]) => r.width && r.height);
        const out = [];
        boxes.forEach(([p, A], i) => boxes.slice(i + 1).forEach(([q, B]) => {
          if (Math.min(A.right, B.right) - Math.max(A.left, B.left) > 1 && Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top) > 1) out.push(`${p} ${q}`);
        }));
        return { out, seen: boxes.map(([q]) => q) };
      });
      expect(clash.seen).toEqual(expect.arrayContaining(['.target-inspector', '#missionCard', '.toast-stack', '#radioCard']));
      expect(clash.out).toEqual([]);
    });
  }

  test('the options lead back to the site', async ({ page }) => {
    await launch(page);
    await page.locator('#btnOptions').click();
    await page.locator('#btnExit').click();
    await page.waitForURL((u) => !u.pathname.includes('ember-meridian'));
  });
});
