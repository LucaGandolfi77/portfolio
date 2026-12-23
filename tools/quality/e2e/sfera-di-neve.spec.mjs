import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

/* SFERA DI NEVE is a Vite app: the test runs on its build
   (projects/sfera-di-neve/dist, built before the browser job). */
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DIST = join(ROOT, 'projects', 'sfera-di-neve', 'dist', 'index.html');
const APP = '/projects/sfera-di-neve/dist/';

test.skip(!existsSync(DIST), 'build the app first: cd projects/sfera-di-neve && npm run build');
test.use({
  video: 'off',
  launchOptions: { args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] },
});
test.setTimeout(150_000);

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(`JS: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 240)}`);
  });
  page.on('response', (r) => {
    if (r.url().includes('/projects/sfera-di-neve/') && r.status() >= 400) {
      errors.push(`${r.status()} ${r.url()}`);
    }
  });
  return errors;
}

async function openGlobe(page) {
  await page.goto(`${APP}?q=low`);
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'true', null, {
    timeout: 120_000,
  });
  await expect(page.locator('#loader')).toBeHidden({ timeout: 10_000 });
  await expect(page.locator('#btn-shake')).toBeVisible();
  await expect(page.locator('.brand__title')).toHaveText('Sfera di Neve');
  // Software WebGL (SwiftShader) renders a frame every second or two; park the
  // automatic loop so clicks stay responsive, and step frames explicitly below.
  await page.evaluate(() => {
    const exp = window.__sfera.experience;
    cancelAnimationFrame(exp.raf);
    exp.raf = 0;
  });
}

test('loads the procedural snow globe with PBR, transmission and PWA', async ({ page }) => {
  const errors = collectErrors(page);
  await openGlobe(page);

  const info = await page.evaluate(() => {
    const sfera = window.__sfera;
    const exp = sfera.experience;
    const byName = (name) => exp.scene.getObjectByName(name);
    const glass = byName('vetro-sfera');
    const terrain = byName('terreno-innevato');
    const village = byName('villaggio-sotto-il-vetro');
    const g = glass?.material;
    return {
      state: sfera.state(),
      ready: sfera.ready,
      quality: document.documentElement.dataset.quality,
      glass: glass
        ? {
            type: glass.material.type,
            transmission: g.transmission,
            ior: g.ior,
            thickness: g.thickness,
            clearcoat: g.clearcoat,
          }
        : null,
      terrainVerts: terrain?.geometry?.getAttribute('position')?.count ?? 0,
      villageCounts: exp.village.counts,
      hasBase: Boolean(byName('base-in-legno-tornito')),
      hasPlate: Boolean(byName('targhetta-ottone')) && Boolean(byName('incisione-targhetta')),
      hasSnow: Boolean(byName('fiocchi-di-neve')),
      hasLightning: Boolean(byName('fulmini')),
      shadowType: exp.renderer.shadowMap.type,
      shadows: exp.renderer.shadowMap.enabled,
      composerPasses: exp.postfx.composer.passes.length,
      bloom: exp.postfx.state.bloom,
      dof: exp.postfx.state.dof,
    };
  });

  expect(errors).toEqual([]);
  expect(info.ready).toBe(true);
  expect(info.state.quality).toBe('low');
  expect(info.state.frames).toBeGreaterThan(0);
  expect(info.state.particles).toBe(900);
  expect(info.state.triangles).toBeGreaterThan(100_000);
  expect(info.state.drawCalls).toBeGreaterThan(30);
  expect(info.glass?.type).toBe('MeshPhysicalMaterial');
  expect(info.glass?.transmission).toBe(1);
  expect(info.glass?.ior).toBeCloseTo(1.46, 2);
  expect(info.glass?.clearcoat).toBeGreaterThan(0.5);
  expect(info.terrainVerts).toBeGreaterThan(800);
  expect(info.villageCounts.pines).toBeGreaterThanOrEqual(30);
  expect(info.villageCounts.houses).toBeGreaterThanOrEqual(4);
  expect(info.hasBase && info.hasPlate && info.hasSnow && info.hasLightning).toBe(true);
  expect(info.shadows).toBe(true);
  expect(info.composerPasses).toBeGreaterThanOrEqual(5);
  expect(info.bloom).toBe(true);
  expect(info.dof).toBe(false);

  /* PWA: manifest, icons and service worker */
  const manifestRes = await page.request.get(`${APP}manifest.webmanifest`);
  expect(manifestRes.ok()).toBe(true);
  const manifest = await manifestRes.json();
  expect(manifest.name).toContain('Sfera di Neve');
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.some((i) => i.purpose === 'maskable' && i.sizes === '512x512')).toBe(true);
  for (const icon of manifest.icons) {
    expect((await page.request.get(`${APP}${icon.src}`)).ok(), icon.src).toBe(true);
  }
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => !!r)), {
      timeout: 25_000,
    })
    .toBe(true);

  expect(errors).toEqual([]);
});

