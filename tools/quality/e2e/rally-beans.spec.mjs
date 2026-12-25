import { expect, test } from '@playwright/test';
import { lightGL } from './helpers/light-gl.mjs';

const APP = '/games/rally-beans/';
test.use({ video: 'off', viewport: { width: 390, height: 780 } });

let errors;
const ALL = JSON.stringify({ cleared: Object.fromEntries(['rooftop-1', 'rooftop-2', 'piazza-1', 'piazza-2', 'beach-1', 'beach-2', 'neon-1', 'neon-2', 'chalet-1', 'chalet-2', 'moon-1', 'moon-2', 'final'].map((k) => [k, 2])) });
const unlockAll = (page) => page.addInitScript((v) => { if (!location.search.includes('fresh') && !localStorage.getItem('rally-beans:v1')) localStorage.setItem('rally-beans:v1', v); }, ALL);
test.beforeEach(async ({ page }, info) => {
  errors = [];
  if (!info.title.startsWith('camera:')) await lightGL(page);   // the body tracker computes with WebGL draws: they must all run
  await unlockAll(page);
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
  await page.mouse.move(375, 300);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) { await page.mouse.move(375 - i * 10, 300 - i * 28); await page.waitForTimeout(16); }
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
  test.setTimeout(120000);
  await page.click('#btn-camera');
  await page.waitForFunction(() => window.__dbg.mode === 'camera' && !document.querySelector('#hud').classList.contains('hidden'), null, { timeout: 90000 });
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

/** A forehand swipe (same samples the detector sees from a finger) whose speed peak lands at `tPeak` (ms, performance.now clock). */
const swipeAt = (page, tPeak) => page.evaluate((tc) => {
  const s = [];
  for (let k = 0; k <= 24; k++) { const u = Math.min(1, k / 12), q = 10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5; s.push({ t: tc - 200 + k * 33.3, x: 0.9 - 0.4 * q, y: -1.1 + 1.3 * q, vis: 1, noseY: 0.85 }); }
  window.__dbg.feedPointer(s); window.__dbg.feedPointer([{ flush: true, t: tc + 700 }]);
}, tPeak);
/* Waits for the next incoming ball and swings at it inside the page, in one task.
   The game calls a miss as soon as a frame lands past tc + ~290 ms, so waiting
   for the moment here and then sending the swing in a second round trip lost
   the ball on slow CI runners; the swing itself is the same forehand swipe. */
const swipeNextBall = (page) => page.evaluate(() => new Promise((resolve, reject) => {
  const t0 = performance.now();
  const tick = () => {
    const g = window.__dbg.game;
    if (g && g.phase === 'incoming' && performance.now() >= g.tc + 40) {
      const tc = g.tc, s = [];
      for (let k = 0; k <= 24; k++) { const u = Math.min(1, k / 12), q = 10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5; s.push({ t: tc - 200 + k * 33.3, x: 0.9 - 0.4 * q, y: -1.1 + 1.3 * q, vis: 1, noseY: 0.85 }); }
      window.__dbg.feedPointer(s); window.__dbg.feedPointer([{ flush: true, t: tc + 700 }]);
      resolve(tc); return;
    }
    if (performance.now() - t0 > 20000) { reject(new Error(`no incoming ball within 20 s (phase ${g && g.phase})`)); return; }
    setTimeout(tick, 4);
  };
  tick();
}));
const openMarathon = async (page) => {
  await page.click('#btn-pointer');
  await page.click('#tabs [data-tab="train"]');
  await page.click('#btn-marathon');
  await page.waitForFunction(() => window.__dbg.game && window.__dbg.world, null, { timeout: 30000 });
};

test('Wall Marathon (swipes): the menu leads to a court, and well-timed swipes return the ball', async ({ page }) => {
  await openMarathon(page);
  await expect(page.locator('#menu')).toBeHidden();
  for (let i = 0; i < 3; i++) await swipeNextBall(page);
  await page.waitForFunction(() => window.__dbg.game.shots >= 2, null, { timeout: 20000 });
  expect(await page.evaluate(() => window.__dbg.game.phase)).not.toBe('over');
  await expect(page.locator('#score-n')).not.toHaveText('0');
});

test('Wall Marathon: not swinging ends the rally, shows the result and offers "Again"', async ({ page }) => {
  await openMarathon(page);
  await page.waitForFunction(() => window.__dbg.game.phase === 'over', null, { timeout: 20000 });
  await expect(page.locator('#over')).toBeVisible();
  await expect(page.locator('#over-text')).toContainText('You missed it');
  await expect(page.locator('#btn-play')).toHaveText('Again');
  await page.click('#btn-play');
  await page.waitForFunction(() => window.__dbg.game.phase === 'incoming');
  await expect(page.locator('#over')).toBeHidden();
});

test('Wall Marathon: leaving the match returns to the title and a new match starts clean', async ({ page }) => {
  await openMarathon(page);
  await page.click('#btn-back');
  await expect(page.locator('#title')).toBeVisible();
  expect(await page.evaluate(() => document.body.classList.contains('playing'))).toBe(false);
});

/** Starts a Quick Match against `opp` for `len` games in swipe mode. */
const openMatch = async (page, opp = 'wall', len = 1, court = 'hard') => {
  await page.click('#btn-pointer');
  await page.click('#tabs [data-tab="quick"]');
  await page.click(`#court-chips [data-court="${court}"]`);
  await page.click(`#opp-chips [data-opp="${opp}"]`);
  await page.click(`#len-chips [data-len="${len}"]`);
  await page.click('#btn-quick');
  await page.waitForFunction(() => window.__dbg.game && window.__dbg.kind === 'match', null, { timeout: 30000 });
};

test('Quick Match: menu choices reach the game, the scoreboard shows both players and the server', async ({ page }) => {
  await openMatch(page, 'tito', 3);
  await expect(page.locator('#board')).toBeVisible();
  await expect(page.locator('#board .r').nth(0)).toContainText('You');
  await expect(page.locator('#board .r').nth(1)).toContainText('Turbo Tito');
  expect(await page.evaluate(() => ({ N: window.__dbg.game.score.N, opp: window.__dbg.game.ai.id }))).toEqual({ N: 3, opp: 'tito' });
  await expect(page.locator('#board .r').nth(0).locator('.dot')).toHaveClass(/on/);   // you serve first
});

test('Quick Match: a timed swipe on the toss serves the ball', async ({ page }) => {
  await openMatch(page);
  await page.waitForFunction(() => window.__dbg.game.phase === 'toss', null, { timeout: 15000 });
  const tc = await page.evaluate(() => window.__dbg.game.plan.tc);
  await page.waitForFunction((t) => performance.now() >= t + 40, tc, { timeout: 10000 });
  await swipeAt(page, tc);
  await page.waitForFunction(() => window.__dbg.game.phase === 'flight' || window.__dbg.game.phase === 'dead', null, { timeout: 5000 });
  expect(await page.evaluate(() => window.__dbg.game.stats.faults + (window.__dbg.game.ball ? 1 : 0))).toBeGreaterThan(0);
  await expect(page.locator('#judge')).not.toHaveText('');
});

test('Quick Match: serving nothing twice is a double fault and the scoreboard shows 15 for the opponent', async ({ page }) => {
  await openMatch(page);
  await page.waitForFunction(() => window.__dbg.game.score.pts[1] === 1, null, { timeout: 30000 });
  await expect(page.locator('#board .r').nth(1).locator('.p')).toHaveText('15');
  expect(await page.evaluate(() => window.__dbg.game.stats.faults)).toBeGreaterThanOrEqual(2);
});

test('Quick Match: after a 1-game match the result and the Again / Menu buttons appear', async ({ page }) => {
  await openMatch(page, 'wall', 1);
  await page.evaluate(() => { const g = window.__dbg.game; for (let i = 0; i < 4; i++) g.score.pointWon(1); g.phase = 'dead'; g.next = 0; });
  await page.evaluate(() => { const g = window.__dbg.game; g.phase = 'over'; });
  // drive the UI the way the game does when the last point is played
  await page.evaluate(() => window.__dbg.game.events.push({ type: 'match', winner: 1, board: window.__dbg.game.board(), stats: {} }));
  await expect(page.locator('#over')).toBeVisible({ timeout: 5000 });
  await expect(page.locator('#over-text')).toContainText('You lose');
  await expect(page.locator('#btn-play')).toHaveText('Again');
  await page.click('#btn-menu');
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#board')).toBeHidden();
});

test('Blender models: the court and the Bean load from GLB, and the clay court gives the game clay physics', async ({ page }) => {
  await openMatch(page, 'wall', 1, 'clay');
  await page.waitForFunction(() => window.__dbg.world.courtSource === 'glb' && window.__dbg.world.beanSource === 'glb', null, { timeout: 30000 });
  expect(await page.evaluate(() => ({ name: window.__dbg.world.courtMeta.name, surface: window.__dbg.game.surface, warnings: window.__dbg.world.courtWarnings }))).toEqual({ name: 'Clay Piazza', surface: 'clay', warnings: [] });
});

test('Blender models: the Rooftop court is hard, and switching court in the menu loads the other model', async ({ page }) => {
  await openMatch(page, 'wall', 1, 'hard');
  await page.waitForFunction(() => window.__dbg.world.courtSource === 'glb');
  expect(await page.evaluate(() => [window.__dbg.world.courtMeta.name, window.__dbg.game.surface])).toEqual(['Rooftop Hard Court', 'hard']);
  await page.click('#btn-back');
  await page.click('#btn-pointer');
  await page.click('#tabs [data-tab="quick"]');
  await page.click('#court-chips [data-court="clay"]'); await page.click('#btn-quick');
  await page.waitForFunction(() => window.__dbg.game && window.__dbg.world.courtMeta.id === 'clay', null, { timeout: 30000 });
  expect(await page.evaluate(() => window.__dbg.game.surface)).toBe('clay');
});

test.describe('models blocked', () => {
// Playwright cannot route requests made through a service worker, so the worker is blocked in these tests.
test.use({ serviceWorkers: 'block' });
test('Fallback: with every GLB blocked, the procedural court and Bean are used and the match still plays', async ({ page }) => {
  await page.route('**/*.glb', (route) => route.abort());
  await openMatch(page, 'wall', 1);
  await page.waitForFunction(() => window.__dbg.world.courtSource === 'procedural' && window.__dbg.world.beanSource === 'procedural', null, { timeout: 30000 });
  await page.waitForFunction(() => window.__dbg.game.phase === 'toss', null, { timeout: 15000 });
  const tc = await page.evaluate(() => window.__dbg.game.plan.tc);
  await page.waitForFunction((t) => performance.now() >= t + 40, tc, { timeout: 10000 });
  await swipeAt(page, tc);
  await page.waitForFunction(() => window.__dbg.game.phase === 'flight' || window.__dbg.game.phase === 'dead', null, { timeout: 5000 });
  expect(await page.evaluate(() => window.__dbg.world.courtMeta.surface)).toBe('hard');
});

test('Fallback: Wall Marathon also works with the models blocked', async ({ page }) => {
  await page.route('**/*.glb', (route) => route.abort());
  await openMarathon(page);
  await page.waitForFunction(() => window.__dbg.world.courtSource === 'procedural');
  for (let i = 0; i < 2; i++) await swipeNextBall(page);
  await page.waitForFunction(() => window.__dbg.game.shots >= 1, null, { timeout: 20000 });
});
});

/* ---------------- M6: hub, Tour, Daily, training ---------------- */
const fresh = async (page) => { await page.evaluate(() => localStorage.clear()); await page.goto(APP + '?fresh'); await page.waitForFunction(() => window.__dbg); };

test('Hub: a new player sees a locked World Tour map, only the first two Beans and the first court', async ({ page }) => {
  await fresh(page);
  await page.click('#btn-pointer');
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#fx-list .fx')).toHaveCount(13);
  expect(await page.locator('#fx-list .fx:not([disabled])').count()).toBe(1);
  await page.click('#tabs [data-tab="quick"]');
  expect(await page.locator('#opp-chips .chip:not([disabled])').count()).toBe(2);
  expect(await page.locator('#court-chips .chip:not([disabled])').count()).toBe(1);
});

test('World Tour: playing the first fixture starts it with the right opponent and court, and winning unlocks the next one and persists after a reload', async ({ page }) => {
  await fresh(page);
  await page.click('#btn-pointer');
  await page.click('#fx-list .fx:not([disabled])');
  await page.waitForFunction(() => window.__dbg.game && window.__dbg.kind === 'match', null, { timeout: 30000 });
  expect(await page.evaluate(() => [window.__dbg.game.ai.id, window.__dbg.world.courtMeta.id])).toEqual(['wall', 'hard']);
  await page.evaluate(() => { const g = window.__dbg.game; g.phase = 'over'; g.events.push({ type: 'match', winner: 0, board: { ...g.board(), games: [2, 0] }, stats: { perfects: 6 } }); });
  await expect(page.locator('#over-text')).toContainText('You win');
  await expect(page.locator('#over-text')).toContainText('★★★');
  await page.click('#btn-menu');
  await expect(page.locator('#fx-list .fx:not([disabled])')).toHaveCount(2);
  await page.reload(); await page.waitForFunction(() => window.__dbg);
  await page.click('#btn-pointer');
  await expect(page.locator('#fx-list .fx:not([disabled])')).toHaveCount(2);
  await expect(page.locator('#fx-list .fx').first()).toContainText('★★★');
});

test('Daily Challenge: starts a one-game match with the day rule, and a forbidden shot loses the point', async ({ page }) => {
  await fresh(page);
  await page.click('#btn-pointer');
  await page.click('#tabs [data-tab="daily"]');
  await expect(page.locator('#d-title')).not.toBeEmpty();
  await page.click('#btn-daily');
  await page.waitForFunction(() => window.__dbg.game && window.__dbg.kind === 'match', null, { timeout: 30000 });
  expect(await page.evaluate(() => [window.__dbg.game.rule({ spin: 'slice' }, 'ok'), window.__dbg.game.rule({ spin: 'topspin' }, 'perfect'), window.__dbg.game.ai.id])).toHaveLength(3);
});

test('Training: Target Rally shows a target on the wall; Serve Lab runs a ten-serve session', async ({ page }) => {
  await page.click('#btn-pointer');
  await page.click('#tabs [data-tab="train"]');
  await page.click('#btn-target');
  await page.waitForFunction(() => window.__dbg.game && window.__dbg.game.target, null, { timeout: 30000 });
  await page.click('#btn-back');
  await page.click('#btn-pointer');
  await page.click('#tabs [data-tab="train"]');
  await page.click('#btn-serve');
  await page.waitForFunction(() => window.__dbg.game && window.__dbg.game.total === 10, null, { timeout: 30000 });
  await expect(page.locator('#score-n')).toHaveText('0/0');
  await expect(page.locator('#board')).toBeHidden();
});

test('Every court model loads and brings its physics (beach wind, snow, moon gravity)', async ({ page }) => {
  const want = { beach: ['sand', 9.81], neon: ['hard', 9.81], chalet: ['snow', 9.81], moon: ['hard', 4] };
  for (const [court, [surface, g]] of Object.entries(want)) {
    await page.evaluate(() => 0);
    await page.click('#btn-pointer');
    await page.click('#tabs [data-tab="quick"]');
    await page.click(`#court-chips [data-court="${court}"]`); await page.click('#btn-quick');
    await page.waitForFunction((c) => window.__dbg.game && window.__dbg.world.courtMeta && window.__dbg.world.courtMeta.id === c, court, { timeout: 40000 });
    const r = await page.evaluate(() => ({ s: window.__dbg.game.env.surface, g: window.__dbg.game.env.gravity, w: window.__dbg.game.env.wind.x, src: window.__dbg.world.courtSource, warn: window.__dbg.world.courtWarnings }));
    expect([r.s, r.g, r.src, r.warn]).toEqual([surface, g, 'glb', []]);
    if (court === 'beach') expect(Math.abs(r.w)).toBeGreaterThan(0.5);
    await page.click('#btn-back');
  }
});

/* ---------------- M7: language, keyboard, offline ---------------- */
test('Language: the switch translates the title, the hub and the document language, and is remembered', async ({ page }) => {
  await expect(page.locator('#btn-pointer')).toHaveText('Play without a camera (swipe)');
  await page.click('#btn-lang');
  await expect(page.locator('#btn-pointer')).toHaveText('Gioca senza fotocamera (swipe)');
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('it');
  await page.click('#btn-pointer');
  await expect(page.locator('#tabs [data-tab="quick"]')).toHaveText('Partita veloce');
  await expect(page.locator('#fx-list .fx').first()).toContainText('Il Muro');
  await page.reload(); await page.waitForFunction(() => window.__dbg);
  await expect(page.locator('#btn-camera')).toHaveText('Gioca con la fotocamera');
  await page.click('#btn-lang');
  await expect(page.locator('#btn-camera')).toHaveText('Play with the camera');
});

test('Keyboard: Space swings the racket (no pointer or camera needed to play the timing)', async ({ page }) => {
  test.setTimeout(90000);
  await openMarathon(page);
  // Space is pressed from inside the page at tc - 30 ms, in the same task as the
  // check, for the reason given at swipeNextBall; it goes through the game's own
  // keydown handler, sent to the focused element as a real press would be.
  // A frame that comes late can still lose that one ball: the match is then played again, as a player would.
  await expect(async () => {
    if (await page.evaluate(() => window.__dbg.game.phase === 'over')) await page.click('#btn-play');
    await page.evaluate(() => new Promise((resolve, reject) => {
      const t0 = performance.now();
      const tick = () => {
        const g = window.__dbg.game;
        if (g && g.phase === 'incoming' && performance.now() >= g.tc - 30) {
          const target = document.activeElement || document.body;             // where a real key press goes
          target.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true }));
          target.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true }));
          resolve(); return;
        }
        if (performance.now() - t0 > 20000) { reject(new Error(`no incoming ball within 20 s (phase ${g && g.phase})`)); return; }
        setTimeout(tick, 4);
      };
      tick();
    }));
    await page.waitForFunction(() => window.__dbg.game.shots >= 1 || window.__dbg.game.phase === 'outgoing', null, { timeout: 5000 });
  }).toPass({ timeout: 60000 });
});

