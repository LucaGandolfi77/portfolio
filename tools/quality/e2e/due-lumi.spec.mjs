import { expect, test } from '@playwright/test';

const APP = '/projects/due-lumi/';

test.describe.configure({ mode: 'serial', timeout: 60000 });

async function openApp(page) {
  await page.goto(APP);
  await page.waitForFunction(() => window.__dueLumi && window.__dueLumi.ready);
}

const getState = (page) => page.evaluate(() => window.__dueLumi.getState());

async function skipIntro(page) {
  for (let i = 0; i < 25; i += 1) {
    const s = await getState(page);
    if (s.phase === 'overworld') return;
    await page.keyboard.press('KeyZ');
    await page.waitForTimeout(70);
  }
  await page.waitForFunction(() => window.__dueLumi.getState().phase === 'overworld');
}

async function startJourney(page) {
  await page.click('#titleStart');
  await page.waitForFunction(() => window.__dueLumi.getState().phase === 'story');
  await skipIntro(page);
}

async function advanceDialogue(page) {
  for (let i = 0; i < 14; i += 1) {
    const s = await getState(page);
    if (!s.dialogue.visible) return;
    await page.keyboard.press('KeyZ');
    await page.waitForTimeout(80);
  }
}

test('titolo: vetro Liquid Glass, diorama Blender e fallback progressivo', async ({ page, isMobile }) => {
  const errors = [];
  const external = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (url.origin !== 'http://127.0.0.1:4173') external.push(req.url());
  });
  await openApp(page);
  await expect(page.locator('h1')).toHaveText('I Due Lumi');
  await expect(page.locator('#titleStart')).toBeVisible();
  await expect(page.locator('#titleNew')).toBeHidden();
  await expect(page.locator('#titleSaveInfo')).toHaveText('');
  await expect(page.locator('.lumi-stage__details img')).toHaveCount(3);
  await expect(page.locator('#titleStage')).toHaveAttribute('data-engine', /^(webgl|frames|still)$/);
  await page.waitForTimeout(1500);

  const engine = await page.locator('#titleStage').getAttribute('data-engine');
  expect(['webgl', 'frames', 'still']).toContain(engine);
  if (engine === 'webgl') {
    await expect(page.locator('.lumi-viewer-canvas')).toHaveCount(1);
  } else {
    await expect(page.locator('#titleModel')).toBeVisible();
    const natural = await page.locator('#titleModel').evaluate((img) => ({ w: img.naturalWidth, h: img.naturalHeight }));
    expect(natural.w).toBeGreaterThan(0);
  }

  if (!isMobile && engine === 'frames') {
    const before = await page.locator('#titleModel').getAttribute('src');
    expect(before).toContain('turntable/due-lumi-');
    const box = await page.locator('#titleArt').boundingBox();
    await page.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.18, box.y + box.height * 0.5, { steps: 8 });
    await page.mouse.up();
    await expect.poll(async () => page.locator('#titleModel').getAttribute('src')).not.toBe(before);
    await expect(page.locator('#titleModel')).toHaveAttribute('src', /turntable\/due-lumi-\d\d\.webp/);
  }

  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});

