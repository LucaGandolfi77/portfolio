import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

/* LES MISÉRABLES — L'Aube des Ombres is a Vite app: tests run on its build
   (games/les-miserables-aube-des-ombres/dist, built before this job). */
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DIST = join(ROOT, 'games', 'les-miserables-aube-des-ombres', 'dist', 'index.html');
const APP = '/games/les-miserables-aube-des-ombres/dist/';
const SAVE_KEY = 'lesmiserables.aube.save.v1';
const LANG_KEY = 'lesmiserables.aube.lang.v1';

test.skip(!existsSync(DIST), 'build the game first: cd games/les-miserables-aube-des-ombres && npm run build');
test.use({
  launchOptions: {
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
  },
  video: 'off',
});
test.describe.configure({ mode: 'serial' });
test.setTimeout(120_000);

function baseSave(extra = {}) {
  return {
    version: 1,
    eclats: 200,
    completedChapters: [],
    unlockedChapters: ['montreuil'],
    currentChapter: 'montreuil',
    unlockedHeroes: ['valjean', 'cosette'],
    selectedHeroP1: 'valjean',
    selectedHeroP2: 'cosette',
    coOp: false,
    upgrades: { force: 0, vitalite: 0, aube: 0, priere: 0 },
    letters: [],
    seenCutscenes: [],
    rescued: [],
    chapterAube: {},
    mercyJavert: null,
    endings: [],
    enemiesDefeated: 0,
    bossesDefeated: [],
    deaths: 0,
    settings: { music: false, sfx: false, screenShake: false, damageNumbers: true, showHints: true },
    tutorialSeen: true,
    ...extra,
  };
}

async function seedSave(page, save, lang = 'it') {
  await page.addInitScript(
    ([key, langKey, data, language]) => {
      try {
        localStorage.setItem(key, JSON.stringify(data));
        localStorage.setItem(langKey, language);
      } catch {
        /* ignore */
      }
    },
    [SAVE_KEY, LANG_KEY, save, lang],
  );
}

const snap = (page) => page.evaluate(() => window.__lmGame.debugSnapshot());
const advance = (page, seconds) => page.evaluate((value) => window.__lmGame.debugAdvance(value), seconds);
const cutsceneVisible = (page) => page.locator('.lm-cutscene:not(.hidden)').count();

async function skipCutscene(page) {
  if (await cutsceneVisible(page)) {
    await page.locator('.lm-cutscene:not(.hidden) [data-action="cutscene-skip"]').click();
    await page.waitForTimeout(120);
  }
}

async function startChapterFromHub(page, chapterId) {
  await page.locator(`.dock-btn[data-spot="chapitres"]`).click();
  await expect(page.locator('.lm-modal')).toBeVisible();
  await page.locator(`[data-action="start-chapter"][data-chapter="${chapterId}"]`).click();
  await expect(page.locator('.lm-cutscene:not(.hidden)')).toBeVisible({ timeout: 10_000 });
  await skipCutscene(page);
}

async function clearChapterToEnding(page) {
  for (let i = 0; i < 28; i += 1) {
    const s = await snap(page);
    if (s.mode === 'ending') return;
    if (s.mode === 'hub') return;
    if (s.mode === 'cutscene') {
      await skipCutscene(page);
      await advance(page, 1.2);
      continue;
    }
    if (s.waveState === 'boss') {
      await advance(page, 1.0);
      await page.evaluate(() => window.__lmGame.debugClearWave());
      await advance(page, 2.6);
      continue;
    }
    await page.evaluate(() => window.__lmGame.debugClearWave());
    await advance(page, 2.0);
  }
}

