import { expect, test } from '@playwright/test';

/* SNAKE COZY — Giardino di Luce: diorama 3D, modalità, Battle, Ostacoli, daily, pannelli e PWA. */
const APP = '/games/snake/';
const PAGE_URL = `${APP}?q=low`;

test.use({
  video: 'off',
  launchOptions: { args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] },
});
test.setTimeout(150_000);

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(`PAGEERROR ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 240)}`);
  });
  page.on('response', (r) => {
    if (r.url().includes('/games/snake/') && r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
  });
  return errors;
}

async function boot(page) {
  await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__snake && window.__snake.ready, null, { timeout: 30_000 });
  await page.waitForFunction(() => window.__snake.rendererKind === '3d', null, { timeout: 30_000 });
  await expect(page.locator('#board')).toBeVisible();
}

async function startMode(page, mode) {
  if (await page.locator('#menu-modal').isHidden()) {
    await page.locator('#menu-btn').click();
    await expect(page.locator('#menu-modal')).toBeVisible();
  }
  await page.locator(`.mode-card[data-mode="${mode}"]`).click();
  await expect(page.locator('#menu-modal')).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.__snake.state().phase)).toBe('playing');
}

test('carica il giardino 3D con HUD, sette modalità e PWA offline', async ({ page }) => {
  const errors = collectErrors(page);
  await boot(page);

  await expect(page.locator('.brand-text strong')).toHaveText('Snake Cozy');
  await expect(page.locator('#menu-modal')).toBeVisible();
  await expect(page.locator('.mode-card')).toHaveCount(7);
  await expect(page.locator('#daily-sub')).toContainText('Record');

  const info = await page.evaluate(() => {
    const api = window.__snake;
    const c = document.getElementById('board');
    const r = c.getBoundingClientRect();
    return {
      state: api.state(),
      canvases: document.querySelectorAll('canvas').length,
      renderer: c.getContext('webgl2') || c.getContext('webgl') ? 'webgl' : 'none',
      size: [Math.round(r.width), Math.round(r.height)],
      modeNames: Array.from(document.querySelectorAll('.mode-name')).map((e) => e.textContent),
      boardClass: c.className,
    };
  });
  expect(info.state.renderer).toBe('3d');
  expect(info.state.phase).toBe('menu');
  expect(info.canvases).toBe(1);
  expect(info.renderer).toBe('webgl');
  expect(info.size[0]).toBeGreaterThan(220);
  expect(info.size[1]).toBe(info.size[0]);
  expect(info.modeNames).toEqual(['Classica', 'Arcade', 'Sprint 60s', 'Metro', 'Zen', 'Battle', 'Ostacoli']);

  /* PWA: manifest, icone e service worker */
  const manifestRes = await page.request.get(`${APP}manifest.webmanifest`);
  expect(manifestRes.ok()).toBe(true);
  const manifest = await manifestRes.json();
  expect(manifest.name).toContain('Snake Cozy');
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.some((i) => i.purpose === 'maskable' && i.sizes === '512x512')).toBe(true);
  for (const icon of manifest.icons) {
    const res = await page.request.get(new URL(icon.src, 'http://127.0.0.1:4173/games/snake/').href);
    expect(res.ok(), icon.src).toBe(true);
  }
  const glb = await page.request.get(`${APP}assets/models/garden_kit.glb`);
  expect(glb.ok()).toBe(true);
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => !!r)), { timeout: 20_000 })
    .toBe(true);

  expect(errors).toEqual([]);
});

