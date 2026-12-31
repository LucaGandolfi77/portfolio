import { expect, test } from '@playwright/test';

const APP = '/games/visual-novels/';
const ORIGIN = 'http://127.0.0.1:4173';

test.describe.configure({ mode: 'serial' });
test.use({ trace: 'off' });

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

function trackExternal(page) {
  const external = [];
  page.on('request', (request) => {
    let url;
    try { url = new URL(request.url()); } catch (error) { return; }
    if (/^https?:$/.test(url.protocol) && url.origin !== ORIGIN) external.push(request.url());
  });
  return external;
}

async function boot(page, url = APP, lang = 'en') {
  await page.addInitScript((language) => {
    try {
      if (!localStorage.getItem('pf.lang')) localStorage.setItem('pf.lang', language);
      if (!localStorage.getItem('pf.theme')) localStorage.setItem('pf.theme', 'dark');
      if (!localStorage.getItem('pf.visualNovels.v1')) {
        localStorage.setItem('pf.visualNovels.v1', JSON.stringify({
          version: 1,
          settings: { textSpeed: 70, autoDelay: 0.8, volume: 0, scene3d: true, reduceMotion: false, sound: false },
          stories: {}
        }));
      }
    } catch (error) { /* ignore */ }
  }, lang);
  await page.goto(url);
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 35000 });
}

const stateOf = (page) => page.evaluate(() => window.__VN__.state);

async function tapDialogue(page) {
  await page.evaluate(() => document.getElementById('dialogueBox').click());
}

async function finishTyping(page) {
  const typing = await page.evaluate(() => document.getElementById('dialogueBox').classList.contains('is-typing'));
  if (typing) {
    await tapDialogue(page);
    await page.waitForTimeout(20);
  }
}

async function advanceLine(page) {
  const before = await page.evaluate(() => {
    const s = window.__VN__.state;
    return s ? { phase: s.phase, label: s.label, index: s.index } : null;
  });
  if (!before || before.phase !== 'say') return before;
  await tapDialogue(page);
  await page.waitForTimeout(25);
  const after = await page.evaluate(() => {
    const s = window.__VN__.state;
    return { phase: s.phase, label: s.label, index: s.index };
  });
  if (after.phase === before.phase && after.label === before.label && after.index === before.index) {
    await tapDialogue(page);
    await page.waitForTimeout(35);
  }
  return page.evaluate(() => {
    const s = window.__VN__.state;
    return { phase: s.phase, label: s.label, index: s.index };
  });
}

async function advanceUntil(page, expression, max = 100) {
  for (let i = 0; i < max; i += 1) {
    if (await page.evaluate(expression)) return true;
    const st = await page.evaluate(() => {
      const s = window.__VN__.state;
      return s ? { phase: s.phase } : null;
    });
    if (!st || st.phase === 'choice' || st.phase === 'ending' || st.phase === 'error') {
      return Boolean(await page.evaluate(expression));
    }
    await advanceLine(page);
  }
  return Boolean(await page.evaluate(expression));
}

async function waitStage(page, sceneId, { cast = null } = {}) {
  await page.waitForFunction((id) => {
    const info = window.__VN__ && window.__VN__.stageInfo;
    return info && info.mode === 'on' && info.ready && (!id || info.sceneId === id);
  }, sceneId || null, { timeout: 30000 });
  if (cast != null) {
    await expect.poll(async () => page.evaluate(() => window.__VN__.stageInfo.castCount), { timeout: 20000 }).toBeGreaterThanOrEqual(cast);
  }
}

async function choose(page, index) {
  const button = page.locator(`.vn-choice[data-option="${index}"]`);
  await expect(button).toBeVisible();
  await button.click();
  await page.waitForTimeout(90);
}