test.describe("LES MISÉRABLES — L'AUBE DES OMBRES", () => {
  test('title, localization, prologue cutscene, tutorial, hub panels and first reel', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(
      ([key, langKey]) => {
        try {
          localStorage.setItem(langKey, 'it');
          localStorage.removeItem(key);
        } catch {
          /* ignore */
        }
      },
      [SAVE_KEY, LANG_KEY],
    );
    await page.goto(APP);
    await expect(page.locator('.lm-title:not(.hidden)')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('.title-frame h1')).toHaveText('LES MISÉRABLES');
    await expect(page.locator('.title-sub')).toHaveText('L’Aube des Ombres');

    /* Lingua IT ↔ EN. */
    await page.locator('.title-secondary [data-action="lang"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('.title-sub')).toHaveText('Dawn of Shadows');
    await page.locator('.title-secondary [data-action="lang"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'it');
    await expect(page.locator('.title-sub')).toHaveText('L’Aube des Ombres');

    /* Nuova storia → cutscene di prologo con più slide. */
    await page.locator('[data-action="new-game"]').click();
    await expect(page.locator('.lm-cutscene:not(.hidden)')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('.cs-group')).toContainText('1815 — Le catene e i candelabri');
    await expect(page.locator('.cs-slide-title')).toHaveText('Tolone, 1815');
    await expect(page.locator('.cs-text')).toContainText('Diciannove anni di catene');
    await page.locator('.lm-cutscene:not(.hidden) [data-action="cutscene-next"]').click();
    await expect(page.locator('.cs-speaker')).toHaveText('Vescovo Myriel');
    await expect(page.locator('.cs-text')).toContainText('Questa notte è mia');
    await skipCutscene(page);

    /* Hub: tutorial automatico + sei postazioni. */
    await expect(page.locator('.lm-hud:not(.hidden)')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('.lm-modal')).toBeVisible();
    await page.locator('[data-action="tutorial-done"]').click();
    await expect(page.locator('.lm-modal')).toHaveCount(0);
    await expect(page.locator('#hud-title')).toHaveText('Maison de Myriel');
    expect(await page.locator('.dock-btn').count()).toBeGreaterThanOrEqual(6);

    await page.locator('.dock-btn[data-spot="atelier"]').click();
    await expect(page.locator('#lm-modal-title')).toHaveText('L’Atelier des Lumières');
    await expect(page.locator('.upgrade-card')).toHaveCount(4);
    await page.locator('.lm-modal [data-action="close-panel"]').first().click();

    await page.locator('.dock-btn[data-spot="theatre"]').click();
    await expect(page.locator('#lm-modal-title')).toHaveText('Le Théâtre des Ombres');
    await page.locator('.lm-modal [data-action="close-panel"]').first().click();

    /* Porte de Paris → primo rullo. */
    await startChapterFromHub(page, 'montreuil');
    await advance(page, 2.5);
    const state = await snap(page);
    expect(state.mode).toBe('chapter');
    expect(state.chapterId).toBe('montreuil');
    expect(state.waveState).toBe('fighting');
    expect(state.enemies).toBeGreaterThan(0);
    await expect(page.locator('#hud-title')).toHaveText('La fabbrica delle ombre');
    expect(errors).toEqual([]);
  });

  test('combat, controls, side objectives, settings and touch controls', async ({ page }, testInfo) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await seedSave(
      page,
      baseSave({
        unlockedChapters: ['montreuil', 'montfermeil'],
        seenCutscenes: ['intro_montreuil'],
        selectedHeroP1: 'cosette',
        selectedHeroP2: 'valjean',
      }),
    );
    await page.goto(APP);
    await expect(page.locator('.lm-title:not(.hidden)')).toBeVisible({ timeout: 30_000 });
    await page.locator('[data-action="continue"]').click();
    await expect(page.locator('.lm-hud:not(.hidden)')).toBeVisible({ timeout: 10_000 });
    await startChapterFromHub(page, 'montreuil');
    await advance(page, 2.5);
    let state = await snap(page);
    expect(state.waveState).toBe('fighting');
    expect(state.enemies).toBeGreaterThan(0);

    /* Movimento da tastiera + cambio luce. */
    const beforeX = state.playerX;
    await page.keyboard.down('KeyA');
    await advance(page, 0.4);
    await page.keyboard.up('KeyA');
    state = await snap(page);
    expect(state.playerX).toBeLessThan(beforeX);
    await page.keyboard.press('Digit2');
    await advance(page, 0.15);
    expect((await snap(page)).aspect).toBe('verite');

    /* Colpisci un demone con il Filo d'Oro (input tastiera + debugAdvance). */
    await page.keyboard.press('Digit1');
    await advance(page, 0.1);
    const aimed = await page.evaluate(() => {
      const game = window.__lmGame;
      const hero = game.heroes[0];
      const target = game.demons.find((demon) => demon.isTargetable);
      if (!target) return false;
      hero.position.set(target.position.x + 4, 0, target.position.z);
      hero.facing = { x: -1, z: 0 };
      return true;
    });
    expect(aimed).toBe(true);
    await page.keyboard.down('KeyJ');
    let defeated = 0;
    for (let i = 0; i < 12 && defeated === 0; i += 1) {
      await advance(page, 0.25);
      defeated = (await snap(page)).defeated;
    }
    await page.keyboard.up('KeyJ');
    expect(defeated).toBeGreaterThan(0);

    /* Lettera e civile: avvicinandosi si raccoglie, con F si salva. */
    await page.evaluate(() => {
      const game = window.__lmGame;
      const hero = game.heroes[0];
      const letter = game.letters[0];
      if (letter) hero.position.set(letter.group.position.x, 0, letter.group.position.z);
    });
    await advance(page, 0.2);
    expect(await page.evaluate(() => window.__lmGame.state.data.letters.length)).toBe(1);
    await page.evaluate(() => {
      const game = window.__lmGame;
      const hero = game.heroes[0];
      const civ = game.civilians[0];
      if (civ) hero.position.set(civ.group.position.x, 0, civ.group.position.z);
    });
    await page.keyboard.press('KeyF');
    await advance(page, 0.15);
    expect(await page.evaluate(() => window.__lmGame.state.data.rescued.length)).toBe(1);
    expect((await snap(page)).aube).toBeGreaterThan(0);

    /* Menu pausa: impostazioni persistenti. */
    await page.locator('.hud-actions [data-action="open-panel"][data-panel="pause"]').click();
    await expect(page.locator('.lm-modal')).toBeVisible();
    await page.locator('[data-action="toggle-setting"][data-key="damageNumbers"]').click();
    expect(await page.evaluate(() => window.__lmGame.state.data.settings.damageNumbers)).toBe(false);
    const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}'), SAVE_KEY);
    expect(saved.settings.damageNumbers).toBe(false);
    await page.locator('.lm-modal [data-action="close-panel"]').first().click();

    if (testInfo.project.name.startsWith('mobile')) {
      await expect(page.locator('.lm-touch:not(.hidden)')).toBeVisible();
      const stick = await page.locator('.touch-move').boundingBox();
      expect(stick?.width ?? 0).toBeGreaterThanOrEqual(44);
      const button = await page.locator('.hud-actions .icon-btn').first().boundingBox();
      expect(button?.width ?? 0).toBeGreaterThanOrEqual(44);
      await page.locator('.touch-btn[data-touch="aspect"]').tap();
      await advance(page, 0.15);
      expect((await snap(page)).aspect).not.toBe('flamme');
    }
    expect(errors).toEqual([]);
  });

  test('hub upgrades, companions, library, theatre replay and the shared dawn ending', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await seedSave(
      page,
      baseSave({
        eclats: 500,
        completedChapters: ['montreuil', 'montfermeil', 'paris', 'barricade'],
        unlockedChapters: ['montreuil', 'montfermeil', 'paris', 'barricade', 'abime'],
        currentChapter: 'abime',
        unlockedHeroes: ['valjean', 'cosette', 'marius', 'enjolras'],
        letters: ['lettre_myriel', 'lettre_fantine', 'lettre_thenardier', 'lettre_foret', 'lettre_abc', 'lettre_eponine', 'lettre_gavroche'],
        seenCutscenes: ['intro_montreuil'],
        rescued: ['montreuil_c1', 'montreuil_c2', 'montfermeil_c1', 'paris_c1', 'barricade_c1'],
        chapterAube: { montreuil: 70, montfermeil: 80, paris: 85, barricade: 85 },
        mercyJavert: true,
        enemiesDefeated: 40,
        bossesDefeated: ['avare', 'ogres', 'masque', 'loi'],
      }),
    );
    await page.goto(APP);
    await expect(page.locator('.lm-title:not(.hidden)')).toBeVisible({ timeout: 30_000 });
    await page.locator('[data-action="continue"]').click();
    await expect(page.locator('.lm-hud:not(.hidden)')).toBeVisible({ timeout: 10_000 });

    /* Atelier: acquisto potenziamento. */
    await page.locator('.dock-btn[data-spot="atelier"]').click();
    const beforeEclats = await page.evaluate(() => window.__lmGame.state.data.eclats);
    await page.locator('[data-action="buy-upgrade"][data-upgrade="force"]').click();
    const afterBuy = await page.evaluate(() => ({
      force: window.__lmGame.state.data.upgrades.force,
      eclats: window.__lmGame.state.data.eclats,
    }));
    expect(afterBuy.force).toBe(1);
    expect(afterBuy.eclats).toBeLessThan(beforeEclats);
    await page.locator('.lm-modal [data-action="close-panel"]').first().click();

    /* Compagnons + co-op. */
    await page.locator('.dock-btn[data-spot="compagnons"]').click();
    await page.locator('[data-action="select-hero"][data-slot="1"][data-hero="marius"]').click();
    await page.locator('.lm-modal [data-action="toggle-coop"]').click();
    await page.locator('[data-action="select-hero"][data-slot="2"][data-hero="enjolras"]').click();
    const heroesState = await page.evaluate(() => ({
      p1: window.__lmGame.state.data.selectedHeroP1,
      p2: window.__lmGame.state.data.selectedHeroP2,
      coop: window.__lmGame.state.data.coOp,
    }));
    expect(heroesState).toEqual({ p1: 'marius', p2: 'enjolras', coop: true });
    await page.locator('.lm-modal [data-action="close-panel"]').first().click();

    /* Bibliothèque. */
    await page.locator('.dock-btn[data-spot="bibliotheque"]').click();
    await expect(page.locator('.letter-card')).toHaveCount(10);
    await expect(page.locator('.letter-card').first()).toContainText('Le parole del vescovo');
    await expect(page.locator('.letter-card.locked')).toHaveCount(3);
    await page.locator('.lm-modal [data-action="close-panel"]').first().click();

    /* Teatro: rivedi una scena vista. */
    await page.locator('.dock-btn[data-spot="theatre"]').click();
    await page.locator('[data-action="replay-cutscene"]:not([disabled])').first().click();
    await expect(page.locator('.lm-cutscene:not(.hidden)')).toBeVisible({ timeout: 10_000 });
    await skipCutscene(page);
    await expect(page.locator('.lm-hud:not(.hidden)')).toBeVisible({ timeout: 10_000 });
    expect((await snap(page)).mode).toBe('hub');

    /* Giardino. */
    await page.locator('.dock-btn[data-spot="jardin"]').click();
    await expect(page.locator('.rescued-card')).toHaveCount(5);
    await page.locator('.lm-modal [data-action="close-panel"]').first().click();

    /* Rullo V → finale condiviso. */
    await startChapterFromHub(page, 'abime');
    const coop = await page.evaluate(() => window.__lmGame.heroes.length);
    expect(coop).toBe(2);
    await clearChapterToEnding(page);
    await expect(page.locator('.lm-ending:not(.hidden)')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('.ending-card h1')).toHaveText('L’Aube partagée');
    await expect(page.locator('.ending-stat')).toHaveCount(5);
    const save = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}'), SAVE_KEY);
    expect(save.endings).toContain('aube_partagee');
    expect(save.completedChapters).toContain('abime');
    await page.locator('[data-action="ending-home"]').click();
    await expect(page.locator('#hud-title')).toHaveText('Maison de Myriel');
    expect(errors).toEqual([]);
  });

  test('loads offline from the PWA cache after the first visit', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript((langKey) => {
      try {
        localStorage.setItem(langKey, 'it');
      } catch {
        /* ignore */
      }
    }, LANG_KEY);
    await page.goto(APP);
    await expect(page.locator('.lm-title:not(.hidden)')).toBeVisible({ timeout: 30_000 });
    const cached = await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      const deadline = Date.now() + 20_000;
      while (Date.now() < deadline) {
        const keys = await caches.keys();
        for (const key of keys) {
          const cache = await caches.open(key);
          const entries = await cache.keys();
          if (entries.some((request) => request.url.includes('/assets/'))) return true;
        }
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
      return false;
    });
    expect(cached).toBe(true);
    await page.context().setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.lm-title:not(.hidden)')).toBeVisible({ timeout: 30_000 });
    const manifest = await page.evaluate(async () => {
      const response = await fetch('./manifest.webmanifest');
      return { ok: response.ok, name: (await response.json()).name };
    });
    expect(manifest.ok).toBe(true);
    expect(manifest.name).toContain('Les Misérables');
    expect(errors).toEqual([]);
  });
});