test('viaggio: intro, movimento, memoria, dialogo NPC e Continua dopo reload', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openApp(page);
  await startJourney(page);
  let s = await getState(page);
  expect(s.phase).toBe('overworld');
  expect(s.room).toBe('hubA');
  expect(s.zone).toBe('hub');
  expect(s.chapter).toBe(1);
  expect(s.memories).toEqual([]);
  expect(s.inventory).toEqual(['miele']);
  await expect(page.locator('#zoneName')).not.toHaveText('');
  await expect(page.locator('#chapterChip')).not.toHaveText('');
  await expect.poll(async () => (await getState(page)).hasSave, { timeout: 3000 }).toBe(true);
  await expect(page.locator('.lumi-memory')).toHaveCount(12);

  // Walk right into the first memory; the dialogue stops the player.
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await getState(page)).dialogue.visible, { timeout: 9000 }).toBe(true);
  await page.keyboard.up('ArrowRight');
  s = await getState(page);
  expect(s.memories).toEqual([1]);
  expect(s.stageState).toBe('dialogue');
  expect(s.player.x).toBeGreaterThan(290);
  await expect(page.locator('#dlg')).toBeVisible();
  await expect(page.locator('#dlgname')).toBeHidden();
  await expect(page.locator('.lumi-memory.is-found')).toHaveCount(1);
  await expect(page.locator('#memoryCount')).toHaveText('1/12');
  await advanceDialogue(page);
  await expect(page.locator('#dlg')).toBeHidden();
  expect((await getState(page)).stageState).toBe('explore');

  // Talk to Grandmother / Nonna and receive moon honey.
  await page.evaluate(() => window.__dueLumi.teleport('hubA', 120, 92));
  await page.waitForTimeout(120);
  await page.keyboard.press('KeyZ');
  await expect.poll(async () => (await getState(page)).dialogue.visible, { timeout: 2500 }).toBe(true);
  await expect(page.locator('#dlgname')).toBeVisible();
  expect((await page.locator('#dlgname').textContent()).trim().length).toBeGreaterThan(2);
  await advanceDialogue(page);
  s = await getState(page);
  expect(s.inventory.filter((id) => id === 'miele').length).toBe(2);
  expect(s.flags.dlg_nonna).toBe(1);
  expect(s.flags.item_nonna).toBe(true);

  // Save, reload and continue from the title card.
  await page.evaluate(() => window.__dueLumi.save());
  const before = await getState(page);
  expect(before.hasSave).toBe(true);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__dueLumi && window.__dueLumi.ready);
  await expect(page.locator('#titleNew')).toBeVisible();
  await expect(page.locator('#titleStartLabel')).not.toHaveText('');
  await expect(page.locator('#titleSaveInfo')).toContainText('1/12');
  await page.click('#titleStart');
  await page.waitForFunction(() => window.__dueLumi.getState().phase === 'overworld');
  s = await getState(page);
  expect(s.room).toBe('hubA');
  expect(s.memories).toEqual([1]);
  expect(s.inventory.filter((id) => id === 'miele').length).toBe(2);
  expect(s.flags.dlg_nonna).toBe(1);
  expect(Math.abs(s.player.x - before.player.x)).toBeLessThan(2);
  expect(Math.abs(s.player.y - before.player.y)).toBeLessThan(2);
  expect(errors).toEqual([]);
});

