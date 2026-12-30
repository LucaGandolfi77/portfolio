import { expect, test } from '@playwright/test';
import fs from 'node:fs';

const APP = '/projects/genetic-art/index.html';
const POP_KEY = 'pf.genetic.save.v2';

test.use({ locale: 'en-US', video: 'off' });
test.describe.configure({ timeout: 90_000 });

async function boot(page, { theme = 'dark', lang = 'en', clear = true, url = APP, viewport = null } = {}) {
  if (viewport) await page.setViewportSize(viewport);
  await page.addInitScript(({ theme, lang, clear }) => {
    localStorage.setItem('pf.theme', theme);
    localStorage.setItem('pf.lang', lang);
    localStorage.setItem('site_lang', lang);
    if (clear && !sessionStorage.getItem('__ga_cleared')) {
      localStorage.removeItem('pf.genetic.save.v2');
      sessionStorage.setItem('__ga_cleared', '1');
    }
  }, { theme, lang, clear });
  await page.goto(url);
  await page.waitForFunction(() => !!window.__genetic, null, { timeout: 20000 });
}

async function start(page) {
  await page.locator('#heroStartBtn').click();
  await page.waitForFunction(() => window.__genetic.snapshot().heroOpen === false, null, { timeout: 10000 });
  await page.waitForFunction(() => (window.__genetic.stageInfo()?.frames || 0) > 0, null, { timeout: 15000 });
}

async function snapshot(page) {
  return page.evaluate(() => window.__genetic.snapshot());
}

