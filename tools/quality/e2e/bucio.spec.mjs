import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

/* BUCIO is a Vite app: the test runs on its build (games/bucio/dist, built by
   CI before this job). */
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DIST = join(ROOT, 'games', 'bucio', 'dist', 'index.html');
const APP = '/games/bucio/dist/';

test.skip(!existsSync(DIST), 'build the game first: cd games/bucio && npm run build');
test.use({ video: 'off' });
/* The town is rendered in software (SwiftShader) here: slow, so generous. */
test.setTimeout(120_000);

test.describe('BUCIO', () => {
  test('loads the Blender kit, plays a match and draws the minimap', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => r.url().includes('/games/bucio/') && r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));

    await page.goto(`${APP}?q=low&t=portomarina&m=citta`);
    /* The props of Portomarina come from its Blender kit, not from the backup. */
    await expect(page.locator('html')).toHaveAttribute('data-kit', /^3\d$/, { timeout: 30_000 });
    await expect(page.locator('#btn-play')).toBeVisible({ timeout: 30_000 });
    const kitMeshes = await page.evaluate(() =>
      window.__bucio.world.group.children.filter((m) => m.isInstancedMesh && !m.material.flatShading).length
    );
    expect(kitMeshes).toBeGreaterThanOrEqual(30);

    await page.locator('#btn-play').click();
    await expect(page.locator('#hud')).toBeVisible();
    /* Drive the hole for a few seconds of game time, then check it ate something. */
    const wheelBefore = await page.evaluate(() => {
      window.__bucio.autopilot = { x: 0.7, y: -0.5, mag: 1 };
      return Array.from(window.__bucio.world.byDef.get('ruota-panoramica').parts[0].mesh.instanceMatrix.array.slice(0, 16));
    });
    await page.evaluate(() => window.__bucio.ff(6));
    const score = Number((await page.locator('#hud-score').textContent()).replace(/\D/g, ''));
    expect(score).toBeGreaterThan(0);
    await expect.poll(() => page.locator('#hud-minimap').evaluate((c) => c.width)).toBeGreaterThan(0);
    /* v0.2: animated Blender parts turn, Blender power gems load, new pickups work. */
    await expect.poll(() => page.evaluate(() => window.__bucio.powerKitMeshes), { timeout: 20_000 }).toBe(8);
    const v02 = await page.evaluate(() => {
      const b = window.__bucio;
      const wheelAfter = Array.from(b.world.byDef.get('ruota-panoramica').parts[0].mesh.instanceMatrix.array.slice(0, 16));
      b.pickup('scudo');
      b.pickup('gelo');
      const beforeTime = b.director.timeTotal;
      b.pickup('tempo');
      return {
        wheelAfter,
        weather: b.weather(),
        scudo: b.player.powers.scudo,
        timeGain: b.director.timeTotal - beforeTime,
        frozen: b.holes.slice(1).filter((h) => h.frozen > 0).length,
      };
    });
    expect(v02.wheelAfter).not.toEqual(wheelBefore);
    expect(v02.weather).toMatch(/^meteo-/);
    expect(v02.scudo).toBeGreaterThan(0);
    expect(v02.timeGain).toBe(8);
    expect(v02.frozen).toBeGreaterThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test('v0.2: profile, daily missions, skins, Corsa all’Oro and XP results', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 180)));
    await page.goto(`${APP}?q=low&t=portomarina&m=citta`);
    await expect(page.locator('#btn-play')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('#menu-level')).toHaveText('Liv. 1');
    await expect(page.locator('#menu-daily-list .daily-item')).toHaveCount(3);
    await expect(page.locator('#sel-mode option')).toHaveCount(3);
    expect(await page.locator('#sel-skin option').count()).toBeGreaterThanOrEqual(6);
    expect(await page.evaluate(() => window.__bucio.skill('oro'))).toBe(false);

    await page.locator('#sel-mode').selectOption('oro');
    await expect.poll(() => page.evaluate(() => window.__bucio.mode())).toBe('oro');
    await expect(page.locator('#menu-pitch-time')).toContainText('1 min 40');
    await page.locator('#btn-play').click();
    await expect(page.locator('#hud')).toBeVisible();
    const mid = await page.evaluate(() => {
      const b = window.__bucio;
      b.autopilot = { x: 0.6, y: -0.4, mag: 1 };
      b.ff(11, 1 / 30);
      return {
        mode: b.mode(),
        golds: b.world.golds.filter((g) => g.active).length,
        remaining: b.director.time,
      };
    });
    expect(mid.mode).toBe('oro');
    expect(mid.golds).toBeGreaterThanOrEqual(1);
    expect(mid.remaining).toBeLessThan(90);

    await page.evaluate(() => window.__bucio.ff(115, 1 / 20));
    await expect(page.locator('#results')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('#res-progress')).toContainText('XP');
    await expect(page.locator('.res-mission')).toHaveCount(3);
    const prof = await page.evaluate(() => window.__bucio.profile());
    expect(prof.runs).toBeGreaterThanOrEqual(1);
    expect(prof.xp).toBeGreaterThan(0);
    await page.locator('#btn-menu').click();
    await expect(page.locator('#menu')).toBeVisible();
    await expect(page.locator('#menu-stats')).toContainText('partite');
    expect(errors).toEqual([]);
  });

  test('the new settings load their own Blender kits', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    for (const [theme, min] of [['luna', 14], ['vigneto', 20]]) {
      await page.goto(`${APP}?q=low&t=${theme}`);
      await expect(page.locator('#btn-play')).toBeVisible({ timeout: 30_000 });
      await expect
        .poll(() => page.evaluate(() => Number(document.documentElement.dataset.kit)), { timeout: 30_000 })
        .toBeGreaterThanOrEqual(min);
      const info = await page.evaluate(() => ({
        theme: window.__bucio.themeId(),
        golds: window.__bucio.world.golds.length,
        planet: !!window.__bucio.engine.scene.getObjectByName('pianeta'),
      }));
      expect(info.theme).toBe(theme);
      expect(info.golds).toBeGreaterThan(0);
      expect(info.planet).toBe(theme === 'luna');
    }
    expect(errors).toEqual([]);
  });

  test('without the Blender kits the game falls back to its procedural models', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/models/kit-*.glb', (route) => route.abort());
    await page.goto(`${APP}?q=low&t=luna`);
    await expect(page.locator('#btn-play')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('html')).toHaveAttribute('data-kit', '0');
    const flat = await page.evaluate(
      () => window.__bucio.world.group.children.filter((m) => m.isInstancedMesh && m.material.flatShading).length
    );
    expect(flat).toBeGreaterThanOrEqual(14);
    await page.locator('#btn-play').click();
    await page.evaluate(() => {
      window.__bucio.autopilot = { x: 0.6, y: -0.4, mag: 1 };
      window.__bucio.ff(6);
    });
    expect(Number((await page.locator('#hud-score').textContent()).replace(/\D/g, ''))).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  test('installs as a PWA: manifest, icons and service worker', async ({ page }) => {
    await page.goto(APP);
    const manifest = await page.evaluate(async () => {
      const href = document.querySelector('link[rel="manifest"]').href;
      return (await fetch(href)).json();
    });
    expect(manifest.short_name).toBe('BUCIO');
    expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => !!r)), {
      timeout: 20_000,
    }).toBe(true);
  });
});