test('menu: pausa, inventario, impostazioni, audio e lingua', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openApp(page);
  await startJourney(page);

  await page.click('#inventoryBtn');
  await expect(page.locator('#menu')).toBeVisible();
  expect((await getState(page)).menuTab).toBe('inventory');
  await expect(page.locator('.lumi-inv__item')).toHaveCount(1);
  await page.locator('[data-action="use"]').first().click();
  await expect(page.locator('.lumi-empty')).toBeVisible();
  expect((await getState(page)).inventory).toEqual([]);
  await page.locator('.lumi-menu__close').click();
  await expect(page.locator('#menu')).toBeHidden();

  await page.click('#pauseBtn');
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('.lumi-objective')).not.toHaveText('');
  await page.keyboard.press('Escape');
  await expect(page.locator('#menu')).toBeHidden();
  expect((await getState(page)).menuOpen).toBe(false);
  expect((await getState(page)).stageState).toBe('explore');

  // X opens the pause menu, Enter too; Escape closes.
  await page.keyboard.press('KeyX');
  await expect(page.locator('#menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#menu')).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(page.locator('#menu')).toBeVisible();
  await page.locator('[data-action="resume"]').click();
  await expect(page.locator('#menu')).toBeHidden();

  // Settings: mute toggle, language switch and confirmation flow.
  await page.click('#pauseBtn');
  await page.locator('[data-action="tab"][data-tab="settings"]').click();
  await expect(page.locator('.lumi-toggle')).toBeVisible();
  const beforeMute = (await getState(page)).muted;
  await page.locator('[data-action="mute"]').click();
  await expect.poll(async () => (await getState(page)).muted).toBe(!beforeMute);
  await expect(page.locator('.lumi-toggle')).toHaveAttribute('aria-pressed', String(!beforeMute));
  await page.locator('[data-action="mute"]').click();
  await expect.poll(async () => (await getState(page)).muted).toBe(beforeMute);

  await page.locator('[data-action="lang"][data-lang="it"]').click();
  await expect.poll(async () => (await getState(page)).lang).toBe('it');
  await expect(page.locator('#zoneName')).toHaveText('Casa di Nonna');
  await expect(page.locator('#menuTitle')).toHaveText('Menu di gioco');
  await page.locator('[data-action="lang"][data-lang="en"]').click();
  await expect.poll(async () => (await getState(page)).lang).toBe('en');
  await expect(page.locator('#zoneName')).toContainText('Grandmother');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  await page.locator('[data-action="new"]').click();
  await expect(page.locator('.lumi-confirm')).toBeVisible();
  await page.locator('[data-action="cancel-confirm"]').click();
  await expect(page.locator('.lumi-confirm')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.locator('#menu')).toBeHidden();

  // Pause freezes movement.
  const x0 = (await getState(page)).player.x;
  await page.keyboard.press('Enter');
  await expect(page.locator('#menu')).toBeVisible();
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(320);
  await page.keyboard.up('ArrowRight');
  expect((await getState(page)).player.x).toBe(x0);
  await page.keyboard.press('Escape');
  expect(errors).toEqual([]);
});

test('battaglia: turni, vittoria e ricompensa', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openApp(page);
  await startJourney(page);
  await page.evaluate(() => window.__dueLumi.teleport('meadow2', 314, 96));
  await expect.poll(async () => (await getState(page)).battle !== null, { timeout: 3000 }).toBe(true);
  let s = await getState(page);
  expect(s.battle.enemy).toBe('ombra');
  expect(s.battle.eMaxLife).toBe(18);
  expect(s.stageState).toBe('battle');
  await expect(page.locator('#stageStateLabel')).toHaveAttribute('data-state', 'battle');
  await expect.poll(async () => {
    const b = (await getState(page)).battle;
    return b ? b.phase : 'done';
  }, { timeout: 5000 }).not.toBe('intro');

  for (let i = 0; i < 120; i += 1) {
    s = await getState(page);
    if (!s.battle) break;
    if (s.battle.phase === 'player') await page.keyboard.press('KeyZ');
    await page.waitForTimeout(90);
  }
  s = await getState(page);
  expect(s.battle).toBeNull();
  expect(s.flags.boss_ombra).toBe(true);
  expect(s.stageState).toBe('explore');
  expect(s.player.life).toBeGreaterThanOrEqual(18);
  expect(s.player.life).toBeLessThanOrEqual(s.player.maxLife);
  await expect(page.locator('#stageStateLabel')).toHaveAttribute('data-state', 'explore');
  expect(errors).toEqual([]);
});

