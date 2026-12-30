import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import { lightGL } from './helpers/light-gl.mjs';

const APP = '/projects/alcohol-tracker/';
const STATE_KEY = 'pf.alcohol-tracker.state';

test.describe.configure({ mode: 'serial' });
test.setTimeout(90_000);
test.use({ serviceWorkers: 'block' });

function isMobile(testInfo) {
  return testInfo.project.name.includes('mobile');
}

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    if (/AudioContext was not allowed to start/i.test(text)) return;
    errors.push(text);
  });
  return errors;
}

function profile(overrides = {}) {
  return { sex: 'male', weight: 70, height: 175, age: 30, metab: 'medium', ...overrides };
}

function prefs(overrides = {}) {
  return { limit: 0.5, quality: 'high', reducedMotion: false, ...overrides };
}

function beer(minutesAgo, id = `beer_${minutesAgo}_${Math.random().toString(36).slice(2, 6)}`) {
  return {
    id,
    food: false,
    drinkId: 'beer-small',
    em: '🍺',
    nm: 'Birra piccola',
    vol: 330,
    abv: 4.7,
    grams: 12.23739,
    t: new Date(Date.now() - minutesAgo * 60000).toISOString()
  };
}

function meal(minutesAgo, factor = 0.7, id = `meal_${minutesAgo}`) {
  return {
    id,
    food: true,
    foodFactor: factor,
    em: '🍽️',
    grams: 0,
    t: new Date(Date.now() - minutesAgo * 60000).toISOString()
  };
}

function makeState(overrides = {}) {
  return {
    version: 2,
    profile: profile(overrides.profile || {}),
    items: overrides.items || [],
    favs: overrides.favs || [],
    customDrinks: overrides.customDrinks || [],
    prefs: prefs(overrides.prefs || {})
  };
}

