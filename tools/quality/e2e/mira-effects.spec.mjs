/*
 * MIRA effects: one effect at a time, full teardown on every change, and
 * overlays that stay anchored to the face when it moves, turns or scales.
 *
 * The camera is the controllable fake in helpers/mira-fake-camera.js (the
 * portrait already in the repository, posed by the test), so every check
 * has a ground truth. Effects are selected through window.__mira.select:
 * software-rendered headless Chromium blocks input while a model runs.
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = '/projects/mira/';

test.describe.configure({ mode: 'serial' });

async function boot(page) {
  await page.addInitScript({ path: join(HERE, 'helpers', 'mira-fake-camera.js') });
  await page.addInitScript({ path: join(HERE, 'helpers', 'mira-measure.js') });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(APP);
  await page.click('#btnStart');
  await expect(page.locator('#start')).not.toHaveClass(/\bon\b/, { timeout: 20000 });
  await expect.poll(() => page.evaluate(() => document.querySelector('#camera').videoWidth)).toBeGreaterThan(0);
  return errors;
}

async function select(page, id) {
  await page.evaluate((value) => window.__mira.select(value), id);
  await expect.poll(() => page.evaluate(() => window.__mira.state().effect)).toBe(id);
  await expect.poll(() => page.evaluate(() => window.__mira.loading()), { timeout: 90000 }).toBe(false);
}

/**
 * Wait until the tracked faces sit near the posed faces and have stopped
 * moving (the landmark filter has settled). The tracked frame centre is the
 * face's own centre, a fixed offset from the photo tile's centre, so the
 * "near" check is loose and the stability check is strict.
 */
async function settleOn(page, count = 1) {
  let last = null;
  await expect.poll(async () => {
    const now = await page.evaluate((n) => {
      const face = window.__mira.face();
      if (!face || face.faces.length < n) return null;
      const faces = face.faces.slice().sort((a, b) => a.x - b.x);
      for (let i = 0; i < n; i += 1) {
        const truth = window.__measure.truth(i);
        const near = faces.some((f) => Math.hypot(f.x - truth.x, f.y - truth.y) < truth.scale * 0.45);
        if (!near) return null;
      }
      return { faces, scale: window.__measure.truth(0).scale };
    }, count);
    if (!now) { last = null; return Infinity; }
    const moved = last ? Math.max(...now.faces.map((f, i) => Math.hypot(f.x - last.faces[i].x, f.y - last.faces[i].y, f.W - last.faces[i].W, (f.angle - last.faces[i].angle) * now.scale))) / now.scale : Infinity;
    last = now;
    return moved;
  }, { timeout: 45000, intervals: [400] }).toBeLessThan(0.006);
}

const CLEAN = {
  look: 'none',
  videoFilter: 'none',
  lookCanvasFilter: 'none',
  funParticles: 0,
  flakes: 0,
  echoFrames: 0,
  reactionParticles: 0,
  propPose: false,
  airStrokes: 0,
  puppetRigs: 0,
  game: false,
  palette: false,
  paletteHtml: 0,
  portraitMask: false,
  stickerDragging: false
};

function leftovers(state) {
  const out = {};
  for (const [key, value] of Object.entries(CLEAN)) if (state[key] !== value) out[key] = state[key];
  for (const [key, on] of Object.entries(state.trays)) if (on) out['tray.' + key] = true;
  return out;
}