test('mobile e accessibilità: layout, target, touch e dialoghi al tocco', async ({ page, isMobile, hasTouch }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openApp(page);
  const overflowTitle = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflowTitle).toBeLessThanOrEqual(1);
  const startBox = await page.locator('#titleStart').boundingBox();
  expect(startBox.height).toBeGreaterThanOrEqual(44);
  await expect(page.locator('#titleArt')).toHaveAttribute('aria-label', /.+/);
  expect(await page.locator('.pf-skip').count()).toBe(1);

  await startJourney(page);
  const overflowGame = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflowGame).toBeLessThanOrEqual(1);
  const canvas = await page.locator('#c').boundingBox();
  expect(canvas.width).toBeGreaterThan(240);
  expect(canvas.height).toBeGreaterThan(160);

  if (isMobile || hasTouch) {
    await expect(page.locator('#touch')).toBeVisible();
    const touch = await page.locator('#touch').boundingBox();
    expect(touch.y).toBeGreaterThanOrEqual(canvas.y + canvas.height - 2);
    for (const selector of ['.dbtn.up', '.dbtn.down', '.abtn[data-key="a"]', '.abtn[data-key="b"]']) {
      const box = await page.locator(selector).boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(40);
      expect(box.height).toBeGreaterThanOrEqual(40);
    }
    const before = (await getState(page)).player.x;
    await page.locator('.dbtn.right').dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch', button: 0 });
    await page.waitForTimeout(700);
    await page.locator('.dbtn.right').dispatchEvent('pointerup', { pointerId: 7, pointerType: 'touch', button: 0 });
    await page.waitForTimeout(80);
    expect((await getState(page)).player.x).toBeGreaterThan(before + 15);

    // Tap A near Grandmother to open the dialogue and tap the panel to advance.
    await page.evaluate(() => window.__dueLumi.teleport('hubA', 120, 92));
    await page.waitForTimeout(120);
    await page.locator('.abtn[data-key="a"]').tap();
    await expect.poll(async () => (await getState(page)).dialogue.visible, { timeout: 2500 }).toBe(true);
    for (let i = 0; i < 8; i += 1) {
      const s = await getState(page);
      if (!s.dialogue.visible) break;
      await page.locator('#dlg').tap({ position: { x: 18, y: 18 } });
      await page.waitForTimeout(90);
    }
    expect((await getState(page)).dialogue.visible).toBe(false);
  } else {
    await expect(page.locator('#touch')).toBeHidden();
  }
  expect(errors).toEqual([]);
});

test('PWA offline e pagina legacy locale', async ({ page }) => {
  await openApp(page);
  const sw = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { supported: false };
    const registration = await navigator.serviceWorker.ready;
    const keys = await caches.keys();
    let cached = 0;
    for (const key of keys) {
      const cache = await caches.open(key);
      cached += (await cache.keys()).length;
    }
    return { supported: true, active: !!registration.active, keys, cached };
  });
  expect(sw.supported).toBe(true);
  expect(sw.active).toBe(true);
  expect(sw.keys.some((key) => key.indexOf('due-lumi--0.2.0--') === 0)).toBe(true);
  expect(sw.cached).toBeGreaterThan(50);

  await page.context().setOffline(true);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__dueLumi && window.__dueLumi.ready, null, { timeout: 12000 });
  await expect(page.locator('h1')).toHaveText('I Due Lumi');
  await expect(page.locator('#titleStart')).toBeVisible();
  await page.context().setOffline(false);

  const legacy = await page.context().newPage();
  const errors = [];
  const external = [];
  legacy.on('pageerror', (error) => errors.push(error.message));
  legacy.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  legacy.on('request', (req) => {
    const url = new URL(req.url());
    if (url.origin !== 'http://127.0.0.1:4173') external.push(req.url());
  });
  await legacy.goto('/projects/due-lumi/legacy-due-lumi.html');
  await expect(legacy.locator('h1')).toHaveText('Lanterne di Vetro');
  await expect(legacy.locator('a.legacy-btn').first()).toHaveAttribute('href', './index.html');
  await expect(legacy.locator('.legacy-art')).toHaveJSProperty('complete', true);
  expect(external).toEqual([]);
  await legacy.locator('a.legacy-btn').first().click();
  await legacy.waitForFunction(() => window.__dueLumi && window.__dueLumi.ready);
  await expect(legacy.locator('h1')).toHaveText('I Due Lumi');
  expect(errors).toEqual([]);
  await legacy.close();
});