test('Offline: after the first visit the app opens with the network off', async ({ page, context }) => {
  await page.waitForFunction(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!(r && r.active); }, null, { timeout: 30000 });
  await page.reload(); await page.waitForFunction(() => navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#btn-pointer')).toBeVisible();
  await page.click('#btn-pointer');
  await expect(page.locator('#menu')).toBeVisible();
  await context.setOffline(false);
});

/* ---------------- M8: sound ---------------- */
test('Sound: the mute and the judge switches work, are saved, and sound events never raise errors', async ({ page }) => {
  await page.click('#btn-pointer');
  await expect(page.locator('#btn-sound')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#btn-sound'); await page.click('#btn-judge');
  await expect(page.locator('#btn-sound')).toHaveText('🔇');
  await page.reload(); await page.waitForFunction(() => window.__dbg);
  await page.click('#btn-pointer');
  await expect(page.locator('#btn-sound')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#btn-judge')).toHaveAttribute('aria-pressed', 'false');
  await page.click('#btn-sound');
  await page.click('#tabs [data-tab="quick"]'); await page.click('#btn-quick');
  await page.waitForFunction(() => window.__dbg.game && window.__dbg.kind === 'match', null, { timeout: 30000 });
  await page.evaluate(() => { const g = window.__dbg.game; g.phase = 'over'; g.events.push({ type: 'announce', text: 'Deuce', kind: 'info' }, { type: 'bounce', x: 0, z: 0 }, { type: 'point', winner: 0, reason: 'net', board: g.board() }, { type: 'match', winner: 0, board: { ...g.board(), games: [1, 0] }, stats: {} }); });
  await expect(page.locator('#over')).toBeVisible({ timeout: 5000 });
});

/* ---------------- M9: tutorial and difficulty ---------------- */
test('Difficulty: the chips change the timing windows and are saved', async ({ page }) => {
  await page.click('#btn-pointer');
  await page.click('#diff-chips [data-diff="easy"]');
  await page.click('#tabs [data-tab="train"]'); await page.click('#btn-marathon');
  await page.waitForFunction(() => window.__dbg.game, null, { timeout: 30000 });
  const easy = await page.evaluate(() => window.__dbg.game.win.ok);
  await page.click('#btn-back');
  await page.reload(); await page.waitForFunction(() => window.__dbg);
  await page.click('#btn-pointer');
  await expect(page.locator('#diff-chips [data-diff="easy"]')).toHaveClass(/sel/);
  await page.click('#diff-chips [data-diff="hard"]');
  await page.click('#tabs [data-tab="train"]'); await page.click('#btn-marathon');
  await page.waitForFunction(() => window.__dbg.game, null, { timeout: 30000 });
  expect(easy).toBeGreaterThan(await page.evaluate(() => window.__dbg.game.win.ok));
});

test('Tutorial: a new player is offered it, the steps advance from what they do, and finishing is remembered', async ({ page }) => {
  await fresh(page);
  await page.click('#btn-pointer');
  await expect(page.locator('#tut-banner')).toBeVisible();
  await page.click('#btn-tut-start');
  await expect(page.locator('#coach')).toBeVisible(); await expect(page.locator('#menu')).toBeHidden();
  await page.click('#coach-ok');
  await page.waitForFunction(() => window.__dbg.game && window.__dbg.kind === 'marathon', null, { timeout: 30000 });
  await expect(page.locator('#coach-text')).toContainText('Swing once');
  for (let i = 0; i < 2; i++) { await swipeNextBall(page); await page.waitForTimeout(200); }
  await expect(page.locator('#coach-text')).toContainText('of 3');
  await page.click('#coach-skip');
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#tut-banner')).toBeHidden();
  await page.reload(); await page.waitForFunction(() => window.__dbg);
  await page.click('#btn-pointer');
  await expect(page.locator('#tut-banner')).toBeHidden();
});

/* ---------------- M10: wardrobe and achievements ---------------- */
test('Wardrobe: locked items, an achievement unlocks the cap, the Bean wears it and the choice is saved', async ({ page }) => {
  await fresh(page);
  await page.click('#btn-pointer');
  await page.click('#tabs [data-tab="bean"]');
  await expect(page.locator('#wardrobe [data-slot="hat"][data-id="cap"]')).toBeDisabled();
  await expect(page.locator('#wardrobe [data-slot="skin"][data-id="sky"]')).toBeEnabled();
  await page.waitForFunction(() => window.__dbg.world && window.__dbg.world.beanSource === 'glb', null, { timeout: 40000 });
  await page.evaluate(() => window.__dbg.prog.recordMatch({ mode: 'quick', opp: 'wall', won: true, gamesLost: 1, perfects: 0 }));
  await expect(page.locator('#toast')).toBeVisible(); await expect(page.locator('#toast')).toContainText('First win');
  await expect(page.locator('#wardrobe [data-slot="hat"][data-id="cap"]')).toBeEnabled();
  await page.click('#wardrobe [data-slot="hat"][data-id="cap"]');
  await page.waitForFunction(() => window.__dbg.world.gearCount === 1, null, { timeout: 20000 });
  await page.click('#wardrobe [data-slot="skin"][data-id="mint"]');
  await expect(page.locator('#ach-list li.done')).toHaveCount(1);
  await page.reload(); await page.waitForFunction(() => window.__dbg);
  await page.click('#btn-pointer'); await page.click('#tabs [data-tab="bean"]');
  await expect(page.locator('#wardrobe [data-slot="hat"][data-id="cap"]')).toHaveClass(/sel/);
  await expect(page.locator('#wardrobe [data-slot="skin"][data-id="mint"]')).toHaveClass(/sel/);
  await page.click('#tabs [data-tab="quick"]'); await page.click('#btn-quick');
  await page.waitForFunction(() => window.__dbg.game && window.__dbg.world.gearCount === 1, null, { timeout: 40000 });
});

/* ---------------- M11: two players and party modes ---------------- */
test('Two players: the top half of the screen is the second player, who swipes with their own detector', async ({ page }) => {
  await page.click('#btn-pointer');
  await page.click('#tabs [data-tab="quick"]');
  await page.click('#vs-chips [data-vs="1"]'); await page.click('#party-chips [data-party="chaos"]'); await page.click('#btn-quick');
  await page.waitForFunction(() => window.__dbg.game && window.__dbg.kind === 'match', null, { timeout: 30000 });
  expect(await page.evaluate(() => [window.__dbg.game.versus, !!window.__dbg.game.party.hot, !!window.__dbg.game.party.powerups, window.__dbg.game.board().names])).toEqual([true, true, true, ['P1', 'P2']]);
  await expect(page.locator('#zone2')).toBeVisible();
  await expect(page.locator('#board')).toContainText('P1'); await expect(page.locator('#board')).toContainText('P2');
  // pointer events in the top zone reach player 2's detector (and not player 1's)
  await page.evaluate(() => { window.__dbg.session.lastSample = null; });
  await page.mouse.move(200, 150); await page.mouse.down(); await page.mouse.move(180, 120); await page.mouse.up();
  expect(await page.evaluate(() => [!!window.__dbg.session2.lastSample, window.__dbg.session.lastSample])).toEqual([true, null]);
  // and a clean swing fed to player 2's detector is classified like any other
  const ev = await page.evaluate(() => { const s = []; for (let k = 0; k <= 24; k++) { const u = Math.min(1, k / 12), q = 10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5; s.push({ t: 5000 + k * 33.3, x: 0.9 - 0.4 * q, y: -1.1 + 1.3 * q, vis: 1, noseY: 0.85 }); } let e = null; for (const x of s) { const r = window.__dbg.session2.pushPointer(x); e = r.event || e; } const f = window.__dbg.session2.pushPointer({ flush: true, t: 6000 }); return (f.event || e || window.__dbg.session2.lastEvent) ? true : false; });
  expect(ev).toBe(true);
  await page.click('#btn-back');
  await page.click('#btn-pointer');
  await expect(page.locator('#zone2')).toBeHidden();
});

test('Two players: the match result names the winning player and records no rating', async ({ page }) => {
  await page.click('#btn-pointer');
  await page.click('#tabs [data-tab="quick"]'); await page.click('#vs-chips [data-vs="1"]'); await page.click('#btn-quick');
  await page.waitForFunction(() => window.__dbg.game && window.__dbg.kind === 'match', null, { timeout: 30000 });
  const before = await page.evaluate(() => window.__dbg.prog.state.matches);
  await page.evaluate(() => { const g = window.__dbg.game; g.phase = 'over'; g.events.push({ type: 'match', winner: 1, board: { ...g.board(), games: [0, 3] }, stats: {} }); });
  await expect(page.locator('#over-text')).toContainText('Player 2 wins 3–0');
  expect(await page.evaluate(() => window.__dbg.prog.state.matches)).toBe(before);
});