test('si gioca: frecce, pausa, Battle, Ostacoli, daily e classifica', async ({ page }) => {
  const errors = collectErrors(page);
  await boot(page);

  /* Classica: frecce + pausa con Spazio/Escape */
  await page.locator('.mode-card[data-mode="classic"]').click();
  await expect.poll(() => page.evaluate(() => window.__snake.state().phase)).toBe('playing');
  await expect(page.locator('#hud-mode')).toContainText('Classica');
  await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null));
  await page.keyboard.press('ArrowUp');
  await expect
    .poll(() => page.evaluate(() => {
      const g = window.__snake.game;
      return g.dir.y === -1 || g.queue.some((q) => q.y === -1);
    }))
    .toBe(true);
  await page.keyboard.press('Space');
  await expect(page.locator('#pause-modal')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__snake.state().phase)).toBe('paused');
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause-modal')).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.__snake.state().phase)).toBe('playing');
  await expect(page.locator('html')).toHaveAttribute('data-sound', 'on');
  await page.keyboard.press('m');
  await expect(page.locator('html')).toHaveAttribute('data-sound', 'off');
  await page.keyboard.press('m');
  await expect(page.locator('html')).toHaveAttribute('data-sound', 'on');

  /* Battle: timer, punteggio CPU e vittoria allo scadere */
  await page.locator('#menu-btn').click();
  await page.locator('.mode-card[data-mode="battle"]').click();
  await expect.poll(() => page.evaluate(() => window.__snake.state().mode)).toBe('battle');
  await expect(page.locator('#timer-wrap')).toBeVisible();
  await expect(page.locator('#effects')).toContainText('CPU');
  let battle = await page.evaluate(() => window.__snake.state());
  expect(battle.ai.alive).toBe(true);
  await page.evaluate(() => {
    const g = window.__snake.game;
    g.score = 40;
    g.ai.score = 30;
    g.elapsed = g.mode.timeLimit * 1000 - 5;
    window.__snake.step(40);
  });
  await expect(page.locator('#over-modal')).toBeVisible();
  await expect(page.locator('#over-title')).toHaveText('Vittoria!');
  await expect(page.locator('#over-sub')).toContainText('Tu 40 · CPU 30');
  await expect(page.locator('#over-record')).toBeVisible();
  const afterBattle = await page.evaluate(() => ({
    st: window.__snake.state(),
    save: JSON.parse(localStorage.getItem('snake.neon.v1')),
  }));
  expect(afterBattle.st.result).toBe('vittoria');
  expect(afterBattle.save.stats.bestByMode.battle).toBe(40);
  expect(afterBattle.save.achievements.battle).toBeTruthy();
  await page.locator('#over-retry').click();
  await expect.poll(() => page.evaluate(() => window.__snake.state().phase)).toBe('playing');
  await expect.poll(() => page.evaluate(() => window.__snake.state().mode)).toBe('battle');

  /* Ostacoli: 5 frutti = livello successivo, quinto livello = vittoria */
  await page.locator('#menu-btn').click();
  await page.locator('.mode-card[data-mode="obstacles"]').click();
  await expect.poll(() => page.evaluate(() => window.__snake.state().mode)).toBe('obstacles');
  await expect(page.locator('#hud-extra')).toContainText('Livello 1/5');
  const obs = await page.evaluate(() => {
    const g = window.__snake.game;
    return { n: g.obstacles.length, level: g.obstacleLevel };
  });
  expect(obs.level).toBe(1);
  expect(obs.n).toBeGreaterThan(5);
  await page.evaluate(() => {
    const g = window.__snake.game;
    g.obstacleEaten = 4;
    g.eat({ type: 'normal', value: 10 });
  });
  await expect.poll(() => page.evaluate(() => window.__snake.state().obstacleLevel)).toBe(2);
  await expect(page.locator('#hud-extra')).toContainText('Livello 2/5');
  await page.evaluate(() => {
    const g = window.__snake.game;
    g.obstacleLevel = 5;
    g.obstacleEaten = 4;
    g.eat({ type: 'normal', value: 10 });
  });
  await expect(page.locator('#over-modal')).toBeVisible();
  await expect(page.locator('#over-title')).toHaveText('Vittoria!');
  await expect(page.locator('#over-sub')).toHaveText('Giardino completato!');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('snake.neon.v1')).achievements.puzzle)).toBeTruthy();
  await page.locator('#over-menu').click();
  await expect(page.locator('#menu-modal')).toBeVisible();

  /* Daily: seme del giorno, record separato e conteggio giorni */
  await page.locator('#daily-btn').click();
  await expect.poll(() => page.evaluate(() => window.__snake.state().daily)).toBe(true);
  const dailyKey = await page.evaluate(() => window.__snake.state().dailyKey);
  expect(dailyKey).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  await expect(page.locator('#hud-extra')).toContainText('Sfida di oggi');
  await page.evaluate(() => {
    const g = window.__snake.game;
    g.score = 33;
    g.finish('corpo');
  });
  await expect(page.locator('#over-modal')).toBeVisible();
  await expect(page.locator('#over-title')).toHaveText('Fine partita');
  await expect(page.locator('#over-sub')).toContainText('Sfida di oggi');
  const daily = await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem('snake.neon.v1'));
    return { best: save.stats.bestByMode['daily:' + key], days: save.stats.dailyDays, all: Object.keys(save.stats.bestByMode) };
  }, dailyKey);
  expect(daily.best).toBe(33);
  expect(daily.days).toContain(dailyKey);
  expect(daily.all).not.toContain('daily');
  await page.locator('#over-menu').click();
  await expect(page.locator('#daily-sub')).toContainText('33');

  /* Classifica locale */
  await page.locator('#records-btn').click();
  await expect(page.locator('#panel-modal')).toBeVisible();
  await expect(page.locator('#panel-body .records-list li').first()).toBeVisible();
  await expect(page.locator('#panel-body')).toContainText('33');
  await page.keyboard.press('Escape');
  await expect(page.locator('#panel-modal')).toBeHidden();
  await expect(page.locator('#menu-modal')).toBeVisible();

  expect(errors).toEqual([]);
});