test('desktop: hero, Blender turntable, Liquid Glass shell, evolution, modes, taste, i18n/theme and reset', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.includes('mobile'), 'desktop layout checks');
  const errors = [];
  const external = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (req) => {
    const url = req.url();
    if (url.startsWith('http://127.0.0.1:4173') || url.startsWith('data:') || url.startsWith('blob:')) return;
    external.push(url);
  });

  await boot(page, { viewport: { width: 1280, height: 850 } });
  await expect(page.locator('h1')).toHaveText('GENETIC ART');
  await expect(page.locator('.pf-shell')).toBeVisible();
  await expect(page.locator('#heroOverlay')).toBeVisible();
  await expect(page.locator('#hud')).toBeHidden();
  await expect(page.locator('#heroStartLabel')).toHaveText('Start evolving');
  await expect(page.locator('#heroResume')).toContainText('fresh world');
  await expect(page.locator('#helixFrame')).toHaveAttribute('src', /assets\/genetic\/turntable\/helix-00\.webp/);

  // Blender turntable: keyboard rotation.
  await page.locator('#helixStage').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#helixFrame')).toHaveAttribute('src', /helix-01\.webp/);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#helixFrame')).toHaveAttribute('src', /helix-23\.webp/);

  // Help dialog from the hero.
  await page.click('#heroHelpBtn');
  await expect(page.locator('#helpDialog')).toBeVisible();
  await expect(page.locator('#helpTitle')).toContainText('GUIDE');
  await expect(page.locator('#helpDialog')).toContainText('autopilot');
  await page.click('#helpClose');
  await expect(page.locator('#helpDialog')).toBeHidden();

  // Enter the lab.
  await start(page);
  await expect(page.locator('#heroOverlay')).toBeHidden();
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#stageCanvas')).toBeVisible();
  await expect(page.locator('#btn-evolve')).toBeEnabled();
  await expect(page.locator('.mode-tab[data-mode="evo"]')).toHaveClass(/on/);
  await expect(page.locator('#worldStats')).toHaveText('8 individuals · 0 ❤️');
  await expect(page.locator('#genlabel')).toContainText('Generation 0');
  await expect(page.locator('#dockGen')).toContainText('Generation 0');
  await expect(page.locator('#parentList .parent-chip')).toHaveCount(2);
  await expect(page.locator('#details')).toContainText('inspect its genome');
  let info = await page.evaluate(() => window.__genetic.stageInfo());
  expect(info.renderer).toBe('webgl');
  expect(info.creatures).toBe(8);
  expect(info.mode).toBe('evo');

  // Evolve generation 1.
  await page.click('#btn-evolve');
  await expect(page.locator('#toasts')).toContainText('Generation 1: 8 individuals');
  await page.waitForFunction(() => window.__genetic.snapshot().gen === 1);
  let s = await snapshot(page);
  expect(s.count).toBe(8);
  expect(s.lineage).toBe(16);
  expect(s.dock.length).toBe(0);
  await expect(page.locator('#genlabel')).toContainText('Generation 1');
  const saved1 = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.genetic.save.v2')));
  expect(saved1.v).toBe(2);
  expect(saved1.lineage.individuals.length).toBe(16);
  info = await page.evaluate(() => window.__genetic.stageInfo());
  expect(info.creatures).toBe(8);

  // Random seeds -> generation 2.
  await page.click('#btn-seeds');
  await page.waitForFunction(() => window.__genetic.snapshot().gen === 2);
  s = await snapshot(page);
  expect(s.lineage).toBe(24);
  expect(s.count).toBe(8);

  // Select two parents by clicking the 3D stage (debug selection drives the same handler).
  await page.evaluate(() => {
    const g = window.__genetic;
    g.select(g.state.currentGen[0]);
    g.select(g.state.currentGen[1]);
  });
  await expect(page.locator('#parentList .parent-chip')).toHaveCount(2);
  await expect(page.locator('#details')).toContainText('original seed');
  await page.click('#btn-evolve');
  await page.waitForFunction(() => window.__genetic.snapshot().gen === 3);
  s = await snapshot(page);
  expect(s.lineage).toBe(32);

  const child = await page.evaluate(() => {
    const g = window.__genetic;
    const ind = g.state.individuals.slice().reverse().find((i) => i.p.some((pid) => g.find(pid)));
    g.select(ind.id);
    return { id: ind.id, name: ind.n, parents: ind.p.length, favsBefore: g.state.favs.length, tasteBefore: g.state.taste[0] };
  });
  await expect(page.locator('#dName')).toHaveText(child.name);
  await expect(page.locator('#dSub')).toContainText('Gen 3');
  await expect(page.locator('#score')).not.toHaveText('0.00');
  await expect(page.locator('#dFeatures .fbar')).toHaveCount(6);

  // Like trains the taste and marks a favorite; dislike moves the weights the other way.
  await page.click('[data-act="fav"]');
  await expect(page.locator('[data-act="fav"]')).toContainText('Saved');
  await expect(page.locator('#worldStats')).toContainText('1 ❤️');
  const afterLike = await page.evaluate(() => window.__genetic.snapshot());
  expect(afterLike.favs).toContain(child.id);
  expect(afterLike.taste[0]).not.toBe(child.tasteBefore);
  await page.click('[data-act="dislike"]');
  await expect(page.locator('#toasts')).toContainText('Fitness now values it less');

  // Compare mode with gene spectrogram.
  await page.click('[data-act="compare"]');
  await page.waitForFunction(() => window.__genetic.snapshot().mode === 'compare');
  await expect(page.locator('#specPanel')).toBeVisible();
  await expect(page.locator('#specTitle')).toContainText(child.name);
  const spec = await page.evaluate(() => ({ w: document.getElementById('specCanvas').width, h: document.getElementById('specCanvas').height }));
  expect(spec.w).toBe(760);
  expect(spec.h).toBeGreaterThan(100);
  info = await page.evaluate(() => window.__genetic.stageInfo());
  expect(info.mode).toBe('compare');
  expect(info.creatures).toBeGreaterThanOrEqual(2);
  await page.locator('.mode-tab[data-mode="evo"]').click();
  await page.waitForFunction(() => window.__genetic.snapshot().mode === 'evo');
  await expect(page.locator('#specPanel')).toBeHidden();

  // Genealogy tree: nodes, gradient edges, selected node expansion.
  await page.locator('.mode-tab[data-mode="tree"]').click();
  await page.waitForFunction(() => window.__genetic.snapshot().mode === 'tree');
  info = await page.evaluate(() => window.__genetic.stageInfo());
  expect(info.mode).toBe('tree');
  expect(info.treeNodes).toBe(32);
  expect(info.hasTreeLines).toBe(true);
  await page.evaluate((id) => window.__genetic.handleTreeSelect(id), child.id);
  await expect(page.locator('#dName')).toHaveText(child.name);
  await expect(page.locator('#dSub')).toContainText('Gen 3');

  // Detail view ("View in 3D") and back.
  await page.evaluate((id) => { window.__genetic.select(id); }, child.id);
  await page.click('[data-act="see"]');
  await page.waitForFunction(() => window.__genetic.snapshot().mode === 'detail');
  info = await page.evaluate(() => window.__genetic.stageInfo());
  expect(info.mode).toBe('detail');
  expect(info.creatures).toBe(1);
  await expect(page.locator('#bottom')).toBeHidden();
  await page.click('#dClose');
  await page.waitForFunction(() => window.__genetic.snapshot().mode === 'evo');

  // Diorama with one inhabitant.
  await page.evaluate((id) => window.__genetic.select(id), child.id);
  await page.click('[data-act="diorama"]');
  await expect(page.locator('#toasts')).toContainText('Added to the diorama');
  await page.locator('.mode-tab[data-mode="diorama"]').click();
  await page.waitForFunction(() => window.__genetic.snapshot().mode === 'diorama');
  info = await page.evaluate(() => window.__genetic.stageInfo());
  expect(info.mode).toBe('diorama');
  expect(info.creatures).toBe(1);
  await page.locator('.mode-tab[data-mode="evo"]').click();

  // Language + theme stay owned by the Project Shell.
  await page.locator('.pf-shell__menu-btn').click();
  await page.locator('[data-lang-select]').selectOption('it');
  await expect(page.locator('.mode-tab[data-mode="evo"]')).toContainText('Evoluzione');
  await expect(page.locator('#btn-evolve')).toContainText('EVOLVI');
  await page.keyboard.press('Escape');
  await page.click('#btn-help');
  await expect(page.locator('#helpTitle')).toContainText('GUIDA');
  await page.click('#helpClose');
  await page.locator('.pf-shell__menu-btn').click();
  await page.locator('[data-theme-select]').selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.locator('[data-theme-select]').selectOption('dark');
  await page.locator('[data-lang-select]').selectOption('en');
  await expect(page.locator('.mode-tab[data-mode="evo"]')).toContainText('Evolution');
  await page.keyboard.press('Escape');

  // Reset world with the glass confirmation dialog.
  await page.click('#btn-reset');
  await expect(page.locator('#confirmDialog')).toBeVisible();
  await expect(page.locator('#confirmTitle')).toContainText('new world');
  await page.click('#confirmCancel');
  await expect(page.locator('#confirmDialog')).toBeHidden();
  expect((await snapshot(page)).gen).toBe(3);
  await page.click('#btn-reset');
  await page.click('#confirmOk');
  await page.waitForFunction(() => window.__genetic.snapshot().gen === 0 && window.__genetic.snapshot().lineage === 8);
  s = await snapshot(page);
  expect(s.favs.length).toBe(0);
  expect(s.diorama.length).toBe(0);
  expect(s.mode).toBe('evo');
  expect(s.heroOpen).toBe(false);
  await expect(page.locator('#toasts')).toContainText('New world created');
  const savedReset = await page.evaluate(() => JSON.parse(localStorage.getItem('pf.genetic.save.v2')));
  expect(savedReset.lineage.individuals.length).toBe(8);
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