test('shake, lightning, color grading, settings, about and photo capture work', async ({ page }) => {
  const errors = collectErrors(page);
  await openGlobe(page);

  /* Shake: wobble, snow impulse and bounded particle cloud */
  await page.locator('#btn-shake').click();
  await expect.poll(() => page.evaluate(() => window.__sfera.state().shakeCount)).toBe(1);
  const snow = await page.evaluate(() => {
    const b = window.__sfera;
    b.step(0.5, 0.03);
    const e = b.experience;
    return {
      energy: e.snow.sim.energy,
      stats: e.snow.sim.stats(),
      radius: e.snow.sim.radius,
    };
  });
  expect(snow.energy).toBeGreaterThan(0.05);
  expect(snow.stats.meanSpeed).toBeGreaterThan(0.4);
  expect(snow.stats.maxRadius).toBeLessThanOrEqual(snow.radius * 0.945);
  expect(snow.stats.minY).toBeGreaterThanOrEqual(1.15);

  /* Lightning: emissive bolt + cold point light */
  await page.locator('#btn-lightning').click();
  await expect.poll(() => page.evaluate(() => window.__sfera.state().strikes)).toBeGreaterThanOrEqual(1);
  const bolt = await page.evaluate(() => {
    const b = window.__sfera;
    const e = b.experience;
    const L = e.lightning;
    L.strike(true);
    e.step(0.12, 0.02);
    return {
      light: L.light.intensity,
      glowOpacity: L.glowMat.opacity,
      coreOpacity: L.coreMat.opacity,
      visible: L.glow.visible && L.core.visible,
      branches: L.glow.geometry.getAttribute('position')?.count ?? 0,
      cloudEmissive: e.village.cloudMaterial.emissiveIntensity,
    };
  });
  expect(bolt.visible).toBe(true);
  expect(bolt.light).toBeGreaterThan(1);
  expect(bolt.glowOpacity).toBeGreaterThan(0.1);
  expect(bolt.coreOpacity).toBeGreaterThan(0.1);
  expect(bolt.branches).toBeGreaterThan(30);
  expect(bolt.cloudEmissive).toBeGreaterThan(0.1);

  /* Settings dialog: grading, bloom, dof, focus trap + Escape */
  await page.locator('#btn-settings').click();
  await expect(page.locator('#settings')).toBeVisible();
  await page.locator('.grade-btn[data-grade="cinema"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-grade', 'cinema');
  await expect(page.locator('#grade-desc')).toContainText('petrolio');
  expect(await page.evaluate(() => window.__sfera.state().grade)).toBe('cinema');
  await page.locator('#chk-bloom').uncheck();
  await expect.poll(() => page.evaluate(() => window.__sfera.state().bloom)).toBe(false);
  await page.locator('#chk-bloom').check();
  await expect.poll(() => page.evaluate(() => window.__sfera.state().bloom)).toBe(true);
  await page.locator('#chk-rotate').uncheck();
  await expect.poll(() => page.evaluate(() => window.__sfera.state().autoRotate)).toBe(false);
  await expect(page.locator('#sel-quality option')).toHaveCount(4);
  await page.keyboard.press('Escape');
  await expect(page.locator('#settings')).toBeHidden();

  /* About dialog with the technical feature list */
  await page.locator('#btn-about').click();
  await expect(page.locator('#about')).toBeVisible();
  await expect(page.locator('.feature-grid li')).toHaveCount(10);
  await expect(page.locator('#about-stats')).toContainText('triangoli');
  await page.keyboard.press('Escape');
  await expect(page.locator('#about')).toBeHidden();

  /* Photo capture triggers a real PNG download */
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 45_000 }),
    page.locator('#btn-photo').click(),
  ]);
  const filename = download.suggestedFilename();
  expect(filename).toMatch(/^sfera-di-neve-\d{8}-\d{6}\.png$/);
  await expect(page.locator('#toast')).toContainText('Foto salvata');
  expect(await page.evaluate(() => window.__sfera.state().lastPhoto)).toBe(filename);

  /* Keyboard: Space shakes, R resets the view */
  await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null));
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => window.__sfera.state().shakeCount)).toBeGreaterThanOrEqual(2);

  expect(errors).toEqual([]);
});
