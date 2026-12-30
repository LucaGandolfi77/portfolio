import { expect, test } from '@playwright/test';

const APP = '/games/arena-royale-2/index.html';

test.use({ video: 'off', viewport: { width: 844, height: 390 }, locale: 'it-IT' });
test.describe.configure({ timeout: 90_000 });

let errors;
let external;

test.beforeEach(async ({ page }) => {
  errors = [];
  external = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith('http://127.0.0.1:4173') && !url.startsWith('data:') && !url.startsWith('blob:')) external.push(url);
  });
});

test.afterEach(() => {
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

async function waitPlaying(page, opts = {}) {
  await page.waitForFunction((expectModels) => {
    const G = window.__ar2 && window.__ar2.G;
    if (!G || G.phase !== 'playing' || !G.player) return false;
    return !expectModels || window.__ar2.modelsReady();
  }, opts.models !== false, { timeout: 30000 });
}

async function syncHud(page) {
  await page.evaluate(() => window.__ar2.advance(0.02));
}

async function freezeBots(page) {
  await page.evaluate(() => {
    window.__ar2.G.bots.forEach((bot) => {
      bot.speed = 0; bot.react = 999; bot.reloadCd = 999; bot.los = false; bot.losT = 999;
    });
  });
}

test('menu, Blender models, difficulty, persistence and language', async ({ page }) => {
  await page.goto(APP);

  await expect(page.locator('h1')).toHaveText('ARENA ROYALE 2');
  await expect(page.locator('#status')).toHaveText('Pronto! Tocca per giocare');
  await expect(page.locator('.diff-btn')).toHaveCount(4);
  await expect(page.locator('.diff-btn[data-diff="normal"]')).toHaveClass(/active/);
  await expect(page.locator('.skin-swatch')).toHaveCount(4);
  await expect(page.locator('.skin-swatch[data-skin="standard"]')).toHaveClass(/active/);
  await expect(page.locator('.skin-swatch[data-skin="gold"]')).toHaveClass(/locked/);
  await expect(page.locator('#activeMissionMini')).toContainText('Primo Sangue');
  await expect(page.locator('#records')).toContainText('Record');

  // Missions and secrets tabs.
  await page.click('#tabMissions');
  await expect(page.locator('.mission-card')).toHaveCount(10);
  await expect(page.locator('#dailyCard')).toBeVisible();
  await expect(page.locator('#dailyCard')).toContainText('Sfida giornaliera');
  await page.click('#tabSecrets');
  await expect(page.locator('.secret-card')).toHaveCount(6);
  await expect(page.locator('.secret-card.found')).toHaveCount(0);
  await page.click('#tabPlay');

  // Difficulty: Hard includes the Captain and persists after a reload.
  await page.click('.diff-btn[data-diff="hard"]');
  await expect(page.locator('.diff-btn[data-diff="hard"]')).toHaveClass(/active/);
  await expect(page.locator('#diffMeta')).toContainText('13');
  await expect(page.locator('#diffMeta')).toContainText('Boss');
  await page.reload();
  await expect(page.locator('.diff-btn[data-diff="hard"]')).toHaveClass(/active/);

  // Language switch IT -> EN -> IT.
  await page.click('#langBtn');
  await expect(page.locator('#tabPlay')).toHaveText('Play');
  await expect(page.locator('#status')).toHaveText('Ready! Tap to play');
  await page.click('#langBtn');
  await expect(page.locator('#tabPlay')).toHaveText('Gioca');

  // Start the match: real GLB models, easy/normal/hard composition and boss HUD.
  await page.click('#startBtn');
  await waitPlaying(page);
  const state = await page.evaluate(() => {
    window.__ar2.advance(0.05);
    const G = window.__ar2.G;
    let meshes = 0;
    G.player.grp.traverse((o) => { if (o.isMesh) meshes++; });
    return {
      models: G.models, ready: window.__ar2.modelsReady(), diff: G.diffId,
      bots: G.bots.length, archetypes: [...new Set(G.bots.map((b) => b.archetype))].sort(),
      boss: G.bots.some((b) => b.boss), trees: G.trees.length, crates: G.crates.length,
      barrels: G.barrels.length, loot: G.loot.length, secrets: G.secrets.map((s) => s.id),
      meshes, weaponImg: document.getElementById('weaponImg').getAttribute('src')
    };
  });
  expect(state.models).toBe('glb');
  expect(state.ready).toBe(true);
  expect(state.diff).toBe('hard');
  expect(state.bots).toBe(13);
  expect(state.archetypes).toEqual(['bomber', 'bruiser', 'captain', 'runner', 'sniper', 'warden']);
  expect(state.boss).toBe(true);
  expect(state.trees).toBeGreaterThan(700);
  expect(state.crates).toBeGreaterThan(15);
  expect(state.barrels).toBeGreaterThan(8);
  expect(state.loot).toBeGreaterThan(100);
  expect(state.secrets.sort()).toEqual(['duck', 'monolith']);
  expect(state.meshes).toBeGreaterThan(5);
  expect(state.weaponImg).toContain('art/weapons/fists.webp');

  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#bossBox')).toBeVisible();
  await expect(page.locator('#bossName')).toHaveText('Capitano dell’Arena');
  await expect(page.locator('#missionTracker')).toContainText('Primo Sangue');
  await expect(page.locator('#weaponName')).toHaveText('PUGNI');
  await expect(page.locator('#dashBtn')).toBeVisible();
  await expect(page.locator('#grenadeBtn')).toBeVisible();
  await expect(page.locator('#medkitBtn')).toBeVisible();
  await expect(page.locator('#slot0')).toContainText('—');
  await expect(page.locator('#slot1')).toContainText('—');
  await expect(page.locator('#portraitOverlay')).toBeHidden();
});

test('pickups, two weapon slots, actions, boss HUD, missions, secrets and victory flow', async ({ page }) => {
  await page.goto(APP);
  await page.click('.diff-btn[data-diff="easy"]');
  await page.click('#startBtn');
  await waitPlaying(page);
  await freezeBots(page);

  expect(await page.evaluate(() => ({ bots: window.__ar2.G.bots.length, boss: window.__ar2.G.bots.some((b) => b.boss) })))
    .toEqual({ bots: 6, boss: false });

  // Pickups: shield, grenade, medkit, adrenaline, overclock.
  await page.evaluate(() => {
    const d = window.__ar2;
    for (const kind of ['shield', 'grenade', 'medkit', 'adrenaline', 'overclock']) d.spawnPickupAt(kind);
    d.advance(1.3);
  });
  const pickups = await page.evaluate(() => {
    const p = window.__ar2.G.player;
    return { shield: p.shield, grenades: p.grenades, medkits: p.medkits, speedT: p.speedT, damageT: p.damageT };
  });
  expect(pickups.shield).toBe(40);
  expect(pickups.grenades).toBe(1);
  expect(pickups.medkits).toBe(1);
  expect(pickups.speedT).toBeGreaterThan(0);
  expect(pickups.damageT).toBeGreaterThan(0);
  await expect(page.locator('#shieldWrap')).toHaveClass(/active/);
  expect(await page.locator('#buffs .buff-chip').count()).toBeGreaterThanOrEqual(2);
  await expect(page.locator('#grenadeCount')).toHaveText('1');
  await expect(page.locator('#medkitCount')).toHaveText('1');

  // Legendary plasma pickup fills slot 1, revolver fills slot 2.
  await page.evaluate(() => { window.__ar2.giveWeapon('plasma', true); window.__ar2.advance(1.3); });
  await expect(page.locator('#weaponName')).toHaveText('PLASMA CANNON');
  await expect(page.locator('#weaponRar')).toHaveText('LEGGENDARIA');
  await expect(page.locator('#weaponImg')).toHaveAttribute('src', /art\/weapons\/plasma\.webp/);
  await expect(page.locator('#slot0')).toContainText('PLASMA CANNON');
  await page.evaluate(() => { window.__ar2.giveWeapon('revolver', false); window.__ar2.advance(1.3); });
  await expect(page.locator('#weaponName')).toHaveText('REVOLVER');
  await expect(page.locator('#slot1')).toContainText('REVOLVER');
  await expect(page.locator('#slot1')).toHaveClass(/active/);

  // Slot click, Tab swap, Q cycle fists <-> weapon.
  await page.click('#slot0');
  await syncHud(page);
  await expect(page.locator('#weaponName')).toHaveText('PLASMA CANNON');
  await expect(page.locator('#slot0')).toHaveClass(/active/);
  await page.keyboard.press('Tab');
  await syncHud(page);
  await expect(page.locator('#weaponName')).toHaveText('REVOLVER');
  await page.keyboard.press('q');
  await syncHud(page);
  await expect(page.locator('#weaponName')).toHaveText('PUGNI');
  await expect(page.locator('#switchBtn')).toContainText('REVOLVER');
  await page.keyboard.press('q');
  await syncHud(page);
  await expect(page.locator('#weaponName')).toHaveText('REVOLVER');

  // Action buttons: medkit, grenade, dash.
  await page.evaluate(() => {
    const d = window.__ar2;
    d.G.player.medkits = 0; d.G.player.grenades = 0;
    d.spawnPickupAt('grenade'); d.spawnPickupAt('medkit'); d.advance(1.1);
    d.G.player.hp = 40;
  });
  await page.click('#medkitBtn');
  await page.click('#grenadeBtn');
  await page.click('#dashBtn');
  const afterActions = await page.evaluate(() => {
    window.__ar2.advance(0.1);
    const p = window.__ar2.G.player;
    return { hp: p.hp, grenades: p.grenades, medkits: p.medkits, dashCd: p.dashCd, projectiles: window.__ar2.G.projectiles.length };
  });
  expect(afterActions.hp).toBe(85);
  expect(afterActions.medkits).toBe(0);
  expect(afterActions.grenades).toBe(0);
  expect(afterActions.dashCd).toBeGreaterThan(1);
  expect(afterActions.projectiles).toBeGreaterThan(0);
  await expect(page.locator('#dashBtn')).toHaveClass(/cooling/);

  // Shooting: aim east with the right stick input and hit a bot standing nearby.
  const shot = await page.evaluate(() => {
    const d = window.__ar2, G = d.G, p = G.player;
    const bot = G.bots[0];
    bot.alive = true; bot.hp = bot.maxHp;
    bot.pos.set(p.pos.x + 7, 0, p.pos.z);
    bot.grp.position.copy(bot.pos);
    G.input.joyAim.active = true; G.input.joyAim.dx = 1; G.input.joyAim.dy = 0;
    const hpBefore = bot.hp;
    d.advance(0.5);
    G.input.joyAim.active = false; G.input.joyAim.dx = 0; G.input.joyAim.dy = 0;
    d.advance(0.5);
    return { shots: G.matchShots, aimX: G.aimDir.x, hpBefore, hpAfter: bot.hp, alive: bot.alive, toasts: document.getElementById('killFeed').textContent };
  });
  expect(shot.shots).toBeGreaterThan(0);
  expect(shot.aimX).toBeGreaterThan(0.7);
  expect(shot.hpAfter < shot.hpBefore || !shot.alive).toBe(true);

  // Secrets: Golden Duck, KONAMI -> Legend, gg -> confetti, chaos -> party mode.
  await page.evaluate(() => window.__ar2.discover('duck'));
  await expect.poll(() => page.evaluate(() => window.__ar2.getProfile().secrets.includes('duck'))).toBe(true);
  await expect(page.locator('#toastText')).toContainText('Paperella d’Oro');
  for (const key of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']) {
    await page.keyboard.press(key);
  }
  const legend = await page.evaluate(() => ({ t: window.__ar2.G.legendT, used: window.__ar2.G.legendUsed, hud: document.getElementById('hud').classList.contains('legend') }));
  expect(legend.t).toBeGreaterThan(15);
  expect(legend.used).toBe(true);
  expect(legend.hud).toBe(true);
  await page.keyboard.press('g');
  await page.keyboard.press('g');
  await expect(page.locator('#confettiCanvas')).toHaveClass(/show/);
  for (const key of ['c', 'h', 'a', 'o', 's']) await page.keyboard.press(key);
  const chaos = await page.evaluate(() => {
    window.__ar2.advance(0.1);
    return { on: window.__ar2.G.chaosParty, body: document.body.classList.contains('chaos'), secrets: window.__ar2.getProfile().secrets.slice().sort() };
  });
  expect(chaos.on).toBe(true);
  expect(chaos.body).toBe(true);
  expect(chaos.secrets).toEqual(['chaos', 'duck', 'gg', 'konami']);

  // Missions: 3 kills complete First Blood, 3 storms complete Storm Rider.
  const missions = await page.evaluate(() => {
    const d = window.__ar2;
    for (let i = 0; i < 3; i++) { if (!d.killBot()) d.emit('kill', { longRange: false, weaponKey: 'revolver', archetype: 'runner' }); }
    d.emit('kill', { longRange: false, weaponKey: 'revolver', archetype: 'runner' });
    d.emit('kill', { longRange: false, weaponKey: 'revolver', archetype: 'runner' });
    d.advance(0.1);
    d.emit('stormSurvived', { phase: 1 });
    d.emit('stormSurvived', { phase: 2 });
    d.emit('stormSurvived', { phase: 3 });
    const p = d.getProfile();
    return {
      firstBlood: p.missions['first-blood'].done,
      stormRider: p.missions['storm-rider'].done,
      secretHunter: p.missions['secret-hunter'].done,
      skins: p.skins, xp: p.xp, completed: d.G.matchCompleted.map((m) => m.id),
      kills: d.G.kills
    };
  });
  expect(missions.firstBlood).toBe(true);
  expect(missions.stormRider).toBe(true);
  expect(missions.secretHunter).toBe(true);
  expect(missions.skins).toContain('crimson');
  expect(missions.xp).toBeGreaterThan(0);
  expect(missions.completed).toContain('first-blood');
  expect(missions.completed).toContain('storm-rider');
  expect(missions.kills).toBeGreaterThanOrEqual(3);

  // Pause / resume.
  await page.click('#pauseBtn');
  await expect(page.locator('#pausedOverlay')).toBeVisible();
  expect(await page.evaluate(() => window.__ar2.G.phase)).toBe('paused');
  await expect(page.locator('#pauseMission')).toContainText('🎯');
  await page.click('#resumeBtn');
  await expect(page.locator('#pausedOverlay')).toBeHidden();
  expect(await page.evaluate(() => window.__ar2.G.phase)).toBe('playing');

  // Victory: kill all bots, XP + mission summary + records.
  await page.evaluate(() => { let guard = 0; while (window.__ar2.killBot() && guard++ < 20) {} });
  await expect(page.locator('#endOverlay')).toBeVisible();
  await expect(page.locator('#endTitle')).toContainText('VITTORIA');
  await expect(page.locator('#endInfo')).toContainText('ultimo sopravvissuto');
  await expect(page.locator('#endXp')).toContainText('+');
  await expect(page.locator('#endMission')).toBeVisible();
  await expect(page.locator('#endMission')).toContainText('Primo Sangue');
  await expect(page.locator('#endRecords')).toContainText('1');
  const afterWin = await page.evaluate(() => { const p = window.__ar2.getProfile(); return { wins: p.stats.wins, matches: p.stats.matches, easy: p.stats.byDifficulty.easy }; });
  expect(afterWin.wins).toBe(1);
  expect(afterWin.matches).toBe(1);
  expect(afterWin.easy.wins).toBe(1);

  // Back to menu: badges, found secrets and unlocked skins.
  await page.click('#endMenuBtn');
  await expect(page.locator('#startOverlay')).toBeVisible();
  await expect(page.locator('#secretsBadge')).toHaveText('4/6');
  await expect(page.locator('#missionsBadge')).toHaveText(/^[3-9]\/10$/);
  await expect(page.locator('#levelBadge')).not.toHaveText('Liv 1');
  await page.click('#tabSecrets');
  await expect(page.locator('.secret-card.found')).toHaveCount(4);
  await page.click('#tabPlay');
  await expect(page.locator('.skin-swatch[data-skin="gold"]')).not.toHaveClass(/locked/);
  await expect(page.locator('.skin-swatch[data-skin="crimson"]')).not.toHaveClass(/locked/);
  await page.click('.skin-swatch[data-skin="gold"]');
  await expect(page.locator('.skin-swatch[data-skin="gold"]')).toHaveClass(/active/);
  await expect(page.locator('#skinMeta')).toHaveText('Oro');

  // Second match reuses the shared GLB templates without breaking them.
  await page.click('#startBtn');
  await waitPlaying(page);
  const second = await page.evaluate(() => {
    const G = window.__ar2.G;
    let meshes = 0;
    G.player.grp.traverse((o) => { if (o.isMesh) meshes++; });
    return { models: G.models, diff: G.diffId, bots: G.bots.length, meshes, skin: window.__ar2.getProfile().skin, phase: G.phase };
  });
  expect(second.models).toBe('glb');
  expect(second.diff).toBe('easy');
  expect(second.bots).toBe(6);
  expect(second.meshes).toBeGreaterThan(5);
  expect(second.skin).toBe('gold');
  expect(second.phase).toBe('playing');
});

test('offline PWA: service worker precaches models and the arena boots without network', async ({ page, context }) => {
  await page.goto(APP);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });

  const cached = await page.evaluate(async () => {
    const names = await caches.keys();
    const key = names.find((n) => n.startsWith('arena-royale-2--'));
    const cache = await caches.open(key);
    const requests = await cache.keys();
    return { key, urls: requests.map((r) => new URL(r.url).pathname) };
  });
  expect(cached.key).toContain('arena-royale-2--');
  expect(cached.urls.some((u) => u.endsWith('/models/hero.glb'))).toBe(true);
  expect(cached.urls.some((u) => u.endsWith('/models/enemies.glb'))).toBe(true);
  expect(cached.urls.some((u) => u.endsWith('/models/weapons.glb'))).toBe(true);
  expect(cached.urls.some((u) => u.endsWith('/models/props.glb'))).toBe(true);
  expect(cached.urls.some((u) => u.endsWith('/three-addons/GLTFLoader.js'))).toBe(true);
  expect(cached.urls.some((u) => u.endsWith('/three-addons/BufferGeometryUtils.js'))).toBe(true);
  expect(cached.urls.some((u) => u.endsWith('/art/weapons/plasma.webp'))).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => window.__ar2 && !document.getElementById('startBtn').disabled, null, { timeout: 20000 });
  await expect(page.locator('h1')).toHaveText('ARENA ROYALE 2');
  await page.click('#startBtn');
  await waitPlaying(page);
  const offline = await page.evaluate(() => ({ models: window.__ar2.G.models, ready: window.__ar2.modelsReady(), bots: window.__ar2.G.bots.length, loot: window.__ar2.G.loot.length }));
  expect(offline).toEqual({ models: 'glb', ready: true, bots: 9, loot: 144 });
  await context.setOffline(false);
});