test('desktop: draw seed, PNG/SVG/JSON export, import, share link, autopilot and persistence', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.includes('mobile'), 'desktop flows');
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await boot(page, { viewport: { width: 1280, height: 850 } });
  await start(page);

  // Draw a seed with two shapes and convert it into a new generation.
  await page.click('#btn-draw');
  await expect(page.locator('#drawDialog')).toBeVisible();
  const box = await page.locator('#drawCanvas').boundingBox();
  const drawOrb = async () => {
    await page.locator('.tool-btn[data-tool="orb"]').click();
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.5 + 14, box.y + box.height * 0.5 + 10, { steps: 3 });
    await page.mouse.up();
  };
  await drawOrb();
  await page.locator('.tool-btn[data-tool="ring"]').click();
  await page.mouse.move(box.x + box.width * 0.72, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.76, box.y + box.height * 0.52, { steps: 2 });
  await page.mouse.up();
  await expect(page.locator('#drawInfo')).toContainText('2 shapes');
  await page.click('#drawClear');
  await expect(page.locator('#drawInfo')).toContainText('0 shapes');
  await drawOrb();
  await page.locator('.tool-btn[data-tool="crystal"]').click();
  await page.mouse.move(box.x + box.width * 0.78, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.52, { steps: 2 });
  await page.mouse.up();
  await expect(page.locator('#drawInfo')).toContainText('2 shapes');
  await page.click('#drawOk');
  await expect(page.locator('#drawDialog')).toBeHidden();
  await page.waitForFunction(() => window.__genetic.snapshot().gen === 1);
  await expect(page.locator('#toasts')).toContainText('Seeds converted into a new generation');
  const drawn = await page.evaluate(() => {
    const g = window.__genetic;
    const id = g.state.currentGen[0];
    const ind = g.find(id);
    const rows = [];
    for (let i = 0; i < 24; i++) {
      const t = ind.g[i * 12];
      if (t >= 0) rows.push({ i, t, p: ind.g[i * 12 + 1] });
    }
    return { id, name: ind.n, rows, lineage: g.state.individuals.length };
  });
  expect(drawn.rows.length).toBe(2);
  expect(drawn.rows[0].i).toBe(0);
  expect(drawn.rows[0].t).toBe(0);
  expect(drawn.rows[0].p).toBe(-1);
  expect(drawn.rows.some((r) => r.t === 4)).toBe(true);
  expect(drawn.lineage).toBe(16);

  // Select the drawn creature for exports.
  await page.evaluate((id) => window.__genetic.select(id), drawn.id);
  await expect(page.locator('#dName')).toHaveText(drawn.name);

  // SVG export (vector, self-contained).
  const [svgDl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="svg"]')]);
  expect(svgDl.suggestedFilename()).toMatch(/\.svg$/);
  const svgPath = await svgDl.path();
  const svgText = fs.readFileSync(svgPath, 'utf8');
  expect(svgText).toMatch(/^<svg /);
  expect(svgText).toContain('</svg>');
  expect(svgText).toContain(drawn.name.replace(/&/g, '&amp;'));
  expect(svgText).toContain('<circle');
  await expect(page.locator('#toasts')).toContainText('SVG exported');

  // Genome JSON export.
  const [jsonDl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="file"]')]);
  expect(jsonDl.suggestedFilename()).toMatch(/\.ga\.json$/);
  const jsonPath = await jsonDl.path();
  const genomeFile = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  expect(genomeFile.app).toBe('genetic-art');
  expect(genomeFile.version).toBe(2);
  expect(genomeFile.genome.length).toBe(24 * 12);
  expect(genomeFile.name).toBe(drawn.name);
  await expect(page.locator('#toasts')).toContainText('Genome exported');

  // PNG export from the Three.js renderer.
  const [pngDl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="png"]')]);
  expect(pngDl.suggestedFilename()).toMatch(/\.png$/);
  const pngPath = await pngDl.path();
  const png = fs.readFileSync(pngPath);
  expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect(png.length).toBeGreaterThan(5000);
  await expect(page.locator('#toasts')).toContainText('PNG exported');
  const afterExport = await page.evaluate(() => window.__genetic.stageInfo());
  expect(afterExport.mode).toBe('evo');
  expect(afterExport.creatures).toBe(8);

  // Import the exported genome file: new individual in detail view.
  await page.setInputFiles('#genomeFile', jsonPath);
  await page.waitForFunction(() => window.__genetic.snapshot().mode === 'detail' && window.__genetic.snapshot().lineage === 17);
  await expect(page.locator('#dName')).toHaveText(drawn.name);
  await expect(page.locator('#toasts')).toContainText('imported from file');
  const importedId = await page.evaluate(() => window.__genetic.snapshot().selectedId);

  // Invalid genome file is rejected with a toast.
  await page.setInputFiles('#genomeFile', { name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":"world"}') });
  await expect(page.locator('#toasts')).toContainText('Invalid genome file');
  expect((await snapshot(page)).lineage).toBe(17);

  // Share link -> clipboard -> deep link opens in detail mode and imports the creature.
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate((id) => window.__genetic.select(id), drawn.id);
  await page.click('[data-act="link"]');
  await expect(page.locator('#toasts')).toContainText('Link copied');
  const shareUrl = await page.evaluate(() => navigator.clipboard.readText());
  expect(shareUrl).toContain('#');
  const hash = shareUrl.split('#')[1];
  expect(hash.length).toBeGreaterThan(40);
  const linkPage = await page.context().newPage();
  const linkErrors = [];
  linkPage.on('pageerror', (e) => linkErrors.push(e.message));
  await linkPage.addInitScript(() => { localStorage.setItem('pf.theme', 'dark'); localStorage.setItem('pf.lang', 'en'); });
  await linkPage.goto(`${APP}#${hash}`);
  await linkPage.waitForFunction(() => !!window.__genetic, null, { timeout: 20000 });
  await linkPage.waitForFunction(() => window.__genetic.snapshot().mode === 'detail' && window.__genetic.snapshot().heroOpen === false, null, { timeout: 10000 });
  const sLink = await linkPage.evaluate(() => window.__genetic.snapshot());
  expect(sLink.lineage).toBe(18);
  expect(sLink.favs).toContain(sLink.selectedId);
  expect(linkPage.url().includes('#')).toBe(false);
  await expect(linkPage.locator('#dName')).toHaveText(/^[A-Z][a-z]+ [A-Z][a-z]+ f\.\d+$/);
  expect(linkErrors).toEqual([]);
  await linkPage.close();
  void importedId;

  // Autopilot: evolves by itself at the chosen speed and stops when toggled off.
  await page.evaluate(() => { window.__genetic.setMode('evo'); window.__genetic.setSetting('speed', 1200); });
  await page.waitForFunction(() => window.__genetic.snapshot().mode === 'evo');
  const genBeforeAuto = (await snapshot(page)).gen;
  await page.click('#btn-auto');
  await page.waitForFunction((g0) => window.__genetic.snapshot().gen > g0, genBeforeAuto, { timeout: 8000 });
  await page.click('#btn-auto');
  const genAfterAuto = (await snapshot(page)).gen;
  await page.waitForTimeout(1600);
  expect((await snapshot(page)).gen).toBe(genAfterAuto);
  expect(genAfterAuto).toBeGreaterThan(genBeforeAuto);

  // Reload keeps the lineage, favorites and settings; hero offers "Continue evolution".
  const beforeReload = await snapshot(page);
  await page.reload();
  await page.waitForFunction(() => !!window.__genetic, null, { timeout: 20000 });
  await expect(page.locator('#heroStartLabel')).toHaveText('Continue evolution');
  await expect(page.locator('#heroResume')).toContainText('Lineage found');
  await expect(page.locator('#heroResume')).toContainText(`generation ${beforeReload.gen}`);
  await start(page);
  const afterReload = await snapshot(page);
  expect(afterReload.gen).toBe(beforeReload.gen);
  expect(afterReload.lineage).toBe(beforeReload.lineage);
  expect(afterReload.favs.length).toBe(beforeReload.favs.length);
  expect(afterReload.settings.speed).toBe(1200);
  expect(errors).toEqual([]);
});