async function openApp(page, options = {}) {
  await lightGL(page, 20);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(({ state, lang, theme, seed }) => {
    try {
      localStorage.setItem('pf.lang', lang || 'it');
      localStorage.setItem('pf.theme', theme || 'dark');
      if (seed && !localStorage.getItem('pf.alcohol-tracker.state')) {
        localStorage.setItem('pf.alcohol-tracker.state', JSON.stringify(state));
      }
    } catch (err) { /* ignore */ }
  }, { state: options.state || null, lang: options.lang || 'it', theme: options.theme || 'dark', seed: Boolean(options.state) });
  page.setDefaultTimeout(15000);
  await page.goto(`${APP}index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__ALCO__, null, { timeout: 15000 });
}

async function waitScene(page) {
  await page.waitForFunction(() => {
    const d = window.__ALCO__ && window.__ALCO__.sceneDebug();
    return Boolean(d && d.loaded);
  }, null, { timeout: 25000 });
}

async function saveProfileUi(page, { weight = '70', height = '175', age = '30', sex = 'male', metab = 'medium' } = {}) {
  if (sex === 'female') await page.locator('.al-sexbtn[data-sex="female"]').click();
  await page.fill('#weight', weight);
  await page.fill('#height', height);
  await page.fill('#age', age);
  await page.selectOption('#metab', metab);
  await page.click('#saveProfile');
}

async function stored(page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)), STATE_KEY);
}

test('onboarding: validation, underage block, profile, Project Shell, glass, theme and language', async ({ page }) => {
  const errors = collectErrors(page);
  const external = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.origin !== 'http://127.0.0.1:4173') external.push(request.url());
  });
  await openApp(page);

  await expect(page.locator('.pf-shell__title')).toHaveText('AlcoTracker');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('h1')).toHaveText('AlcoTracker');
  await expect(page.locator('#profileCard')).toBeVisible();
  await expect(page.locator('#mainGrid')).toBeHidden();
  await expect(page.locator('#app')).toHaveAttribute('data-view', 'onboarding');

  const meta = await page.evaluate(() => {
    const glass = getComputedStyle(document.querySelector('.al-profile'));
    return {
      backdrop: glass.backdropFilter || glass.webkitBackdropFilter || '',
      radius: parseFloat(glass.borderRadius),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      theme: document.documentElement.dataset.theme,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      viewport: document.querySelector('meta[name="viewport"]').content,
      manifest: document.querySelector('link[rel="manifest"]').getAttribute('href')
    };
  });
  expect(meta.backdrop).toContain('blur');
  expect(meta.radius).toBeGreaterThanOrEqual(20);
  expect(meta.overflow).toBeLessThanOrEqual(1);
  expect(meta.theme).toBe('dark');
  expect(meta.bodyBg).toBe('rgb(11, 9, 8)');
  expect(meta.viewport).not.toContain('user-scalable=no');
  expect(meta.viewport).not.toContain('maximum-scale=1');
  expect(meta.manifest).toBe('./manifest.webmanifest');

  // Invalid profile fields show inline errors, not just a toast.
  await page.fill('#weight', '12');
  await page.fill('#height', '300');
  await page.fill('#age', '12.5');
  await page.click('#saveProfile');
  await expect(page.locator('#profileError')).toBeVisible();
  await expect(page.locator('#profileError')).toHaveText('Inserisci un peso tra 30 e 250 kg.');
  await expect(page.locator('#mainGrid')).toBeHidden();

  // Underage profile is blocked with a blocking dialog.
  await saveProfileUi(page, { age: '16' });
  await expect(page.locator('#underage')).toBeVisible();
  await expect(page.locator('#underageTitle')).toHaveText('Vietato bere ai minorenni');
  await expect(page.locator('#mainGrid')).toBeHidden();
  expect((await stored(page)).profile.age).toBe(16);
  await page.keyboard.press('Escape');
  await expect(page.locator('#underage')).toBeVisible();
  await page.click('#underageEdit');
  await expect(page.locator('#underage')).toBeHidden();
  await expect(page.locator('#profileCard')).toBeVisible();
  await page.fill('#age', '30');
  await saveProfileUi(page, { age: '30', weight: '82', height: '181', metab: 'fast' });
  await expect(page.locator('#mainGrid')).toBeVisible();
  await expect(page.locator('#profileCard')).toBeHidden();
  await expect(page.locator('#profileBar')).toBeVisible();
  await expect(page.locator('#profileName')).toContainText('82 kg');
  await expect(page.locator('#profileSub')).toContainText('181 cm');
  await expect(page.locator('#bacNow')).toHaveText('0,00');
  await expect(page.locator('#bacState')).toHaveText('Nessun dato');
  const saved = await stored(page);
  expect(saved.profile).toEqual({ sex: 'male', weight: 82, height: 181, age: 30, metab: 'fast' });

  // Info modal with focus trap / Escape.
  await page.click('#infoBtn');
  await expect(page.locator('#infoModal')).toBeVisible();
  await expect(page.locator('#infoTitle')).toHaveText('Come funziona la stima');
  await page.keyboard.press('Escape');
  await expect(page.locator('#infoModal')).toBeHidden();

  // Theme via Project Shell.
  await page.locator('.pf-shell__menu-btn').click();
  await page.locator('[data-theme-select]').selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(243, 237, 228)');
  await page.locator('[data-theme-select]').selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(11, 9, 8)');

  // Language via Project Shell.
  await page.locator('[data-lang-select]').selectOption('en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#heroCard .al-eyebrow').first()).toHaveText('Estimated blood alcohol');
  await expect(page.locator('#driveTitle')).toHaveText('No estimate');
  await expect(page.locator('#tabTimeline')).toHaveText('Timeline');
  await expect(page.locator('[data-i18n="statPeak"]')).toHaveText('Estimated peak');
  if (!(await page.locator('[data-lang-select]').isVisible())) await page.locator('.pf-shell__menu-btn').click();
  await page.locator('[data-lang-select]').selectOption('it');
  await expect(page.locator('#driveTitle')).toHaveText('Nessuna stima');
  if (await page.locator('.pf-shell__menu-btn').getAttribute('aria-expanded') === 'true') {
    await page.locator('.pf-shell__menu-btn').click();
  }

  // Profile editing toggles the card.
  await page.click('#editProfile');
  await expect(page.locator('#profileCard')).toBeVisible();
  await page.click('#closeProfile');
  await expect(page.locator('#profileCard')).toBeHidden();
  expect(external, external.join('\n')).toEqual([]);
  expect(errors).toEqual([]);
});

test('dashboard: add drinks/meals, custom drink, edit, duplicate, repeat, delete with undo and clear confirm', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page, { state: makeState({ prefs: { reducedMotion: true } }) });
  await waitScene(page);
  await expect(page.locator('#mainGrid')).toBeVisible();
  // Set the selected time to 30 minutes ago so the drink has a visible BAC immediately.
  await page.evaluate(() => {
    const d = new Date(Date.now() - 30 * 60000);
    d.setSeconds(0, 0);
    const pad = (n) => String(n).padStart(2, '0');
    document.getElementById('when').value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  await page.waitForTimeout(100);

  const scene0 = await page.evaluate(() => window.__ALCO__.sceneDebug());
  expect(scene0.loaded).toBe(true);
  expect(scene0.triangles).toBeGreaterThan(5000);
  expect(scene0.nodes).toEqual(expect.arrayContaining(['Glass', 'Liquid', 'LiquidSurface', 'LimitRing', 'KeyLED', 'Bottle', 'Coaster']));
  expect(scene0.liquidVisible).toBe(false);
  expect(scene0.fill).toBe(0);

  // Add drink from grid.
  await page.locator('#drinkGrid .al-drink').first().click();
  await expect(page.locator('#items .al-item')).toHaveCount(1);
  await expect(page.locator('#mCount')).toHaveText('1');
  await expect(page.locator('#itemsCount')).toHaveText('1 elemento');
  await expect(page.locator('#toastMsg')).toContainText('Birra piccola');
  await expect(page.locator('#bacState')).not.toHaveText('Nessun dato');
  await expect.poll(() => page.evaluate(() => window.__ALCO__.sceneDebug().fill)).toBeGreaterThan(0.05);
  const scene1 = await page.evaluate(() => window.__ALCO__.sceneDebug());
  expect(scene1.liquidVisible).toBe(true);
  expect(scene1.targetFill).toBeGreaterThan(0.08);
  expect(scene1.ringY).toBeGreaterThan(0.4);

  // Add meal.
  await page.selectOption('#foodSel', '0.70');
  await page.click('#addFood');
  await expect(page.locator('#items .al-item')).toHaveCount(2);
  await expect(page.locator('#items .al-item').filter({ hasText: 'Pasto completo' })).toHaveCount(1);
  const saved1 = await stored(page);
  expect(saved1.items).toHaveLength(2);
  expect(saved1.items.some((it) => it.food && it.foodFactor === 0.7)).toBe(true);

  // Filter categories + search.
  await page.locator('#drinkCats .al-cat', { hasText: 'Vini' }).click();
  await expect(page.locator('#drinkGrid .al-drink')).toHaveCount(3);
  await page.locator('#drinkCats .al-cat', { hasText: 'Tutte' }).click();
  await page.fill('#drinkSearch', 'negroni');
  await expect(page.locator('#drinkGrid .al-drink')).toHaveCount(1);
  await expect(page.locator('#drinkGrid .al-drink')).toContainText('Negroni');
  await page.fill('#drinkSearch', 'zzzz');
  await expect(page.locator('#drinkGrid .al-empty')).toHaveText('Nessuna bevanda trovata.');
  await page.fill('#drinkSearch', '');
  await expect(page.locator('#drinkGrid .al-drink')).toHaveCount(15);

  // Custom drink validation and creation.
  await page.click('#customDrinkBtn');
  await expect(page.locator('#customModal')).toBeVisible();
  await page.fill('#customName', '');
  await page.click('#customSave');
  await expect(page.locator('#customError')).toHaveText('Inserisci un nome.');
  await page.fill('#customName', 'Gin lemon <test>');
  await page.fill('#customVol', '5');
  await page.click('#customSave');
  await expect(page.locator('#customError')).toHaveText('Volume tra 10 e 5000 ml.');
  await page.fill('#customVol', '200');
  await page.fill('#customAbv', '140');
  await page.click('#customSave');
  await expect(page.locator('#customError')).toHaveText('Gradazione tra 0 e 100%.');
  await page.fill('#customAbv', '14');
  await page.click('#customSave');
  await expect(page.locator('#customModal')).toBeHidden();
  await expect(page.locator('#drinkGrid .al-drink')).toHaveCount(16);
  const customCard = page.locator('#drinkGrid .al-drink', { hasText: 'Gin lemon test' });
  await expect(customCard).toBeVisible();
  await expect(customCard.locator('.al-drink__badge')).toHaveText('Personalizzata');
  const customState = await stored(page);
  expect(customState.customDrinks).toHaveLength(1);
  expect(customState.customDrinks[0].nm).toBe('Gin lemon test');
  await customCard.click();
  await expect(page.locator('#items .al-item')).toHaveCount(3);

  // Edit time via session time input.
  const firstItem = page.locator('#items .al-item').first();
  const timeInput = firstItem.locator('.al-item__time');
  const beforeTime = await timeInput.inputValue();
  const edited = `${beforeTime.slice(0, 11)}${beforeTime.slice(11, 13) === '09' ? '04' : '09'}:15`;
  await timeInput.fill(edited);
  await timeInput.dispatchEvent('change');
  await expect(page.locator('#toastMsg')).toHaveText('Orario aggiornato');
  const afterEdit = await stored(page);
  expect(afterEdit.items.some((it) => it.t.includes('T'))).toBe(true);

  // Duplicate and remove + undo.
  const countBefore = await page.locator('#items .al-item').count();
  await page.locator('#items .al-item').first().locator('.al-item__btn').first().click();
  await expect(page.locator('#items .al-item')).toHaveCount(countBefore + 1);
  await expect(page.locator('#toastMsg')).toHaveText('Elemento duplicato');
  await page.locator('#items .al-item').first().locator('.al-item__btn--del').click();
  await expect(page.locator('#items .al-item')).toHaveCount(countBefore);
  await expect(page.locator('#toastMsg')).toHaveText('Elemento rimosso');
  await page.click('#toastBtn');
  await expect(page.locator('#items .al-item')).toHaveCount(countBefore + 1);
  await expect(page.locator('#toastMsg')).toHaveText('Elemento ripristinato');

  // Repeat last drink.
  await page.click('#repeatBtn');
  await expect(page.locator('#items .al-item')).toHaveCount(countBefore + 2);
  await expect(page.locator('#toastMsg')).toContainText('+ Birra piccola');

  // Clear requires confirmation (cancel then confirm).
  await page.click('#clearAll');
  await expect(page.locator('#confirmModal')).toBeVisible();
  await expect(page.locator('#confirmText')).toContainText('verranno rimossi');
  await page.click('#confirmCancel');
  await expect(page.locator('#items .al-item')).toHaveCount(countBefore + 2);
  await page.click('#clearAll');
  await page.click('#confirmOk');
  await expect(page.locator('#items .al-item')).toHaveCount(0);
  await expect(page.locator('#items .al-empty')).toBeVisible();
  await expect(page.locator('#mCount')).toHaveText('0');
  await expect(page.locator('#bacState')).toHaveText('Nessun dato');
  expect((await stored(page)).items).toHaveLength(0);
  expect(errors).toEqual([]);
});

test('algorithm UI: above limit, meal after absorption, future rounds and scheduled drinks', async ({ page, browser }) => {
  const errors = collectErrors(page);
  await openApp(page, { state: makeState({ prefs: { reducedMotion: true }, items: [0, 1, 2, 3].map((i) => beer(20 - i * 5, `beer_above_${i}`)) }) });
  await waitScene(page);
  await expect(page.locator('#bacState')).toHaveText('Sopra il limite');
  await expect(page.locator('#driveTitle')).toHaveText('Non guidare');
  await expect(page.locator('#driveBox')).toHaveClass(/is-no/);
  await expect(page.locator('#driveTime')).toContainText('Sotto il limite alle');
  await expect(page.locator('#mPeak')).not.toHaveText('—');
  await expect(page.locator('#mSober')).not.toHaveText('—');
  const sceneDanger = await page.evaluate(() => window.__ALCO__.sceneDebug());
  await expect.poll(() => page.evaluate(() => window.__ALCO__.sceneDebug().color)).toBe('#ff6b6b');
  expect(sceneDanger.targetFill).toBeGreaterThan(0.3);
  expect(sceneDanger.ringY).toBeCloseTo(0.135 + 0.8 * 0.5, 2);
  await page.evaluate(() => window.__ALCO__.scene()?.setActive(false));
  expect(errors).toEqual([]);

  // Meal after absorption has no effect and says so.
  const late = await openSecondPage(browser, makeState({ items: [{ ...beer(180, 'late_beer'), t: new Date(Date.now() - 3 * 3600000).toISOString() }] }));
  await late.click('#addFood');
  await expect(late.locator('#toastMsg')).toContainText('già assorbito');
  await expect(late.locator('#items .al-item').filter({ hasText: 'Spuntino leggero' })).toHaveCount(1);
  await late.context().close();

  // Later round: current warning comes from the second rise, not the old decline.
  const rounds = await openSecondPage(browser, makeState({
    items: [240, 232, 224, 36, 28, 20].map((m) => beer(m, `round_${m}`))
  }));
  await expect(rounds.locator('#bacState')).toHaveText('Sopra il limite');
  await expect(rounds.locator('#driveTitle')).toHaveText('Non guidare');
  await expect(rounds.locator('#driveTime')).toContainText('tra ');
  await expect(rounds.locator('#driveTime')).not.toContainText('adesso');
  await expect(rounds.locator('#mSober')).not.toHaveText('Adesso');
  await rounds.context().close();

  // Scheduled drinks: below now, above later; the driving note warns about the future window.
  const futureItems = [
    beer(18, 'now_beer'),
    { ...beer(0, 'future_beer_1'), t: new Date(Date.now() + 45 * 60000).toISOString() },
    { ...beer(0, 'future_beer_2'), t: new Date(Date.now() + 50 * 60000).toISOString() },
    { ...beer(0, 'future_beer_3'), t: new Date(Date.now() + 55 * 60000).toISOString() }
  ];
  const future = await openSecondPage(browser, makeState({ items: futureItems }));
  await expect(future.locator('#bacState')).toHaveText('Sotto il limite');
  await expect(future.locator('#driveTitle')).toHaveText('Sotto il limite');
  await expect(future.locator('#driveNote')).toContainText('supererà il limite');
  await expect(future.locator('#driveNote')).not.toContainText('programmata');
  await expect(future.locator('#mSober')).not.toHaveText('Adesso');
  await future.context().close();
});

async function openSecondPage(browser, state) {
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  const next = await context.newPage();
  const pageErrors = [];
  next.on('pageerror', (err) => pageErrors.push(err.message));
  await lightGL(next, 20);
  await next.emulateMedia({ reducedMotion: 'reduce' });
  await next.addInitScript((value) => {
    try {
      localStorage.setItem('pf.lang', 'it');
      localStorage.setItem('pf.theme', 'dark');
      localStorage.setItem('pf.alcohol-tracker.state', JSON.stringify(value));
    } catch (err) { /* ignore */ }
  }, state);
  await next.goto(`${APP}index.html`, { waitUntil: 'domcontentloaded' });
  try {
    await next.waitForFunction(() => !!window.__ALCO__, null, { timeout: 25000 });
  } catch (err) {
    throw new Error(`second page did not initialise: ${pageErrors.join(' | ') || err.message}`);
  }
  await next.evaluate(() => window.__ALCO__.scene()?.setActive(false));
  return next;
}

test('limits, settings, 3D state, backup export/import and reset', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page, { state: makeState({ items: [beer(45, 'limit_beer_1'), beer(15, 'limit_beer_2')] }) });
  await waitScene(page);
  await expect(page.locator('#bacState')).toHaveText('Sotto il limite');
  await expect(page.locator('#driveTitle')).toHaveText('Sotto il limite');
  await expect(page.locator('#stageLimitChip')).toHaveText('Limite 0,5 g/L');
  await expect(page.locator('#legendLimit')).toHaveText('Limite 0,5 g/L');
  await expect(page.locator('#driveBox')).toHaveClass(/is-ok/);
  const before3d = await page.evaluate(() => window.__ALCO__.sceneDebug());
  expect(before3d.ringY).toBeCloseTo(0.135 + 0.8 * 0.5, 2);

  // Change limit to 0.0: the same BAC becomes "above the limit", 3D turns coral and ring sits low.
  await page.click('#settingsBtn');
  await expect(page.locator('#settingsModal')).toBeVisible();
  await page.selectOption('#limitSelect', '0');
  await expect(page.locator('#stageLimitChip')).toHaveText('Limite 0,0 g/L');
  await expect(page.locator('#legendLimit')).toHaveText('Limite 0,0 g/L');
  await expect(page.locator('#bacState')).toHaveText('Sopra il limite');
  await expect(page.locator('#driveTitle')).toHaveText('Non guidare');
  await expect(page.locator('#driveNote')).toContainText('0.0 g/L');
  await expect.poll(() => page.evaluate(() => window.__ALCO__.sceneDebug().color)).toBe('#ff6b6b');
  await expect.poll(() => page.evaluate(() => window.__ALCO__.sceneDebug().ringY)).toBeLessThan(0.2);
  await page.selectOption('#qualitySelect', 'low');
  await page.locator('label[for="motionCheck"]').click();
  await expect(page.locator('#motionCheck')).toBeChecked();
  const prefsStored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).prefs, STATE_KEY);
  expect(prefsStored).toEqual({ limit: 0, quality: 'low', reducedMotion: true });
  expect(await page.evaluate(() => window.__ALCO__.sceneDebug().quality)).toBe('low');
  expect(await page.evaluate(() => window.__ALCO__.sceneDebug().reducedMotion)).toBe(true);

  // Export backup via download.
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.click('#exportBtn')
  ]);
  expect(download.suggestedFilename()).toMatch(/^alcotracker-3d-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const exportPath = await download.path();
  const backupText = fs.readFileSync(exportPath, 'utf8');
  const backup = JSON.parse(backupText);
  expect(backup.app).toBe('alcohol-tracker');
  expect(backup.state.prefs.limit).toBe(0);
  expect(backup.state.items).toHaveLength(2);
  await expect(page.locator('#toastMsg')).toHaveText('Backup esportato.');
  await page.click('#settingsDone');
  await expect(page.locator('#settingsModal')).toBeHidden();

  // Invalid import shows an error.
  await page.click('#settingsBtn');
  await page.setInputFiles('#importInput', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"nope"}') });
  await expect(page.locator('#toastMsg')).toHaveText('File di backup non valido.');
  await expect(page.locator('#settingsModal')).toBeVisible();

  // Reset all data opens confirm; cancel keeps data, confirm clears and returns onboarding.
  await page.click('#resetDataBtn');
  await expect(page.locator('#confirmModal')).toBeVisible();
  await page.click('#confirmCancel');
  expect((await stored(page)).items).toHaveLength(2);
  await page.click('#settingsBtn');
  await page.click('#resetDataBtn');
  await page.click('#confirmOk');
  await expect(page.locator('#profileCard')).toBeVisible();
  await expect(page.locator('#mainGrid')).toBeHidden();
  const resetState = await stored(page);
  expect(resetState.items).toHaveLength(0);
  expect(resetState.profile.weight).toBe('');
  expect(resetState.prefs).toEqual({ limit: 0.5, quality: 'high', reducedMotion: false });

  // Import the exported backup restores profile, items and prefs.
  await saveProfileUi(page);
  await expect(page.locator('#mainGrid')).toBeVisible();
  await page.click('#settingsBtn');
  await page.setInputFiles('#importInput', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(backupText) });
  await expect(page.locator('#toastMsg')).toHaveText('Backup importato.');
  await expect(page.locator('#items .al-item')).toHaveCount(2);
  const restored = await stored(page);
  expect(restored.prefs).toEqual({ limit: 0, quality: 'low', reducedMotion: true });
  expect(restored.items).toHaveLength(2);
  await page.click('#settingsDone');

  // Persistence across reload.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__ALCO__);
  await expect(page.locator('#items .al-item')).toHaveCount(2);
  expect(await page.evaluate(() => window.__ALCO__.state().prefs.limit)).toBe(0);
  await expect(page.locator('#bacState')).toHaveText('Sopra il limite');
  expect(errors).toEqual([]);
});

test('timeline: favourites, quick add, drag, selection, delete, zoom and accessible agenda', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page, { state: makeState({ favs: [], items: [] }) });
  await page.click('#tabTimeline');
  await expect(page.locator('#timelineView')).toBeVisible();
  await expect(page.locator('#dashboardView')).toBeHidden();
  await expect(page.locator('#tlDrinkChips .al-chip2')).toHaveCount(15);
  await expect(page.locator('#tlFoodChips .al-chip2')).toHaveCount(4);
  await expect(page.locator('#favChips .al-micro')).toHaveText('Tocca ☆ su una bevanda per salvarla qui.');
  await expect(page.locator('#tlAgenda li')).toHaveText('Nessun elemento in sessione.');

  // Favourite toggle persists.
  await page.locator('#tlDrinkChips .al-chip2__fav').first().click();
  await expect(page.locator('#favChips .al-chip2')).toHaveCount(1);
  await expect(page.locator('#tlDrinkChips .al-chip2__fav').first()).toHaveAttribute('aria-pressed', 'true');
  expect((await stored(page)).favs).toEqual(['drink:beer-small']);

  // Keyboard quick-add form.
  await page.selectOption('#tlQuickItem', 'drink:beer-small');
  await page.click('#tlQuickAdd');
  await expect(page.locator('#tlAgenda li')).toHaveCount(1);
  await expect(page.locator('#tlAgenda li')).toContainText('Birra piccola');
  await expect(page.locator('#items .al-item')).toHaveCount(1);
  await page.selectOption('#tlQuickItem', 'food:0.7');
  await page.click('#tlQuickAdd');
  await expect(page.locator('#tlAgenda li')).toHaveCount(2);
  await expect(page.locator('#tlAgenda li').filter({ hasText: 'Pasto completo' })).toHaveCount(1);

  // Drag a wine chip onto the timeline adds it at that time (~5 min snapping).
  const canvas = page.locator('#tlCanvas');
  const box = await canvas.boundingBox();
  const wineChip = page.locator('#tlDrinkChips .al-chip2__main').filter({ hasText: 'Vino rosso' }).first();
  await wineChip.dragTo(canvas, { targetPosition: { x: box.width * 0.58, y: box.height * 0.5 } });
  await expect(page.locator('#items .al-item')).toHaveCount(3);
  await expect(page.locator('#tlAgenda li')).toHaveCount(3);
  const afterDrag = await stored(page);
  const wine = afterDrag.items.find((it) => it.drinkId === 'wine-red');
  expect(wine).toBeTruthy();
  expect(new Date(wine.t).getMinutes() % 5).toBe(0);

  // Tap (no drag) a chip adds it at now.
  await page.locator('#tlDrinkChips .al-chip2__main').first().click();
  await expect(page.locator('#items .al-item')).toHaveCount(4);

  // Click a timeline marker to select it, then delete from the selection bar.
  const geom = await page.evaluate(() => {
    const cv = document.getElementById('tlCanvas');
    const r = cv.getBoundingClientRect();
    const s = window.__ALCO__.state();
    const now = Date.now();
    let min = now - 2 * 3600000;
    for (const it of s.items) min = Math.min(min, Date.parse(it.t));
    const d = new Date(min);
    d.setMinutes(0, 0, 0);
    const t0 = d.getTime();
    const t1 = t0 + 24 * 3600000;
    const padL = 44;
    const padT = 44;
    const iw = cv.clientWidth - padL - 16;
    const sorted = s.items.slice().sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
    const first = sorted[0];
    return {
      rect: { x: r.x, y: r.y },
      x: padL + ((Date.parse(first.t) - t0) / (t1 - t0)) * iw,
      y: padT + 13,
      firstName: first.food ? 'Pasto completo' : 'Birra piccola'
    };
  });
  await page.mouse.click(geom.rect.x + geom.x, geom.rect.y + geom.y);
  await expect(page.locator('#tlSelBar')).toHaveClass(/is-on/);
  await expect(page.locator('#tlSelInfo')).toContainText(geom.firstName);
  await page.click('#tlDelSelBar');
  await expect(page.locator('#items .al-item')).toHaveCount(3);
  await expect(page.locator('#toastMsg')).toHaveText('Elemento rimosso');
  await page.click('#toastBtn');
  await expect(page.locator('#items .al-item')).toHaveCount(4);
  await expect(page.locator('#tlSelBar')).not.toHaveClass(/is-on/);

  // Zoom controls.
  await page.click('#tlZoomIn');
  await expect(page.locator('#tlZoomLbl')).toHaveText('12h');
  await page.click('#tlZoomOut');
  await expect(page.locator('#tlZoomLbl')).toHaveText('24h');

  // Agenda delete removes item.
  await page.locator('#tlAgenda li button').first().click();
  await expect(page.locator('#items .al-item')).toHaveCount(3);
  await expect(page.locator('#toastBtn')).toBeVisible();
  await expect(errors).toEqual([]);
});

test('responsive layout: no overflow, touch targets, cards and timeline usable', async ({ page }, testInfo) => {
  const errors = collectErrors(page);
  await openApp(page, { state: makeState({ favs: ['drink:beer-small'] }) });
  await waitScene(page);
  await page.waitForTimeout(150);
  const mobile = isMobile(testInfo);
  const layout = await page.evaluate(() => {
    const rect = (el) => {
      const b = el.getBoundingClientRect();
      return { x: b.x, y: b.y, w: b.width, h: b.height, right: b.right, bottom: b.bottom };
    };
    const cats = getComputedStyle(document.getElementById('drinkCats')).display;
    const drinkCards = Array.from(document.querySelectorAll('#drinkGrid .al-drink')).slice(0, 4).map(rect);
    const stage = rect(document.getElementById('stageWrap'));
    const canvas = document.getElementById('stageCanvas');
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      vw: innerWidth,
      vh: innerHeight,
      cards: rect(document.getElementById('profileBar')),
      stage,
      canvas: { w: canvas.clientWidth, h: canvas.clientHeight, cw: canvas.width, ch: canvas.height },
      drinkCols: new Set(drinkCards.map((c) => Math.round(c.x))).size,
      drinkMinH: Math.min(...drinkCards.map((c) => c.h)),
      cats,
      stageTag: rect(document.getElementById('stageLimitChip')),
      heroTitle: rect(document.querySelector('.al-bac'))
    };
  });
  expect(layout.overflow).toBeLessThanOrEqual(1);
  expect(layout.canvas.w).toBeGreaterThan(200);
  expect(layout.canvas.h).toBeGreaterThan(250);
  expect(layout.canvas.cw).toBeGreaterThan(150);
  expect(layout.stage.right).toBeLessThanOrEqual(layout.vw + 1);
  expect(layout.heroTitle.right).toBeLessThanOrEqual(layout.vw + 1);
  if (mobile) {
    expect(layout.drinkCols).toBe(2);
    expect(layout.drinkMinH).toBeGreaterThanOrEqual(44);
  } else {
    expect(layout.drinkCols).toBeGreaterThanOrEqual(3);
  }

  // Tap/click a drink card, open timeline, use quick add; controls are big enough.
  await page.locator('#drinkGrid .al-drink').first().click();
  await expect(page.locator('#items .al-item')).toHaveCount(1);
  const targets = await page.evaluate(() => {
    const ids = ['tabTimeline', 'settingsBtn', 'infoBtn', 'addFood', 'whenNow', 'repeatBtn', 'clearAll'];
    return Object.fromEntries(ids.map((id) => {
      const b = document.getElementById(id).getBoundingClientRect();
      return [id, { w: b.width, h: b.height, right: b.right, x: b.x }];
    }));
  });
  for (const [id, box] of Object.entries(targets)) {
    expect(box.h, `${id} height`).toBeGreaterThanOrEqual(mobile ? 43 : 37);
    expect(box.right, `${id} right`).toBeLessThanOrEqual(layout.vw + 1);
  }
  await page.locator('#tabTimeline').click();
  await expect(page.locator('#timelineView')).toBeVisible();
  await expect(page.locator('#favChips .al-chip2')).toHaveCount(1);
  await page.selectOption('#tlQuickItem', 'food:0.8');
  await page.click('#tlQuickAdd');
  await expect(page.locator('#items .al-item')).toHaveCount(2);
  const timelineLayout = await page.evaluate(() => {
    const cv = document.getElementById('tlCanvas');
    const wrap = document.getElementById('tlWrap').getBoundingClientRect();
    return { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, w: cv.clientWidth, h: cv.clientHeight, right: wrap.right };
  });
  expect(timelineLayout.overflow).toBeLessThanOrEqual(1);
  expect(timelineLayout.w).toBeGreaterThan(200);
  expect(timelineLayout.right).toBeLessThanOrEqual(layout.vw + 1);

  // Modal fits the viewport on mobile.
  await page.locator('#settingsBtn').click();
  await expect(page.locator('#settingsModal')).toBeVisible();
  const modal = await page.locator('#settingsModal .al-modal__box').boundingBox();
  expect(modal.width).toBeLessThanOrEqual(layout.vw);
  expect(modal.y).toBeGreaterThanOrEqual(0);
  expect(modal.y + modal.height).toBeLessThanOrEqual(layout.vh + 1);
  await page.locator('#settingsDone').click();
  expect(errors).toEqual([]);
});

test('WebGL fallback keeps the app usable with the 2D meter', async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  const errors = collectErrors(page);
  await lightGL(page, 20);
  await page.addInitScript((state) => {
    try {
      localStorage.setItem('pf.lang', 'it');
      localStorage.setItem('pf.theme', 'dark');
      localStorage.setItem('pf.alcohol-tracker.state', JSON.stringify(state));
    } catch (err) { /* ignore */ }
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function patched(type, ...args) {
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
      return original.call(this, type, ...args);
    };
  }, makeState());
  await page.goto(`${APP}index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__ALCO__, null, { timeout: 15000 });
  await expect(page.locator('#mainGrid')).toBeVisible();
  await expect(page.locator('#stageFallback')).toBeVisible();
  await expect(page.locator('#stageLoading')).toBeHidden();
  await expect(page.locator('#stageFallback')).toContainText('WebGL non è disponibile');
  expect(await page.evaluate(() => window.__ALCO__.scene())).toBeNull();
  await expect(page.locator('#stageCanvas')).toBeHidden();

  // 2D meter updates when a drink is added.
  expect(await page.locator('#liquidFill').evaluate((el) => parseFloat(el.style.width))).toBe(0);
  await page.evaluate(() => {
    const d = new Date(Date.now() - 30 * 60000);
    d.setSeconds(0, 0);
    const pad = (n) => String(n).padStart(2, '0');
    document.getElementById('when').value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  await page.locator('#drinkGrid .al-drink').first().click();
  await expect.poll(() => page.locator('#liquidFill').evaluate((el) => parseFloat(el.style.width))).toBeGreaterThan(5);
  await expect(page.locator('#bacState')).not.toHaveText('Nessun dato');
  await page.click('#settingsBtn');
  await page.selectOption('#limitSelect', '0');
  await expect(page.locator('#meterLimitLabel')).toHaveText('0,0');
  await expect(page.locator('#stageLimitChip')).toHaveText('Limite 0,0 g/L');
  await page.click('#settingsDone');
  await expect(errors).toEqual([]);
  await context.close();
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('service worker precaches shell, modules, vendor, GLB and drink assets for offline use', async ({ page, context }) => {
    const errors = collectErrors(page);
    await openApp(page, { state: makeState() });
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });
    const cached = await page.evaluate(async () => {
      const keys = await caches.keys();
      const name = keys.find((key) => key.startsWith('alcohol-tracker--'));
      if (!name) return { name: null, urls: [] };
      const cache = await caches.open(name);
      const requests = await cache.keys();
      return { name, urls: requests.map((req) => new URL(req.url).pathname) };
    });
    expect(cached.name).toMatch(/^alcohol-tracker--\d+\.\d+\.\d+--/);
    expect(cached.urls.length).toBeGreaterThanOrEqual(35);
    for (const needle of [
      '/projects/alcohol-tracker/index.html',
      '/projects/alcohol-tracker/css/app.css',
      '/projects/alcohol-tracker/js/app.js',
      '/projects/alcohol-tracker/js/model.js',
      '/projects/alcohol-tracker/js/renderer3d.js',
      '/projects/alcohol-tracker/models/bar.glb',
      '/projects/alcohol-tracker/vendor/three.module.js',
      '/projects/alcohol-tracker/vendor/three-addons/GLTFLoader.js',
      '/projects/alcohol-tracker/assets/drinks/beer.webp',
      '/projects/alcohol-tracker/icons/icon-192.png',
      '/projects/alcohol-tracker/icons/og-image.png',
      '/projects/_shared/shell.js'
    ]) {
      expect(cached.urls, needle).toContain(needle);
    }
    expect(cached.urls.some((url) => url.endsWith('/projects/_shared/tokens.css'))).toBe(true);

    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__ALCO__, null, { timeout: 15000 });
    await waitScene(page);
    await expect(page.locator('#mainGrid')).toBeVisible();
    await page.locator('#drinkGrid .al-drink').first().click();
    await expect(page.locator('#items .al-item')).toHaveCount(1);
    await expect.poll(() => page.evaluate(() => window.__ALCO__.sceneDebug().fill)).toBeGreaterThan(0);
    await expect(page.locator('#bacState')).not.toHaveText('Nessun dato');
    await context.setOffline(false);
    expect(errors).toEqual([]);
  });
});
