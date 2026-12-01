import { expect, test } from '@playwright/test';

/* MORFALIA: the Kenney Mini Characters as Mimo, the Professor and the visitors. */
const APP = '/games/morfalia/';
test.setTimeout(120_000);
test.use({ video: 'off', trace: 'off' });

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('response', (r) => /morfalia/.test(r.url()) && r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(APP);
  // a 3D world drawn without a GPU: click through the DOM, without waiting for frames
  await page.waitForFunction(() => window.__morfalia?.renderer, null, { timeout: 60_000 });
  await page.evaluate(() => document.querySelector('#btn-new-game').click());
  await page.waitForFunction(() => window.__morfalia?.renderer?.mimo, null, { timeout: 60_000 });
});
test.afterEach(() => expect(errors).toEqual([]));

test('Mimo and the Professor are animated Kenney characters, light on triangles', async ({ page }) => {
  const info = await page.evaluate(() => {
    const R = window.__morfalia.renderer;
    let meshes = 0, bones = 0, tris = 0;
    R.mimo.root.traverse((o) => {
      if (o.isSkinnedMesh) { meshes++; tris += o.geometry.index.count / 3; }
      if (o.isBone) bones++;
    });
    return { meshes, bones, tris, clips: Object.keys(R.cast.clips), prof: !!R.prof, visitors: R.visitors.length };
  });
  expect(info.meshes).toBe(1);
  expect(info.bones).toBe(7);
  expect(info.tris).toBeLessThan(1200);
  for (const c of ['idle', 'walk', 'sprint', 'interact-right', 'emote-yes']) expect(info.clips).toContain(c);
  expect(info.prof).toBe(true);
  expect(info.visitors).toBeGreaterThan(0);
});

test('walking plays the run, a tap on a tile plays a gesture', async ({ page }) => {
  // the chapter intro pauses the game: read it through
  await page.evaluate(() => {
    const { hud } = window.__morfalia;
    for (let i = 0; i < 40 && hud.isModalOpen(); i++) { hud.advanceDialog(); hud.closePanel(); }
  });
  await page.evaluate(() => { const { sim } = window.__morfalia; const p = sim.state.player; sim.setTapTarget(p.x, p.y + 4); });
  await expect.poll(() => page.evaluate(() => window.__morfalia.renderer.mimo.currentName), { timeout: 20_000 }).toMatch(/walk|sprint/);
  const gesture = await page.evaluate(() => {
    const { sim, renderer } = window.__morfalia;
    const p = sim.state.player;
    sim.walkTarget = null;
    sim.interactAtTile(Math.floor(p.x), Math.floor(p.y) + 1);
    return new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(renderer.mimo.once?.getClip().name))));
  });
  expect(gesture).toBe('interact-right');
});