test('Teatro 3D hub: Project Shell, five volumes, local assets and responsive controls', async ({ page }) => {
  test.setTimeout(60000);
  const errors = collectErrors(page);
  const external = trackExternal(page);
  await boot(page, APP);

  await expect(page.locator('.pf-shell__title')).toHaveText('Visual Novels');
  await expect(page.locator('.pf-shell__back')).toHaveAttribute('href', '../../games.html');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('h1')).toHaveText('Five stories, one stage.');
  await expect(page.locator('main')).toHaveCount(1);
  await expect(page.locator('.vn-card')).toHaveCount(5);
  for (const title of ["Fidenza’s Roundabout", 'Ai Tale', 'Proust', 'The Brothers Karamazov', 'Luca: A Study in Ego']) {
    await expect(page.locator('#storyGrid')).toContainText(title);
  }
  await expect.poll(async () => page.evaluate(() => Array.from(document.querySelectorAll('.vn-card__cover img')).every((img) => img.complete && img.naturalWidth > 0))).toBe(true);
  await expect(page.locator('#storyGrid .vn-card__meta').first()).toContainText('0/3 endings');

  const layout = await page.evaluate(() => {
    const hero = document.querySelector('.vn-hero');
    const style = getComputedStyle(hero);
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      blur: style.backdropFilter || style.webkitBackdropFilter,
      radius: parseFloat(style.borderRadius),
      posters: document.querySelectorAll('.vn-poster img').length
    };
  });
  expect(layout.overflow).toBeLessThanOrEqual(1);
  expect(layout.blur).toContain('blur');
  expect(layout.radius).toBeGreaterThanOrEqual(20);
  expect(layout.posters).toBe(3);

  const viewportMeta = await page.locator('meta[name="viewport"]').getAttribute('content');
  expect(viewportMeta).not.toContain('user-scalable=no');

  const isMobile = page.viewportSize().width <= 820;
  const controls = await page.evaluate(() => Array.from(document.querySelectorAll('#resetProgressBtn, .vn-card'))
    .filter((el) => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    })
    .map((el) => ({ label: (el.textContent || '').trim().slice(0, 24), h: Math.round(el.getBoundingClientRect().height) })));
  expect(controls.length).toBeGreaterThanOrEqual(6);
  for (const control of controls) {
    expect(control.h, control.label).toBeGreaterThanOrEqual(isMobile ? 44 : 36);
  }
  expect(external, external.join('\n')).toEqual([]);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('Fidenza: 3D diorama, choices, memories, save slots, reload resume and ending', async ({ page }) => {
  test.setTimeout(240000);
  const errors = collectErrors(page);
  const external = trackExternal(page);
  await boot(page, `${APP}?story=fidenza`);

  await expect(page.locator('#viewReader')).toBeVisible();
  await expect(page.locator('#readerStoryTitle')).toHaveText('Fidenza’s Roundabout');
  await waitStage(page, 'car-night');
  const canvasSize = await page.evaluate(() => {
    const c = document.getElementById('stageCanvas');
    return { w: c.width, h: c.height, visible: !c.hidden };
  });
  expect(canvasSize.visible).toBe(true);
  expect(canvasSize.w).toBeGreaterThan(100);
  expect(canvasSize.h).toBeGreaterThan(100);

  const reachedRound = await advanceUntil(page, "window.__VN__.state && window.__VN__.state.scene === 'round-night' && window.__VN__.state.stage && Boolean(window.__VN__.state.stage.padre)");
  expect(reachedRound).toBe(true);
  await waitStage(page, 'round-night', { cast: 1 });
  await expect(page.locator('#speakerName')).toBeVisible();
  await expect(page.locator('#speakerText')).toHaveText('Grandpa Aldo');
  await finishTyping(page);
  await expect(page.locator('#dialogueText')).toContainText('I taught you to drive here');

  const reachedChoice = await advanceUntil(page, "window.__VN__.state && window.__VN__.state.phase === 'choice' && window.__VN__.state.label === 'start'");
  expect(reachedChoice).toBe(true);
  await expect(page.locator('#choiceBox')).toBeVisible();
  await expect(page.locator('#dialogueBox')).toBeHidden();
  await expect(page.locator('.vn-choice')).toHaveCount(2);
  await choose(page, 0);
  expect((await stateOf(page)).label).toBe('ospedale');
  await waitStage(page, 'hospital');

  const hospitalChoice = await advanceUntil(page, "window.__VN__.state && window.__VN__.state.phase === 'choice' && window.__VN__.state.label === 'ospedale'");
  expect(hospitalChoice).toBe(true);
  await choose(page, 0);
  let st = await stateOf(page);
  expect(st.label).toBe('mano');
  expect(st.flags.mano).toBe(true);

  // Journal + manual save slot
  await page.locator('#journalBtn').click();
  await expect(page.locator('#panelTitle')).toHaveText('Journal of memories');
  await expect(page.locator('.vn-memory')).toHaveCount(5);
  await expect(page.locator('.vn-memory:not(.is-locked)')).toHaveCount(2);
  await page.locator('#panelClose').click();
  await expect(page.locator('#sidePanel')).toBeHidden();

  await page.locator('#menuBtn').click();
  await expect(page.locator('#panelTitle')).toHaveText('Pause');
  await page.locator('.vn-slot').first().locator('.vn-minibtn').first().click();
  await expect(page.locator('#toast')).toContainText('Saved to slot 1');
  expect((await page.evaluate(() => window.__VN__.profile.stories.fidenza.slots[0] !== null))).toBe(true);
  await page.locator('#panelClose').click();

  // Advance away from the saved line, then load the slot.
  await advanceUntil(page, "window.__VN__.state && window.__VN__.state.label !== 'mano'");
  expect((await stateOf(page)).label).not.toBe('mano');
  await page.locator('#menuBtn').click();
  await page.locator('.vn-slot').first().locator('.vn-minibtn').nth(1).click();
  await expect(page.locator('#sidePanel')).toBeHidden();
  st = await stateOf(page);
  expect(st.label).toBe('mano');
  expect(st.flags.mano).toBe(true);
  await expect(page.locator('#toast')).toContainText('Slot 1 loaded');
  await waitStage(page, 'hospital');

  // Reload restores autosave, scene and cast.
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 35000 });
  await page.waitForFunction(() => window.__VN__.storyId === 'fidenza' && window.__VN__.state && window.__VN__.state.label === 'mano', null, { timeout: 30000 });
  await waitStage(page, 'hospital');
  st = await stateOf(page);
  expect(st.phase).toBe('say');
  expect(st.flags.mano).toBe(true);
  await expect(page.locator('#readerStoryTitle')).toHaveText('Fidenza’s Roundabout');
  await expect(page.locator('#dialogueBox')).toHaveClass(/is-narration/);
  await finishTyping(page);
  await expect(page.locator('#dialogueText')).toContainText('You hold it');

  // Home scene, memory choice, wheat/island and the unlocked final exit.
  const homeChoice = await advanceUntil(page, "window.__VN__.state && window.__VN__.state.phase === 'choice' && window.__VN__.state.label === 'dopo_ospedale'");
  expect(homeChoice).toBe(true);
  await waitStage(page, 'home');
  await choose(page, 0);
  expect((await stateOf(page)).label).toBe('foto');
  const finalChoice = await advanceUntil(page, "window.__VN__.state && window.__VN__.state.phase === 'choice' && window.__VN__.state.label === 'campo'");
  expect(finalChoice).toBe(true);
  await waitStage(page, 'island');
  await expect(page.locator('.vn-choice')).toHaveCount(3);
  await expect(page.locator('.vn-choice[data-option="0"]')).toBeEnabled();
  await choose(page, 0);
  const ended = await advanceUntil(page, "window.__VN__.state && window.__VN__.state.phase === 'ending'");
  expect(ended).toBe(true);
  await expect(page.locator('#endingScreen')).toBeVisible();
  await expect(page.locator('#endingTitle')).toHaveText('The Third Exit');
  await expect(page.locator('#endingText')).toContainText('At the third exit Matteo signalled');
  await expect(page.locator('#endingProgress')).toHaveText('1 of 3 endings discovered');
  const afterEnding = await stateOf(page);
  expect(afterEnding.ending).toBe('uscita');
  await waitStage(page, 'round-dawn');

  await page.locator('#endingHub').click();
  await expect(page.locator('#viewHub')).toBeVisible();
  await expect(page.locator('.vn-card[data-story="fidenza"] .vn-card__meta')).toContainText('1/3 endings');
  await expect(page.locator('.vn-card[data-story="fidenza"] .vn-card__action')).toHaveText('Play again');
  expect((await page.evaluate(() => window.__VN__.profile.stories.fidenza.endings))).toContain('uscita');
  expect(external, external.join('\n')).toEqual([]);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('Luca: locked choices, 3D scene changes, alternate ending and restart', async ({ page }) => {
  test.setTimeout(240000);
  const errors = collectErrors(page);
  await boot(page, `${APP}?story=luca`);
  await waitStage(page, 'mirror');
  await expect(page.locator('#readerStoryTitle')).toHaveText('Luca: A Study in Ego');
  const castShown = await advanceUntil(page, "window.__VN__.state && window.__VN__.state.stage && Object.keys(window.__VN__.state.stage).length === 2");
  expect(castShown).toBe(true);
  await expect.poll(async () => page.evaluate(() => window.__VN__.stageInfo.castCount), { timeout: 20000 }).toBeGreaterThanOrEqual(2);

  const firstChoice = await advanceUntil(page, "window.__VN__.state && window.__VN__.state.phase === 'choice' && window.__VN__.state.label === 'start'");
  expect(firstChoice).toBe(true);
  await choose(page, 1); // straight to youth
  expect((await stateOf(page)).label).toBe('giovinezza');
  await waitStage(page, 'youth');

  const youthChoice = await advanceUntil(page, "window.__VN__.state && window.__VN__.state.phase === 'choice' && window.__VN__.state.label === 'giovinezza'");
  expect(youthChoice).toBe(true);
  await choose(page, 1); // close the door: ego, no ascolto flag
  expect((await stateOf(page)).flags.ascolto).toBeUndefined();

  const chaosChoice = await advanceUntil(page, "window.__VN__.state && window.__VN__.state.phase === 'choice' && window.__VN__.state.label === 'caos'");
  expect(chaosChoice).toBe(true);
  await waitStage(page, 'chaos');
  const locked = page.locator('.vn-choice[data-option="1"]');
  await expect(locked).toBeDisabled();
  await expect(locked).toContainText('You never listened to the voice of others.');
  await expect(page.locator('.vn-choice')).toHaveCount(3);
  await choose(page, 2); // solipsism
  const ended = await advanceUntil(page, "window.__VN__.state && window.__VN__.state.phase === 'ending'");
  expect(ended).toBe(true);
  await expect(page.locator('#endingTitle')).toHaveText('A Crowd of One');
  await expect(page.locator('#endingProgress')).toHaveText('1 of 3 endings discovered');

  await page.locator('#endingAgain').click();
  await expect(page.locator('#viewReader')).toBeVisible();
  const fresh = await stateOf(page);
  expect(fresh.label).toBe('start');
  expect(fresh.phase).toBe('say');
  expect(fresh.flags).toEqual({});
  await waitStage(page, 'mirror');
  expect(await page.evaluate(() => window.__VN__.profile.stories.luca.endings)).toContain('solipsismo');
  expect(errors, errors.join('\n')).toEqual([]);
});