test('mobile touch: twin sticks, shooting and action buttons', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch controls are exercised in the mobile project');
  await page.goto(APP);
  await page.click('#startBtn');
  await waitPlaying(page);
  await freezeBots(page);

  const cdp = await page.context().newCDPSession(page);
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });

  // Left stick moves the player.
  const before = await page.evaluate(() => ({ x: window.__ar2.G.player.pos.x, z: window.__ar2.G.player.pos.z }));
  await touch('touchStart', [{ x: 140, y: 260, id: 1 }]);
  await touch('touchMove', [{ x: 220, y: 260, id: 1 }]);
  await expect(page.locator('#joyBase')).toBeVisible();
  const moved = await page.evaluate(() => {
    window.__ar2.advance(0.5);
    const p = window.__ar2.G.player;
    return { x: p.pos.x, z: p.pos.z };
  });
  await touch('touchEnd', []);
  expect(moved.x).toBeGreaterThan(before.x + 1);
  await expect(page.locator('#joyBase')).toBeHidden();

  // Give a rifle, then right stick aims and shoots.
  await page.evaluate(() => { window.__ar2.giveWeapon('ar', false); window.__ar2.advance(1.3); });
  await expect(page.locator('#weaponName')).toHaveText('ASSAULT RIFLE');
  await touch('touchStart', [{ x: 640, y: 220, id: 2 }]);
  await touch('touchMove', [{ x: 710, y: 220, id: 2 }]);
  await expect(page.locator('#joyBase2')).toBeVisible();
  const fired = await page.evaluate(() => {
    const d = window.__ar2;
    d.advance(0.5);
    return { shots: d.G.matchShots, aimX: d.G.aimDir.x };
  });
  await touch('touchEnd', []);
  expect(fired.shots).toBeGreaterThan(0);
  expect(fired.aimX).toBeGreaterThan(0.7);
  await expect(page.locator('#joyBase2')).toBeHidden();

  // Touch action buttons.
  await page.evaluate(() => {
    const d = window.__ar2;
    d.spawnPickupAt('grenade'); d.spawnPickupAt('medkit'); d.advance(1.1);
    d.G.player.hp = 45;
  });
  await page.tap('#medkitBtn');
  await page.tap('#grenadeBtn');
  await page.tap('#dashBtn');
  const acted = await page.evaluate(() => {
    window.__ar2.advance(0.1);
    const p = window.__ar2.G.player;
    return { hp: p.hp, medkits: p.medkits, grenades: p.grenades, dashCd: p.dashCd };
  });
  expect(acted.hp).toBe(90);
  expect(acted.medkits).toBe(0);
  expect(acted.grenades).toBe(0);
  expect(acted.dashCd).toBeGreaterThan(1);

  // Weapon switch button cycles to fists and back.
  await page.tap('#switchBtn');
  await syncHud(page);
  await expect(page.locator('#weaponName')).toHaveText('PUGNI');
  await page.tap('#switchBtn');
  await syncHud(page);
  await expect(page.locator('#weaponName')).toHaveText('ASSAULT RIFLE');
});