test('desktop: legacy ga_* localStorage keys migrate automatically into v2', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name.includes('mobile'), 'desktop storage check');
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await boot(page, { viewport: { width: 1280, height: 850 } });
  await start(page);
  const legacy = await page.evaluate(() => {
    const v2 = JSON.parse(localStorage.getItem('pf.genetic.save.v2'));
    const inds = v2.lineage.individuals.slice(0, 6);
    const ids = inds.map((i) => i.id);
    const data = {
      lineage: { individuals: inds, nextId: Math.max(...ids) + 1, gen: 1 },
      taste: [2, 1.2, 1, 1, 1, 0.8],
      favs: [ids[0]],
      diorama: [ids[1]],
      settings: { mutRate: 0.6, pop: 6, sound: false, speed: 2200 }
    };
    localStorage.removeItem('pf.genetic.save.v2');
    localStorage.setItem('ga_lineage', JSON.stringify(data.lineage));
    localStorage.setItem('ga_taste', JSON.stringify(data.taste));
    localStorage.setItem('ga_favs', JSON.stringify(data.favs));
    localStorage.setItem('ga_diorama', JSON.stringify(data.diorama));
    localStorage.setItem('ga_settings', JSON.stringify(data.settings));
    return { ids, count: inds.length };
  });
  await page.reload();
  await page.waitForFunction(() => !!window.__genetic, null, { timeout: 20000 });
  await expect(page.locator('#heroStartLabel')).toHaveText('Continue evolution');
  await start(page);
  const s = await snapshot(page);
  expect(s.lineage).toBe(legacy.count);
  expect(s.favs).toEqual([legacy.ids[0]]);
  expect(s.diorama).toEqual([legacy.ids[1]]);
  expect(s.taste[0]).toBe(2);
  expect(s.settings).toMatchObject({ mutRate: 0.6, pop: 6, sound: false, speed: 2200 });
  const keys = await page.evaluate(() => ({
    v2: !!localStorage.getItem('pf.genetic.save.v2'),
    legacy: ['ga_lineage', 'ga_taste', 'ga_favs', 'ga_diorama', 'ga_settings'].filter((k) => localStorage.getItem(k) !== null)
  }));
  expect(keys.v2).toBe(true);
  expect(keys.legacy).toEqual([]);
  await expect(page.locator('#btn-sound')).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);
});

