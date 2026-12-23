import { expect, test } from '@playwright/test';

/* MORFALIA: Gemma (internal id `mimo`), Orsola (`prof`) and the seven Custodi are the game's own Blender models. */
const APP = '/games/morfalia/';
test.setTimeout(240_000);
test.use({ video: 'off', trace: 'off', serviceWorkers: 'block' });   // the worker would answer for a missing file

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('response', (r) => /morfalia/.test(r.url()) && r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(APP);
  // a 3D world drawn without a GPU: click through the DOM, without waiting for frames
  await page.waitForFunction(() => window.__morfalia?.renderer, null, { timeout: 150_000 });
  await page.evaluate(() => document.querySelector('#btn-new-game').click());
  await page.waitForFunction(() => window.__morfalia?.renderer?.mimo, null, { timeout: 150_000 });
});
test.afterEach(() => expect(errors).toEqual([]));

test('Gemma, Orsola and the Custodi are original Blender models', async ({ page }) => {
  const info = await page.evaluate(() => {
    const R = window.__morfalia.renderer;
    let meshes = 0, bones = 0, tris = 0;
    R.mimo.root.traverse((o) => {
      if (o.isSkinnedMesh) { meshes++; tris += o.geometry.index.count / 3; }
      if (o.isBone) bones++;
    });
    return { meshes, bones, tris, core: !!R.mimo.core, clips: Object.keys(R.cast.clips), prof: !!R.prof, cast: R.cast.ids };
  });
  expect(info.core).toBe(true);
  expect(info.meshes).toBe(2);          // the body and the glowing core
  expect(info.bones).toBe(7);
  expect(info.tris).toBeLessThan(2600);
  for (const c of ['idle', 'walk', 'sprint', 'interact-right', 'emote-yes']) expect(info.clips).toContain(c);
  expect(info.prof).toBe(true);
  for (const id of ['marco', 'chiara', 'nives', 'leo', 'silvia', 'elena', 'tobia']) expect(info.cast).toContain(id);
});

test('a missing model file keeps the sculpted figures and the game goes on', async ({ page }) => {
  await page.route('**/models/orsola.glb', (r) => r.fulfill({ status: 200, body: 'broken' }));
  await page.goto(APP);
  await page.waitForFunction(() => window.__morfalia?.renderer, null, { timeout: 150_000 });
  const r = await page.evaluate(async () => {
    const R = window.__morfalia.renderer;
    await R.charactersReady;
    return { cast: R.cast, drawn: !!R.mimoMesh.parent && !!R.profMesh.parent };
  });
  expect(r).toEqual({ cast: null, drawn: true });
});

test('one tap walks around a wall, and the guide points at the next step', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { sim, hud } = window.__morfalia;
    for (let i = 0; i < 40 && hud.isModalOpen(); i++) { hud.advanceDialog(); hud.closePanel(); }
    const p = sim.state.player;
    const x = Math.floor(p.x), y = Math.floor(p.y);
    sim.region.residents = [];
    for (let dx = -3; dx <= 3; dx++) for (let dy = -1; dy <= 6; dy++) { sim.region.tiles[y + dy][x + dx] = 'grass'; delete sim.region.objects[`${x + dx},${y + dy}`]; }
    for (let dx = -2; dx <= 2; dx++) sim.region.objects[`${x + dx},${y + 2}`] = { type: 'boulder', x: x + dx, y: y + 2, solid: true };
    sim.setTapTarget(x + 0.5, y + 4.5);
    for (let i = 0; i < 900 && sim.walkTarget; i++) sim.update(1 / 60);
    hud.refreshHud();
    return { d: Math.hypot(p.x - x - 0.5, p.y - y - 4.5), hint: document.getElementById('quest-hint').textContent };
  });
  expect(r.d).toBeLessThan(0.3);
  expect(r.hint.length).toBeGreaterThan(5);
});

