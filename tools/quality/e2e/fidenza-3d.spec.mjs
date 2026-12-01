import { expect, test } from '@playwright/test';

/* Fidenza 3D: a static PWA that shows the city built in Blender (models/fidenza.glb). */
const APP = '/projects/fidenza-3d/';
test.setTimeout(90_000);

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('response', (r) => r.url().includes('/fidenza-3d/') && r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(APP);
  await expect(page.locator('html')).toHaveAttribute('data-ready', '1', { timeout: 60_000 });
});
test.afterEach(() => expect(errors).toEqual([]));

const view = (page) => page.evaluate(() => {
  const { camera, controls, renderer, places } = window.__fidenza;
  const off = camera.position.clone().sub(controls.target);
  return {
    target: [controls.target.x, controls.target.z],
    tilt: Math.acos(off.y / off.length()),
    triangles: renderer.info.render.triangles,
    places: places.length,
    curated: places.filter((p) => p.curated).length,
  };
});
const near = ([x, z], [px, pz], r = 3) => Math.hypot(x - px, z - pz) < r;

test('the city loads from the Blender model with its places', async ({ page }) => {
  const v = await view(page);
  expect(v.curated).toBe(22);
  expect(v.places).toBeGreaterThan(200);
  expect(v.triangles).toBeGreaterThan(20_000);
  await expect(page.locator('.pin', { hasText: 'Duomo di San Donnino' })).toBeVisible();
  await expect(page.locator('.credits')).toContainText('OpenStreetMap');
  const meshes = await page.evaluate(() => {
    const names = [];
    window.__fidenza.scene.traverse((o) => o.isMesh && names.push(o.name));
    return names;
  });
  for (const n of ['monumenti', 'strade', 'alberi', 'aree', 'acqua', 'ferrovia', 'terreno', 'insegne']) expect(meshes).toContain(n);
  expect(meshes.filter((n) => n.startsWith('edifici_')).length).toBeGreaterThan(20);
});

test('the outskirts arrive after the centre', async ({ page }) => {
  await expect(page.locator('html')).toHaveAttribute('data-outskirts', '1', { timeout: 60_000 });
  const meshes = await page.evaluate(() => {
    const names = [];
    window.__fidenza.scene.traverse((o) => o.isMesh && names.push(o.name));
    return names;
  });
  for (const n of ['strade_periferia', 'aree_periferia', 'alberi_periferia']) expect(meshes).toContain(n);
  expect(meshes.filter((n) => /^edifici_.*_periferia$/.test(n)).length).toBeGreaterThan(5);
  await expect(page.locator('#status')).toBeHidden();
});

test('shops and bars: a filter, a search and a card with address and hours', async ({ page }) => {
  await page.getByRole('button', { name: /Luoghi/ }).click();
  await page.locator('.chips button', { hasText: 'Negozi' }).click();
  expect(Number((await page.locator('#list .count').textContent()).match(/\d+/)[0])).toBeGreaterThan(80);
  await page.locator('.chips button', { hasText: 'Mangiare' }).click();
  expect(Number((await page.locator('#list .count').textContent()).match(/\d+/)[0])).toBeGreaterThan(40);
  const name = await page.evaluate(() => window.__fidenza.places.find((p) => p.category === 'food' && p.hours && p.address).name);
  await page.locator('.search').fill(name);
  await page.locator('#list li', { hasText: name }).first().click();
  await expect(page.locator('#card h2')).toHaveText(name);
  await expect(page.locator('#card .meta')).toContainText('Indirizzo');
  await expect(page.locator('#card .meta')).toContainText('Orari');
});

test('a place picked from the list opens its card and the camera flies there', async ({ page }) => {
  await page.getByRole('button', { name: /Luoghi/ }).click();
  await expect(page.locator('#list li', { hasText: 'Porta di San Donnino' })).toBeVisible();
  await page.locator('#list li', { hasText: 'Duomo di San Donnino' }).click();
  await expect(page.locator('#card h2')).toHaveText('Duomo di San Donnino');
  await expect(page.locator('#card .text')).toContainText('Via Francigena');
  await expect.poll(async () => near((await view(page)).target, [-267.5, 2.7])).toBe(true);
  await page.locator('#card [data-close]').click();
  await expect(page.locator('#card')).toBeHidden();
});

test('tapping a pin opens its card', async ({ page }) => {
  await page.locator('.pin', { hasText: 'Teatro Girolamo Magnani' }).click();
  await expect(page.locator('#card h2')).toHaveText('Teatro Girolamo Magnani');
  await page.locator('#card .go').click();
  await expect.poll(async () => near((await view(page)).target, [-94, 72.1])).toBe(true);
});

test('the top view looks straight down and Centro brings the start view back', async ({ page }) => {
  const start = await view(page);
  await page.getByRole('button', { name: /Dall.alto/ }).click();
  await expect.poll(async () => (await view(page)).tilt).toBeLessThan(0.05);
  await expect(page.getByRole('button', { name: /Dall.alto/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /Centro/ }).click();
  await expect.poll(async () => near((await view(page)).target, start.target, 1)).toBe(true);
});

test('the service worker keeps the model for offline use', async ({ page }) => {
  const cached = await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    for (let i = 0; i < 100; i++) {
      for (const k of await caches.keys()) {
        const c = await caches.open(k);
        if (k.startsWith('fidenza-3d-') && await c.match('models/fidenza.glb') && await c.match('models/fidenza-periferia.glb')) return true;
      }
      await new Promise((r) => setTimeout(r, 200));
    }
    return false;
  });
  expect(cached).toBe(true);
});

test('nothing runs off the screen', async ({ page }) => {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(over).toBeLessThanOrEqual(0);
  for (const sel of ['.dock', '.bar h1', '#compass']) {
    const b = await page.locator(sel).boundingBox();
    const w = page.viewportSize().width;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(w);
  }
});
