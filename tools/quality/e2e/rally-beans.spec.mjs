import { expect, test } from '@playwright/test';

const APP = '/games/rally-beans/';
test.use({ video: 'off', viewport: { width: 390, height: 780 } });

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(APP);
  await page.waitForFunction(() => window.__dbg);
});
test.afterEach(() => expect(errors).toEqual([]));

/** Body frames (see js/body.js) for a minimum-jerk swing of the racket wrist, 30 fps. */
const swingFrames = (from, to, dur, t0, hand = 'R') => {
  const frames = [];
  const n = Math.round(dur * 30) + 12;
  for (let i = 0; i < n; i++) {
    const u = Math.min(1, i / Math.round(dur * 30)), k = 10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5;
    const w = { x: from[0] + (to[0] - from[0]) * k, y: from[1] + (to[1] - from[1]) * k, v: 1 };
    const rest = { x: 0.6, y: -1.2, v: 1 };
    frames.push({ t: t0 + i * 33.3, sw: 0.22, shoulders: true, hips: true, nose: { x: 0, y: 0.85, v: 1 },
      wrist: hand === 'R' ? { L: { ...rest, x: -0.6 }, R: w } : { L: w, R: rest }, elbow: { L: rest, R: rest } });
  }
  return frames;
};
const idle = (t0, n, up = null) => Array.from({ length: n }, (_, i) => ({
  t: t0 + i * 33.3, sw: 0.22, shoulders: true, hips: true, nose: { x: 0, y: 0.85, v: 1 },
  wrist: { L: { x: -0.6, y: up === 'L' ? 1.4 : -1.2, v: 1 }, R: { x: 0.6, y: up === 'R' ? 1.4 : -1.2, v: 1 } },
  elbow: { L: { x: -0.5, y: -0.6, v: 1 }, R: { x: 0.5, y: -0.6, v: 1 } }
}));

test('boots to the title screen with the privacy note and no errors', async ({ page }) => {
  await expect(page.locator('#title')).toBeVisible();
  await expect(page.locator('#privacy')).toContainText('never leaves your device');
});

test('without a camera: a swipe is classified by the same detector', async ({ page }) => {
  await page.click('#btn-pointer');
  expect(await page.evaluate(() => window.__dbg.mode)).toBe('pointer');
  // a right-handed forehand-like swipe, low-right to high, 20 samples with explicit timestamps
  await page.evaluate(() => {
    const s = [];
    for (let i = 0; i <= 24; i++) {
      const u = Math.min(1, i / 12), k = 10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5;
      s.push({ t: 1000 + i * 33.3, x: 0.9 - 0.4 * k, y: -1.1 + 1.3 * k, vis: 1, noseY: 0.85 });
    }
    window.__dbg.feedPointer(s);
    window.__dbg.feedPointer([{ flush: true, t: 2000 }]);
  });
  const ev = await page.evaluate(() => window.__dbg.session.lastEvent);
  expect(ev).toMatchObject({ side: 'forehand', spin: 'topspin', kind: 'drive' });
  await expect(page.locator('#last')).toContainText('Forehand');
});

test('without a camera: a real mouse flick over the stage produces a swing event', async ({ page }) => {
  await page.click('#btn-pointer');
  await page.mouse.move(300, 560);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) { await page.mouse.move(300 - i * 14, 560 - i * 30); await page.waitForTimeout(16); }
  await page.mouse.up();
  const ev = await page.evaluate(() => window.__dbg.session.lastEvent);
  expect(ev).not.toBeNull();
  expect(ev.side).toBe('forehand');
});

test('camera denied: shows the message and offers swipes', async ({ page }) => {
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('x'), { name: 'NotAllowedError' }));
  });
  await page.click('#btn-camera');
  await expect(page.locator('#error')).toBeVisible();
  await expect(page.locator('#error-text')).toContainText('camera is blocked');
  await page.click('#btn-error-pointer');
  expect(await page.evaluate(() => window.__dbg.mode)).toBe('pointer');
});

test('camera: the tracker loads offline-capable assets, and raising a hand then swinging calibrates and classifies', async ({ page }) => {
  await page.click('#btn-camera');
  await page.waitForFunction(() => window.__dbg.mode === 'camera' && !document.querySelector('#hud').classList.contains('hidden'), null, { timeout: 30000 });
  await page.evaluate(() => window.__dbg.session.restart());
  const out = await page.evaluate(({ a, b, c, d }) => {
    const dbg = window.__dbg;
    dbg.feedPose(a);                 // framing ok
    dbg.feedPose(b);                 // left hand raised
    const afterHand = dbg.state.hand;
    dbg.feedPose(c);                 // practice swing with the left wrist
    const afterPractice = dbg.state.phase;
    const ev = dbg.session.lastEvent;
    dbg.feedPose(d);                 // a second swing, after calibration
    return { afterHand, afterPractice, ev, ev2: dbg.session.lastEvent, hand: dbg.session.hand };
  }, {
    a: idle(0, 20),
    b: idle(700, 25, 'L'),
    c: swingFrames([-0.9, -1.1], [-0.5, 0.2], 0.4, 1600, 'L'),
    d: [...idle(2400, 20), ...swingFrames([-0.9, -1.1], [-0.5, 0.2], 0.4, 3100, 'L')]
  });
  expect(out.afterHand).toBe('left');
  expect(out.afterPractice).toBe('ready');
  expect(out.hand).toBe('left');
  expect(out.ev).toMatchObject({ side: 'forehand', spin: 'topspin' });
  expect(out.ev2).not.toBeNull();
});
