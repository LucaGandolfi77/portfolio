import { expect, test } from '@playwright/test';

/* FIDENZA APERTA: the open-world game on the Fidenza 3D model. */
const APP = '/games/fidenza-aperta/';
test.setTimeout(240_000);
// a whole 3D town drawn without a GPU: no video, and the lowest quality
test.use({ video: 'off', trace: 'off' });

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('response', (r) => /fidenza-(aperta|3d)/.test(r.url()) && r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  // every test has its own fresh storage: only the quality is set
  await page.addInitScript(() => localStorage.setItem('fidenza-aperta.quality', 'bassa'));
  await page.goto(APP);
  await expect(page.locator('html')).toHaveAttribute('data-ready', '1', { timeout: 120_000 });
});
test.afterEach(() => expect(errors).toEqual([]));

/** Starts a new game and closes the first phone call. */
async function start(page) {
  await page.getByRole('button', { name: 'Nuova partita' }).click();
  await expect(page.locator('#dialog')).toContainText('Bar Aurora');
  await page.evaluate(() => document.querySelector('#dialog button').click());
  await expect(page.locator('#objective')).toContainText('Bar Aurora');
}
/** Runs the game by hand for a while (a fixed step, independent of the frame rate). */
const sim = (page, sec, keys = []) => page.evaluate(([sec, keys]) => {
  const g = window.__aperta;
  for (const k of keys) g.input.held.add(k);
  for (let i = 0; i < Math.round(sec / 0.033); i++) {
    g.input.poll(); g.time += 0.033; g.dt = 0.033; g.save.clock += 0.033; g.step(0.033); g.input.edges.clear();
  }
  for (const k of keys) g.input.held.delete(k);
}, [sec, keys]);
/** Answers every line of a dialogue with its first choice. */
const clickThrough = async (page, n = 12) => {
  for (let i = 0; i < n; i++) {
    const open = await page.evaluate(() => { const d = document.querySelector('#dialog'); if (d.hidden) return false; d.querySelector('button').click(); return true; });
    await page.waitForTimeout(open ? 150 : 300);
  }
};
/** The first mission: walk up to Zia Rina at the Bar Aurora and listen. */
async function firstMission(page) {
  await page.evaluate(() => { const g = window.__aperta; const d = g.missions.door('aurora'); g.player.place(d.x + 1, d.z); });
  await expect(page.locator('#dialog')).toContainText('Lasciati guardare', { timeout: 15_000 });
  await clickThrough(page);
  await expect.poll(() => page.evaluate(() => window.__aperta.save.story)).toBe(1);
}

test('the game loads the town and the characters, and the story begins', async ({ page }) => {
  await start(page);
  const info = await page.evaluate(() => {
    const g = window.__aperta;
    let meshes = 0, bones = 0, tris = 0;
    g.player.root.traverse((o) => {
      if (o.isSkinnedMesh) { meshes++; tris += o.geometry.index.count / 3; }
      if (o.isBone) bones++;
    });
    return {
      clips: Object.keys(g.assets.clipsOf.get('nico')), women: Object.keys(g.assets.clipsOf.get('rina')), bones, tris, vehicles: Object.keys(g.assets.vehicles), rooms: Object.keys(g.assets.interiors),
      meshes, places: g.world.places.length, day: document.querySelector('#day').textContent,
    };
  });
  for (const c of ['idle', 'walk', 'run', 'sit', 'drive', 'pedal', 'dance', 'wave', 'cheer', 'drink', 'sweep']) {
    expect(info.clips).toContain(c);
    expect(info.women).toContain(c);
  }
  for (const v of ['utilitaria', 'bici', 'trattore', 'ultraleggero', 'mongolfiera']) expect(info.vehicles).toContain(v);
  expect(info.rooms.sort()).toEqual(['bar', 'casa', 'duomo', 'officina', 'osteria']);
  // one mesh, one material, 23 bones and under 3,500 triangles per person
  expect(info.meshes).toBe(1);
  expect(info.bones).toBe(23);
  expect(info.tris).toBeLessThan(3500);
  expect(info.places).toBeGreaterThan(300);
  expect(info.day).toBe('Mercoledì');
});

test('walking, then the first mission at the Bar Aurora', async ({ page }) => {
  await start(page);
  const moved = await page.evaluate(() => window.__aperta.player.pos.clone());
  await sim(page, 1.5, ['fwd']);
  const after = await page.evaluate(() => window.__aperta.player.pos.clone());
  expect(Math.hypot(after.x - moved.x, after.z - moved.z)).toBeGreaterThan(1.5);
  await firstMission(page);
  expect(await page.evaluate(() => window.__aperta.save.money)).toBe(50);
});