test('mobile: hero, touch turntable, bottom sheet, compare spectrogram and draw dialog', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile project only');
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await boot(page, { viewport: { width: 390, height: 844 } });
  await expect(page.locator('#heroOverlay')).toBeVisible();
  await expect(page.locator('h1')).toHaveText('GENETIC ART');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

  // Touch drag on the Blender turntable changes the frame.
  const stageBox = await page.locator('#helixStage').boundingBox();
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const startFrame = await page.locator('#helixFrame').getAttribute('src');
  const cx = stageBox.x + stageBox.width / 2, cy = stageBox.y + stageBox.height / 2;
  await touch('touchStart', [{ x: cx, y: cy, id: 1 }]);
  await touch('touchMove', [{ x: cx + 60, y: cy, id: 1 }]);
  await touch('touchMove', [{ x: cx + 120, y: cy, id: 1 }]);
  await touch('touchEnd', []);
  await expect(page.locator('#helixFrame')).not.toHaveAttribute('src', startFrame);

  // Enter the lab.
  await page.locator('#heroStartBtn').tap();
  await page.waitForFunction(() => window.__genetic.snapshot().heroOpen === false, null, { timeout: 10000 });
  await page.waitForFunction(() => (window.__genetic.stageInfo()?.frames || 0) > 0, null, { timeout: 15000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  await expect(page.locator('#topBar')).toBeVisible();
  await expect(page.locator('#stageCanvas')).toBeVisible();
  await expect(page.locator('.sheet-tabs')).toBeVisible();
  await expect(page.locator('#dock')).toBeVisible();
  await expect(page.locator('.sheet-tab[data-sheet="details"]')).toBeVisible();
  await expect(page.locator('#details')).toBeHidden();

  // Two top parents are pre-selected; select another creature and inspect it in the details sheet.
  await page.evaluate(() => { const g = window.__genetic; const id = g.state.currentGen.find((x) => !g.state.dock.includes(x)); g.select(id); });
  await expect(page.locator('#parentList .parent-chip')).toHaveCount(2);
  await page.locator('.sheet-tab[data-sheet="details"]').tap();
  await expect(page.locator('#details')).toBeVisible();
  await expect(page.locator('#dock')).toBeHidden();
  const name0 = await page.locator('#dName').textContent();
  expect(name0.length).toBeGreaterThan(4);
  await page.locator('.sheet-tab[data-sheet="dock"]').tap();
  await expect(page.locator('#dock')).toBeVisible();

  // Evolve, select a child, open the compare spectrogram.
  await page.locator('#btn-evolve').tap();
  await page.waitForFunction(() => window.__genetic.snapshot().gen === 1);
  const childId = await page.evaluate(() => {
    const g = window.__genetic;
    const ind = g.state.individuals.slice().reverse().find((i) => i.p.some((pid) => g.find(pid)));
    g.select(ind.id);
    return ind.id;
  });
  await page.locator('.sheet-tab[data-sheet="details"]').tap();
  await expect(page.locator('[data-act="compare"]')).toBeVisible();
  await page.locator('[data-act="compare"]').tap();
  await page.waitForFunction(() => window.__genetic.snapshot().mode === 'compare');
  await expect(page.locator('#specPanel')).toBeVisible();
  const specBox = await page.locator('#specPanel').boundingBox();
  expect(specBox.x).toBeGreaterThanOrEqual(0);
  expect(specBox.x + specBox.width).toBeLessThanOrEqual(391);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

  // Back to Evolution, open the draw dialog and draw with touch.
  await page.locator('.mode-tab[data-mode="evo"]').tap();
  await page.waitForFunction(() => window.__genetic.snapshot().mode === 'evo');
  await page.locator('.sheet-tab[data-sheet="dock"]').tap();
  await page.locator('#btn-draw').tap();
  await expect(page.locator('#drawDialog')).toBeVisible();
  const cardBox = await page.locator('#drawDialog .dialog-card').boundingBox();
  expect(cardBox.x).toBeGreaterThanOrEqual(0);
  expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(391);
  await page.locator('#drawCanvas').scrollIntoViewIfNeeded();
  const cbox = await page.locator('#drawCanvas').boundingBox();
  const px = cbox.x + cbox.width * 0.5, py = cbox.y + cbox.height * 0.5;
  await touch('touchStart', [{ x: px, y: py, id: 2 }]);
  await touch('touchMove', [{ x: px + 24, y: py + 16, id: 2 }]);
  await touch('touchEnd', []);
  await expect(page.locator('#drawInfo')).toContainText('1 shape');
  await page.locator('#drawOk').tap();
  await expect(page.locator('#drawDialog')).toBeHidden();
  await page.waitForFunction(() => window.__genetic.snapshot().gen === 2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});