test.describe('MIRA effects', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name === 'vision-mobile', 'The heavy pipeline runs on desktop; the phone layout is covered in mira.spec.');
  });

  test('switching effects leaves nothing behind', async ({ page }) => {
    test.setTimeout(300000);
    const errors = await boot(page);
    await page.evaluate(() => window.__cam.set({ faces: [{ x: 0.5, y: 0.5, s: 0.55 }] }));

    // One effect per family, each followed by "No effect": the frame must
    // come back clean, with no state the next effect could inherit.
    const tour = [
      ['vangogh', (s) => s.look === 'vangogh'],
      ['crown', (s) => s.faces > 0],
      ['dog', (s) => s.faces > 0],
      ['zombie', (s) => s.videoFilter !== 'none'],
      ['bubble', (s) => s.faces > 0],
      ['hexshades', (s) => s.propPose],
      ['confetti', (s) => s.faces > 0],
      ['scan', (s) => s.trays.scan],
      ['snack', (s) => s.game && s.trays.game],
      ['airdraw', (s) => s.trays.hand],
      ['space', (s) => s.portraitMask]
    ];
    for (const [id, active] of tour) {
      await select(page, id);
      await expect.poll(() => page.evaluate(() => window.__mira.state()), { timeout: 45000, message: id + ' is running' })
        .toEqual(expect.objectContaining({ effect: id }));
      await expect.poll(async () => active(await page.evaluate(() => window.__mira.state())), { timeout: 45000, message: id + ' is active' }).toBe(true);
      if (id === 'bubble' || id === 'confetti') {
        await page.evaluate(() => window.__mira.setMetrics({ smile: 1, jawOpen: 0.9 }));
        await page.waitForTimeout(1500);
        await page.evaluate(() => window.__mira.setMetrics(null));
      }
      if (id === 'scan') {
        await page.click('#btnAnalyze');
        await expect.poll(() => page.evaluate(() => window.__mira.state().palette), { timeout: 20000 }).toBe(true);
      }

      await select(page, 'none');
      await expect.poll(async () => leftovers(await page.evaluate(() => window.__mira.state())), { timeout: 5000, message: 'after ' + id }).toEqual({});
      await expect.poll(() => page.evaluate(() => window.__mira.painted().fx), { timeout: 5000, message: 'overlay empty after ' + id }).toBe(0);
    }

    // Direct switches between effects: the colour filter and CSS filter of
    // one effect never survive into the next.
    await select(page, 'cyber');
    await select(page, 'cat');
    let state = await page.evaluate(() => window.__mira.state());
    expect(state.look === 'none' || state.lookFading).toBe(true);
    await expect.poll(() => page.evaluate(() => window.__mira.state().look)).toBe('none');
    await select(page, 'zombie');
    await select(page, 'glasses');
    state = await page.evaluate(() => window.__mira.state());
    expect(state.videoFilter).toBe('none');
    expect(state.lookCanvasFilter).toBe('none');
    expect(errors).toEqual([]);
  });

  // Overlays must follow the face: position, in-plane rotation and scale.
  // Reference pose P0; for each other pose the overlay's centre of mass is
  // predicted by moving, rotating and scaling its offset from the face at P0
  // the way the face itself moved. The error is in face heights.
  const POSES = [
    { name: 'left', x: 0.38 },
    { name: 'right', x: 0.62 },
    { name: 'tilt +20°', roll: 0.35 },
    { name: 'tilt -20°', roll: -0.35 },
    { name: 'smaller', s: 0.4 },
    { name: 'tilt and smaller', roll: 0.3, s: 0.42, x: 0.45 }
  ];
  for (const id of ['crown', 'dog', 'glasses', 'robot']) {
    test(`${id} stays anchored when the head moves, tilts and scales`, async ({ page }) => {
      test.setTimeout(240000);
      const errors = await boot(page);
      const P0 = { x: 0.5, y: 0.52, s: 0.52, roll: 0 };
      await page.evaluate((f) => window.__cam.set({ faces: [f] }), P0);
      await select(page, id);
      await settleOn(page);
      const ref = await page.evaluate(() => ({ m: window.__measure.moments(), t: window.__measure.truth() }));
      expect(ref.m.n, 'the effect paints').toBeGreaterThan(300);
      const d0 = { x: ref.m.cx - ref.t.x, y: ref.m.cy - ref.t.y };
      const report = [];
      for (const pose of POSES) {
        await page.evaluate((f) => window.__cam.set({ faces: [f] }), { ...P0, ...pose });
        await settleOn(page);
        const { m, t } = await page.evaluate(() => ({ m: window.__measure.moments(), t: window.__measure.truth() }));
        const k = t.scale / ref.t.scale;
        const a = t.angle - ref.t.angle;
        const want = { x: t.x + k * (d0.x * Math.cos(a) - d0.y * Math.sin(a)), y: t.y + k * (d0.x * Math.sin(a) + d0.y * Math.cos(a)) };
        const error = Math.hypot(m.cx - want.x, m.cy - want.y) / t.scale;
        const area = m.n / ref.m.n / (k * k);
        report.push({ pose: pose.name, error: +error.toFixed(3), area: +area.toFixed(2) });
      }
      console.log(`[anchoring] ${id} ${JSON.stringify(report)}`);
      await test.info().attach(`${id}-anchoring.json`, { body: JSON.stringify(report, null, 2), contentType: 'application/json' });
      for (const row of report) {
        expect(row.error, `${id} ${row.pose}: centre error in face heights`).toBeLessThan(0.1);
        expect(row.area, `${id} ${row.pose}: painted area scales with the face`).toBeGreaterThan(0.6);
        expect(row.area, `${id} ${row.pose}: painted area scales with the face`).toBeLessThan(1.6);
      }
      expect(errors).toEqual([]);
    });
  }

  test('rear camera is not mirrored and overlays follow the real side of the face', async ({ page }) => {
    test.setTimeout(180000);
    const errors = await boot(page);
    await page.evaluate(() => window.__cam.set({ faces: [{ x: 0.32, y: 0.52, s: 0.5 }] }));
    await select(page, 'crown');
    await settleOn(page);
    expect(await page.evaluate(() => window.__mira.mirrored())).toBe(true);
    const front = await page.evaluate(() => ({ m: window.__measure.moments(), t: window.__measure.truth(), half: innerWidth / 2 }));
    expect(front.t.x, 'mirrored: a face on the camera\'s left shows on the right').toBeGreaterThan(front.half);
    expect(Math.abs(front.m.cx - front.t.x) / front.t.scale).toBeLessThan(0.3);

    await page.click('#btnFlip');
    await expect.poll(() => page.evaluate(() => window.__cam.facing())).toBe('environment');
    await expect.poll(() => page.evaluate(() => window.__mira.mirrored())).toBe(false);
    await expect(page.locator('#camera')).not.toHaveClass(/mirrored/);
    await settleOn(page);
    const rear = await page.evaluate(() => ({ m: window.__measure.moments(), t: window.__measure.truth(), half: innerWidth / 2 }));
    expect(rear.t.x, 'unmirrored: the face stays on the left').toBeLessThan(rear.half);
    expect(Math.abs(rear.m.cx - rear.t.x) / rear.t.scale, 'the crown follows the face to the left').toBeLessThan(0.3);
    expect(errors).toEqual([]);
  });

  test('two faces each get the effect', async ({ page }) => {
    test.setTimeout(180000);
    const errors = await boot(page);
    await page.evaluate(() => window.__cam.set({ faces: [{ x: 0.28, y: 0.55, s: 0.42 }, { x: 0.72, y: 0.55, s: 0.42, roll: -0.25 }] }));
    await select(page, 'crown');
    await expect.poll(() => page.evaluate(() => window.__mira.state().faceList), { timeout: 30000 }).toBe(2);
    await settleOn(page, 2);
    const halves = await page.evaluate(() => {
      const canvas = document.querySelector('#fxCanvas');
      const ctx = canvas.getContext('2d');
      const w = canvas.width, h = canvas.height;
      const count = (x0) => { const d = ctx.getImageData(x0, 0, w / 2, h).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 24) n += 1; return n; };
      return [count(0), count(Math.floor(w / 2))];
    });
    expect(halves[0]).toBeGreaterThan(100);
    expect(halves[1]).toBeGreaterThan(100);
    expect(errors).toEqual([]);
  });
});