test('walking plays the run, a tap on a tile plays a gesture', async ({ page }) => {
  // the chapter intro pauses the game: read it through
  await page.evaluate(() => {
    const { hud } = window.__morfalia;
    for (let i = 0; i < 40 && hud.isModalOpen(); i++) { hud.advanceDialog(); hud.closePanel(); }
  });
  // sample the clip on every frame: with a GPU the 4-tile walk is over before a slow poll looks
  const seen = await page.evaluate(() => new Promise((ok) => {
    const { sim, renderer } = window.__morfalia;
    const p = sim.state.player;
    sim.setTapTarget(p.x, p.y + 4);
    const names = new Set();
    const t0 = performance.now();
    const look = () => {
      names.add(renderer.mimo.currentName);
      if (performance.now() - t0 < 15_000 && sim.walkTarget) requestAnimationFrame(look);
      else ok([...names].join(','));
    };
    requestAnimationFrame(look);
  }));
  expect(seen).toMatch(/walk|sprint/);
  const gesture = await page.evaluate(() => {
    const { sim, renderer } = window.__morfalia;
    const p = sim.state.player;
    sim.walkTarget = null;
    sim.interactAtTile(Math.floor(p.x), Math.floor(p.y) + 1);
    return new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(renderer.mimo.once?.getClip().name))));
  });
  expect(gesture).toBe('interact-right');
});

test('tapping the tall Sanctuary picks its tile, not the path in front', async ({ page }) => {
  const result = await page.evaluate(() => {
    const { sim, hud, renderer } = window.__morfalia;
    for (let i = 0; i < 40 && hud.isModalOpen(); i++) hud.advanceDialog();
    sim.state.inventory = { wood: 6, stone: 4, clay: 3 };
    sim.state.player.x = 30;
    sim.state.player.y = 13.2;
    renderer.camLookAt.x = 30;
    renderer.camLookAt.z = 13.2;
    renderer.render(sim, 0.016, null);
    const screen = renderer.projectToScreen(30.5, 1, 12.5);
    const picked = renderer.pickObjectAt(screen.x, screen.y);
    if (picked) sim.setTapTarget(picked.x, picked.y);
    return {
      picked: picked && { type: picked.obj.type, x: picked.obj.x, y: picked.obj.y },
      dialog: document.getElementById('dialog-box')?.className,
      text: document.getElementById('dialog-text')?.textContent || '',
    };
  });
  expect(result.picked).toEqual({ type: 'sanctuary', x: 30, y: 12 });
  expect(result.dialog).not.toContain('hidden');
  expect(result.text).toContain('Occorrente');
  await expect(page.locator('#dialog-choices')).toContainText('Ripara');
  await page.locator('#dialog-choices button').first().click();
  const repaired = await page.evaluate(() => ({
    repaired: window.__morfalia.sim.region.sanctuaryRepaired,
    inventory: window.__morfalia.sim.state.inventory,
  }));
  expect(repaired.repaired).toBe(true);
  expect(repaired.inventory).toEqual({});
});

test('a repaired Sanctuary calls the Custodi back: Mastro Marco tells his story', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const { sim, hud, renderer } = window.__morfalia;
    for (let i = 0; i < 40 && hud.isModalOpen(); i++) { hud.advanceDialog(); hud.closePanel(); }
    sim.state.regions.landa.sanctuaryRepaired = true;
    sim.checkArrivals();
    for (let i = 0; i < 10 && hud.isModalOpen(); i++) hud.advanceDialog();
    sim.talkToVisitor('marco');
    const first = document.querySelector('#dialog-box, .dialog-box')?.innerText || '';
    for (let i = 0; i < 20 && hud.isModalOpen(); i++) hud.advanceDialog();
    sim.addItem('wood', 10);
    sim.talkToVisitor('marco');
    for (let i = 0; i < 20 && hud.isModalOpen(); i++) hud.advanceDialog();
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    return { here: sim.visitorsHere.map((v) => v.id), first, step: sim.state.visitors.marco.step, actors: [...renderer.visitors.keys()] };
  });
  expect(r.here).toEqual(['marco', 'chiara']);
  expect(r.first).toContain('Mastro Marco');
  expect(r.step).toBe(1);
  expect(r.actors.sort()).toEqual(['chiara', 'marco']);
  await page.evaluate(() => window.__morfalia.hud.openPanel('story'));
  await page.locator('.tab-btn', { hasText: 'Custodi' }).click();
  await expect(page.locator('#sheet, body')).toContainText('Biblioteca delle Vele');
  await expect(page.locator('body')).toContainText('Le avventure di Pinocchio');
});

test('no element lets a double tap or a pinch zoom the page', async ({ page }) => {
  const zoomable = await page.evaluate(() => [...document.body.querySelectorAll('*')]
    .filter((el) => /auto|manipulation|pinch-zoom/.test(getComputedStyle(el).touchAction))
    .map((el) => el.id || el.className || el.tagName));
  expect(zoomable).toEqual([]);
});