test('pannelli: lingua, skin, statistiche, impostazioni e persistenza', async ({ page }) => {
  const errors = collectErrors(page);
  await boot(page);

  /* Impostazioni dal menu: lingua inglese e ritorno al menu */
  await page.locator('#menu-settings-btn').click();
  await expect(page.locator('#panel-modal')).toBeVisible();
  await expect(page.locator('#panel-title')).toHaveText('Impostazioni');
  await page.locator('#opt-lang').selectOption('en');
  await expect(page.locator('#panel-title')).toHaveText('Settings');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#panel-close')).toHaveAttribute('aria-label', 'Close');
  await page.locator('#panel-close').click();
  await expect(page.locator('#panel-modal')).toBeHidden();
  await expect(page.locator('#menu-modal')).toBeVisible();
  await expect(page.locator('#skins-btn')).toContainText('Skins');
  await expect(page.locator('#stats-btn')).toContainText('Stats');

  /* Riduzione effetti, qualità e audio */
  await page.locator('#menu-settings-btn').click();
  await page.locator('#opt-reduced').check();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('snake.neon.v1')).settings.reducedFx)).toBe(true);
  await page.locator('#opt-quality').selectOption('high');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('snake.neon.v1')).settings.quality)).toBe('high');
  await page.locator('#opt-quality').selectOption('auto');
  await expect(page.locator('html')).toHaveAttribute('data-sound', 'on');
  await page.locator('#opt-sound').uncheck();
  await expect(page.locator('html')).toHaveAttribute('data-sound', 'off');
  await page.locator('#opt-sound').check();
  await expect(page.locator('html')).toHaveAttribute('data-sound', 'on');
  await page.locator('#opt-lang').selectOption('it');
  await page.locator('#panel-close').click();

  /* Skin: bloccata, sbloccata con XP, applicata e persistente */
  await page.locator('#skins-btn').click();
  await expect(page.locator('.skin-card')).toHaveCount(5);
  await expect(page.locator('.skin-card[data-skin="neon"]')).toHaveClass(/active/);
  await page.locator('.skin-card[data-skin="ice"]').click();
  await expect(page.locator('#toast')).toContainText('XP');
  await page.evaluate(() => { window.__snake.ui.storage.data.stats.xp = 320; window.__snake.ui.storage.save(); });
  await page.locator('.skin-card[data-skin="ice"]').click();
  await expect(page.locator('.skin-card[data-skin="ice"]')).toHaveClass(/active/);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('snake.neon.v1')).settings.skin)).toBe('ice');
  await page.keyboard.press('Escape');
  await expect(page.locator('#menu-modal')).toBeVisible();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__snake && window.__snake.rendererKind === '3d', null, { timeout: 30_000 });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('snake.neon.v1')).settings.skin)).toBe('ice');
  await page.locator('#skins-btn').click();
  await expect(page.locator('.skin-card[data-skin="ice"]')).toHaveClass(/active/);
  await page.keyboard.press('Escape');

  /* Statistiche: sei carte, otto obiettivi */
  await page.locator('#stats-btn').click();
  await expect(page.locator('.stat-card')).toHaveCount(6);
  await expect(page.locator('.ach')).toHaveCount(8);
  await page.keyboard.press('Escape');
  await expect(page.locator('#panel-modal')).toBeHidden();
  await expect(page.locator('#menu-modal')).toBeVisible();

  expect(errors).toEqual([]);
});

test('touch: d-pad e trascinamento sul prato senza scroll orizzontale', async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.includes('mobile'), 'solo profilo telefono');
  const errors = collectErrors(page);
  await boot(page);

  await expect(page.locator('.dpad')).toBeVisible();
  await expect(page.locator('#board')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  const small = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.dpad-btn')).filter((b) => {
      const r = b.getBoundingClientRect();
      return r.width < 42 || r.height < 42;
    }).length
  );
  expect(small).toBe(0);

  await page.locator('.mode-card[data-mode="classic"]').tap();
  await expect.poll(() => page.evaluate(() => window.__snake.state().phase)).toBe('playing');
  await page.locator('.dpad-btn[data-dir="up"]').tap();
  await expect
    .poll(() => page.evaluate(() => {
      const g = window.__snake.game;
      return g.dir.y === -1 || g.queue.some((q) => q.y === -1);
    }))
    .toBe(true);

  const box = await page.locator('#board').boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.dispatchEvent('#board', 'pointerdown', { pointerId: 9, pointerType: 'touch', clientX: x, clientY: y, isPrimary: true });
  await page.dispatchEvent('#board', 'pointerup', { pointerId: 9, pointerType: 'touch', clientX: x - 70, clientY: y, isPrimary: true });
  await expect
    .poll(() => page.evaluate(() => {
      const g = window.__snake.game;
      return g.dir.x === -1 || g.queue.some((q) => q.x === -1);
    }))
    .toBe(true);

  expect(errors).toEqual([]);
});