test('Settings, live language/theme, 3D fallback and reader in Italian', async ({ page }) => {
  test.setTimeout(180000);
  const errors = collectErrors(page);
  const external = trackExternal(page);
  await boot(page, APP);

  await page.locator('.pf-shell__menu-btn').click();
  await page.locator('[data-lang-select]').selectOption('it');
  await expect(page.locator('h1')).toHaveText('Cinque storie, un palcoscenico.');
  await expect(page.locator('.vn-card[data-story="fidenza"] .vn-card__action')).toHaveText('Apri');
  await page.locator('[data-theme-select]').selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  const themeBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(themeBg).toBe('rgb(239, 233, 220)');
  await page.locator('.pf-shell__menu-btn').click();

  await page.locator('.vn-card[data-story="proust"]').click();
  await waitStage(page, 'bedroom');
  await expect(page.locator('#readerStoryTitle')).toHaveText('Proust');
  await finishTyping(page);
  await expect(page.locator('#dialogueText')).toContainText('Per molto tempo sono andato a letto presto');
  await expect(page.locator('#journalBtn')).toBeVisible();

  // Settings panel over the live 3D stage
  await page.locator('#menuBtn').click();
  await expect(page.locator('#panelTitle')).toHaveText('Pausa');
  await page.locator('.vn-linebtn', { hasText: 'Impostazioni' }).click();
  await expect(page.locator('#panelTitle')).toHaveText('Impostazioni');
  const toggles = page.locator('#panelBody .vn-toggle');
  await expect(toggles).toHaveCount(3);
  await expect(toggles.nth(0)).toHaveText('3D attiva');
  await toggles.nth(0).click();
  await expect(toggles.nth(0)).toHaveText('Solo copertina');
  await expect(page.locator('#stageFallback')).toBeVisible();
  await expect(page.locator('#stageCanvas')).toBeHidden();
  await expect(page.locator('#stageFallback')).toHaveAttribute('src', /covers\/proust\.png/);
  expect((await page.evaluate(() => window.__VN__.stageInfo)).mode).toBe('off');
  await toggles.nth(0).click();
  await expect(toggles.nth(0)).toHaveText('3D attiva');
  await waitStage(page, 'bedroom');

  const ranges = page.locator('#panelBody input[type="range"]');
  await expect(ranges).toHaveCount(3);
  await ranges.nth(0).evaluate((el) => { el.value = '50'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await ranges.nth(2).evaluate((el) => { el.value = '0.5'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  let settings = await page.evaluate(() => window.__VN__.profile.settings);
  expect(settings.textSpeed).toBe(50);
  expect(settings.volume).toBe(0.5);
  await page.locator('#panelClose').click();

  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 35000 });
  await page.waitForFunction(() => window.__VN__.storyId === 'proust', null, { timeout: 30000 });
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  settings = await page.evaluate(() => window.__VN__.profile.settings);
  expect(settings.textSpeed).toBe(50);
  expect(settings.volume).toBe(0.5);
  expect(settings.scene3d).toBe(true);
  await waitStage(page, 'bedroom');

  // Forced cover mode via query string.
  await page.goto(`${APP}?story=proust&scene=off`);
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 35000 });
  await page.waitForFunction(() => window.__VN__.stageInfo.mode === 'off', null, { timeout: 15000 });
  await expect(page.locator('#stageFallback')).toBeVisible();
  await expect(page.locator('#stageCanvas')).toBeHidden();
  await expect(page.locator('#stageOffBadge')).toBeVisible();
  await expect(page.locator('#stageOffBadge')).toContainText('Modalità copertina');
  const before = await stateOf(page);
  if (before.phase === 'say') {
    await finishTyping(page);
    await expect(page.locator('#dialogueText')).not.toBeEmpty();
  }
  expect(external, external.join('\n')).toEqual([]);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('PWA offline: service worker precaches the whole theatre and plays without network', async ({ page, context }) => {
  test.setTimeout(180000);
  const errors = collectErrors(page);
  const external = trackExternal(page);
  await boot(page, APP);
  await page.evaluate(() => navigator.serviceWorker.ready.then((registration) => registration.active && registration.active.state));
  await expect.poll(async () => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 25000 }).toBe(true);

  const cacheInfo = await page.evaluate(async () => {
    const names = await caches.keys();
    const own = names.filter((name) => name.startsWith('visual-novels--0.2.0--'));
    const cache = await caches.open(own[0]);
    const keys = await cache.keys();
    return { own, urls: keys.map((request) => new URL(request.url).pathname) };
  });
  expect(cacheInfo.own.length).toBe(1);
  expect(cacheInfo.urls.length).toBeGreaterThan(80);
  for (const needle of [
    '/games/visual-novels/index.html',
    '/games/visual-novels/models/sets/fidenza-round.glb',
    '/games/visual-novels/models/cast/matteo.glb',
    '/games/visual-novels/covers/fidenza.png',
    '/games/visual-novels/fonts/inter-latin.woff2',
    '/games/_vendor/three.module.js',
    '/games/_vendor/three-addons/GLTFLoader.js',
    '/projects/_shared/shell.js'
  ]) {
    expect(cacheInfo.urls).toContain(needle);
  }

  await page.locator('.vn-card[data-story="aitale"]').click();
  await waitStage(page, 'lab');
  const firstChoice = await advanceUntil(page, "window.__VN__.state && window.__VN__.state.phase === 'choice' && window.__VN__.state.label === 'start'");
  expect(firstChoice).toBe(true);
  await choose(page, 0); // logic path -> core
  await waitStage(page, 'core');

  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 35000 });
  await page.waitForFunction(() => window.__VN__.storyId === 'aitale' && window.__VN__.state && window.__VN__.state.label === 'logic', null, { timeout: 30000 });
  await waitStage(page, 'core');
  await expect(page.locator('#dialogueText')).not.toBeEmpty();
  await advanceLine(page);
  expect((await stateOf(page)).phase).not.toBe('error');
  await context.setOffline(false);
  expect(external, external.join('\n')).toEqual([]);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('Old visual novel URLs redirect to the new 3D volumes', async ({ page }) => {
  test.setTimeout(120000);
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    try {
      localStorage.setItem('pf.lang', 'en');
      localStorage.setItem('pf.theme', 'dark');
      localStorage.setItem('pf.visualNovels.v1', JSON.stringify({ version: 1, settings: { textSpeed: 70, autoDelay: 0.8, volume: 0, scene3d: true, reduceMotion: false, sound: false }, stories: {} }));
    } catch (error) { /* ignore */ }
  });
  await page.goto('/pages/main/fidenzaroundabout.html');
  await page.waitForFunction(() => location.pathname === '/games/visual-novels/' && new URLSearchParams(location.search).get('story') === 'fidenza', null, { timeout: 15000 });
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1' && window.__VN__ && window.__VN__.storyId === 'fidenza', null, { timeout: 30000 });
  await waitStage(page, 'car-night');

  await page.goto('/pages/content/karamazov.html');
  await page.waitForFunction(() => location.pathname === '/games/visual-novels/' && new URLSearchParams(location.search).get('story') === 'karamazov', null, { timeout: 15000 });
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1' && window.__VN__ && window.__VN__.storyId === 'karamazov', null, { timeout: 30000 });
  await waitStage(page, 'monastery');

  await page.goto('/pages/main/visualnovels.html');
  await page.waitForFunction(() => location.pathname === '/games/visual-novels/' && !new URLSearchParams(location.search).has('story'), null, { timeout: 15000 });
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1' && window.__VN__.view === 'hub', null, { timeout: 30000 });
  await expect(page.locator('.vn-card')).toHaveCount(5);
  expect(errors, errors.join('\n')).toEqual([]);
});