test('an open bar: in through the door, a coffee at the counter, a delivery', async ({ page }) => {
  await start(page);
  await firstMission(page);
  const bar = await page.evaluate(async () => {
    const g = window.__aperta;
    const b = g.world.places.find((p) => p.name === 'Bar Nuovo');
    const [x, z, yaw] = b.door;
    g.player.place(x + Math.sin(yaw) * 1.2, z + Math.cos(yaw) * 1.2);
    return b.name;
  });
  await sim(page, 0.6);
  await expect(page.locator('#prompt')).toContainText(`Entra: ${bar}`);
  await page.keyboard.press('KeyE');
  await expect(page.locator('#place')).toContainText(bar);
  expect(await page.evaluate(() => window.__aperta.interior.type)).toBe('bar');
  await page.evaluate(() => { const g = window.__aperta; const a = g.interior.info.acts.find((x) => x.act === 'bancone'); g.player.place(a.pos.x, a.pos.z); });
  await sim(page, 0.3);
  await expect(page.locator('#prompt')).toContainText('Ordina al banco');
  await page.keyboard.press('KeyE');
  await expect(page.locator('#menu')).toBeVisible();
  await page.evaluate(() => [...document.querySelectorAll('#menu li button')].find((b) => b.textContent.startsWith('Caffè')).click());
  expect(await page.evaluate(() => window.__aperta.save.coffee)).toBe(2);
  await page.keyboard.press('KeyE');
  await expect(page.locator('#menu li button', { hasText: 'consegna' })).toBeVisible();
  await page.evaluate(() => [...document.querySelectorAll('#menu li button')].find((b) => b.textContent.includes('consegna')).click());
  await expect(page.locator('#objective')).toContainText('Consegna a');
  await expect(page.locator('#timer')).toBeVisible();
  expect(await page.evaluate(() => window.__aperta.interior)).toBeNull();
});

test('driving a car and taking off in the ultralight', async ({ page }) => {
  await start(page);
  const car = await page.evaluate(() => {
    const g = window.__aperta;
    const v = g.parked.add('utilitaria', g.player.pos.x + 3, g.player.pos.z, 0, { tag: 'prova' });
    g.player.enter(v);
    return g.player.vehicle?.id;
  });
  expect(car).toBe('utilitaria');
  await sim(page, 3, ['fwd']);
  expect(await page.evaluate(() => window.__aperta.player.vehicle.speed)).toBeGreaterThan(8);
  const flight = await page.evaluate(() => {
    const g = window.__aperta;
    g.player.vehicle.speed = 0; g.player.vehicle.vel.set(0, 0, 0);
    g.player.leave();
    const p = g.parked.byTag('ultraleggero');
    g.player.enter(p);
    return p.id;
  });
  expect(flight).toBe('ultraleggero');
  await sim(page, 7, ['run']);
  await sim(page, 1, ['run', 'fwd']);
  await sim(page, 4, ['run']);
  const air = await page.evaluate(() => { const v = window.__aperta.player.vehicle; return { air: v.airborne, y: v.pos.y }; });
  expect(air.air).toBe(true);
  expect(air.y).toBeGreaterThan(20);
  await expect(page.locator('#speed')).toContainText('m');
});

test('the interiors modelled in Blender: Duomo, officina, casa, osteria', async ({ page }) => {
  await start(page);
  const rooms = await page.evaluate(() => {
    const g = window.__aperta;
    g.save.clock = 2 * 1440 + 12 * 60 + 30;
    const out = {};
    const rest = g.world.places.find((p) => p.kind === 'restaurant' && p.door);
    for (const pl of [g.world.byId.duomo, g.world.byId.officina, g.world.byId.casa, rest]) {
      const c = g.interiors.enter(pl);
      out[c.type] = { acts: c.info.acts.map((a) => a.act), people: c.people.length };
      g.interiors.leave();
    }
    return out;
  });
  expect(rooms.duomo.acts).toContain('candele');
  expect(rooms.officina.acts).toContain('garage');
  expect(rooms.casa.acts).toEqual(expect.arrayContaining(['letto', 'gatto', 'moka', 'pc']));
  expect(rooms.osteria.acts).toContain('bancone');
  expect(rooms.duomo.people).toBeGreaterThan(0);
});

test('Saturday night: the Notte Bianca fills Piazza Garibaldi', async ({ page }) => {
  await start(page);
  await page.evaluate(() => { const g = window.__aperta; g.save.clock = 5 * 1440 + 21 * 60 + 10; g.events.refresh(); });
  const ev = await page.evaluate(() => { const e = window.__aperta.events; return { on: e.on.notte, dancers: e.sets.notte?.people.length, stage: !!e.stage }; });
  expect(ev.on).toBe(true);
  expect(ev.stage).toBe(true);
  expect(ev.dancers).toBeGreaterThan(5);
});

test('the phone lists the bars open now and the map sets the navigator', async ({ page }) => {
  await start(page);
  await page.keyboard.press('KeyT');
  await page.locator('#phone [data-tab="bar"]').click();
  await expect(page.locator('#phone .list li.open').first()).toBeVisible();
  await page.locator('#phone .list li.open button').first().click();
  expect(await page.evaluate(() => window.__aperta.gps.target)).not.toBeNull();
  await page.keyboard.press('KeyM');
  await expect(page.locator('#map')).toBeVisible();
  await page.locator('#map [data-close]').click();
  await expect(page.locator('#map')).toBeHidden();
});

test('the service worker keeps the game and the town for offline play', async ({ page }) => {
  const cached = await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    for (let i = 0; i < 150; i++) {
      for (const k of await caches.keys()) {
        if (!k.startsWith('fidenza-aperta-')) continue;
        const c = await caches.open(k);
        if (await c.match('models/personaggi-uomini.glb') && await c.match('../../projects/fidenza-3d/models/fidenza.glb') && await c.match('data/world.json')) return true;
      }
      await new Promise((r) => setTimeout(r, 200));
    }
    return false;
  });
  expect(cached).toBe(true);
});

test('nothing runs off the screen', async ({ page }) => {
  await start(page);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(over).toBeLessThanOrEqual(0);
  const w = page.viewportSize().width;
  for (const sel of ['#hud', '#minimap', '#objective']) {
    const b = await page.locator(sel).boundingBox();
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(w);
  }
});
