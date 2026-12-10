import './style.css';
import { Sound } from './audio/audio.ts';
import { i18n, t } from './i18n.ts';
import { loadAssets } from './render/assets.ts';
import { Stage } from './render/stage.ts';
import type { CameraRig } from './render/stage.ts';
import { leadPoint } from './sim/ballistics.ts';
import type { Point2 } from './sim/ballistics.ts';
import { GUN_MIN_RANGE, GUN_RANGE } from './sim/data.ts';
import { bearing, clamp, wrapAngle } from './sim/math.ts';
import { applyResult, loadSave, storeSave, upgradedClass } from './sim/progress.ts';
import type { KeyValueStore } from './sim/progress.ts';
import type { Ship } from './sim/ship.ts';
import { deployFlares, fireGun, fireMissiles, incomingMissile, turretX, turretZ, updateLock } from './sim/weapons.ts';
import { clearEvents, createWorld, stepWorld, teamScore } from './sim/world.ts';
import type { World } from './sim/world.ts';
import { bindControls } from './ui/controls.ts';
import { $, setHidden, setText } from './ui/dom.ts';
import { Hud } from './ui/hud.ts';
import type { HudView } from './ui/hud.ts';
import { bindMenu, showResults, showScreen } from './ui/screens.ts';

const STEP = 1 / 60;
const params = new URLSearchParams(location.search);

let store: KeyValueStore | null = null;
try { store = window.localStorage; } catch { /* storage blocked */ }
const save = loadSave(store);
const sound = new Sound();
sound.enabled = save.sound;
sound.haptics = save.haptics;

async function boot(): Promise<void> {
  i18n.apply(document);
  const assets = await loadAssets((done, total) => {
    $('load-fill').style.transform = `scaleX(${done / total})`;
  }, params.has('nomodels'));
  const stage = new Stage($<HTMLCanvasElement>('view'), assets);
  const hud = new Hud();

  let world: World = createWorld({ seed: 7, humanPlayer: false });
  let inBattle = false;
  let paused = false;
  let ended = 0;          // seconds since the battle was decided
  let time = 0;
  let accumulator = 0;
  let sonarClock = 0;
  let alarmClock = 0;
  let spectated = -1;
  const rig: CameraRig = { yaw: 0, range: 220, zoom: false, shake: 0 };
  const view: HudView = { aim: { x: 0, z: 0 }, lead: null, assisted: false, weapon: 'cannon', viewYaw: 0, zoom: false, incoming: false };
  const leadStore: Point2 = { x: 0, z: 0 };
  stage.setShips(world);

  const me = () => world.ships[0];
  /** The ship the camera follows: ours, or a surviving ally once we are sunk. */
  function focusShip(): Ship {
    const player = me();
    if (player.alive || player.sunk < 3.5) return player;
    const ally = world.ships.find((s) => s.team === 0 && s.alive) ?? world.ships.find((s) => s.alive) ?? player;
    return ally;
  }

  function startBattle(): void {
    const seed = Number(params.get('seed')) || (Date.now() % 100000) + 1;
    world = createWorld({
      seed,
      playerClass: save.ship,
      playerStats: upgradedClass(save.ship, save.upgrades),
      humanPlayer: !params.has('autopilot'),
    });
    stage.setShips(world);
    hud.reset();
    controls.release();
    rig.yaw = me().heading;
    rig.range = 260;
    rig.zoom = false;
    view.weapon = 'cannon';
    inBattle = true;
    paused = false;
    ended = 0;
    accumulator = 0;
    spectated = -1;
    me().gear = 3;
    showScreen('battle');
  }

  function endBattle(): void {
    inBattle = false;
    sound.stopEngine();
    controls.release();
    const player = me();
    const won = world.winner === 0;
    const draw = world.winner === -1;
    const coins = applyResult(save, { won, draw, damage: player.damageDealt, sunk: player.kills });
    storeSave(store, save);
    renderMenu();
    showResults({
      outcome: won ? 'victory' : draw ? 'draw' : 'defeat',
      damage: player.damageDealt,
      sunk: player.kills,
      blue: teamScore(world, 0),
      red: teamScore(world, 1),
      coins,
    }, save);
  }

  function toHarbour(): void {
    inBattle = false;
    paused = false;
    sound.stopEngine();
    controls.release();
    world = createWorld({ seed: 7, humanPlayer: false });
    stage.setShips(world);
    showScreen('menu');
  }

  function fire(): void {
    const player = me();
    if (!inBattle || paused || !player.alive) return;
    if (view.weapon === 'cannon') fireGun(world, player);
    else fireMissiles(world, player);
  }

  function setPaused(value: boolean): void {
    if (!inBattle) return;
    paused = value;
    controls.release();
    if (value) sound.suspend();
    else sound.resume();
    showScreen(value ? 'pause' : 'battle');
  }

  const controls = bindControls({
    gear: (i) => { me().gear = i; },
    gearStep: (d) => { me().gear = clamp(me().gear + d, 0, 4); },
    weapon: (w) => { view.weapon = w; },
    toggleWeapon: () => { view.weapon = view.weapon === 'cannon' ? 'missile' : 'cannon'; },
    zoom: () => { rig.zoom = !rig.zoom; },
    flare: () => { if (inBattle && !paused) deployFlares(world, me()); },
    fireDown: fire,
    pause: () => setPaused(!paused),
  });

  const renderMenu = bindMenu({
    save,
    store,
    changed: () => {
      sound.setEnabled(save.sound);
      sound.haptics = save.haptics;
    },
    click: () => sound.unlock(),
  });

  async function goFullscreen(): Promise<void> {
    // Best effort: refused on some browsers (iPhone Safari among them).
    try {
      if (matchMedia('(pointer: coarse)').matches && !document.fullscreenElement) await document.documentElement.requestFullscreen?.();
    } catch { /* not allowed */ }
  }

  // Any touch brings the sound back if the system stopped it.
  document.addEventListener('pointerup', () => { if (!paused && inBattle) sound.unlock(); });
  $('sail').addEventListener('click', () => { sound.unlock(); void goFullscreen(); startBattle(); });
  $('again').addEventListener('click', () => { sound.unlock(); startBattle(); });
  $('to-harbour').addEventListener('click', toHarbour);
  $('resume').addEventListener('click', () => setPaused(false));
  $('quit').addEventListener('click', toHarbour);
  $('finish').addEventListener('click', () => {
    // Let the bots fight it out at once.
    for (let i = 0; i < 12000 && !world.over; i++) {
      clearEvents(world);
      stepWorld(world, 1 / 30);
    }
    clearEvents(world);
    endBattle();
  });
  // iOS Safari ignores touch-action for pinches: two thumbs in battle must not zoom the page.
  // The menus stay zoomable.
  document.addEventListener('gesturestart', (e) => {
    if (document.body.dataset.screen === 'battle') e.preventDefault();
  });
  // Turning the phone moves every button, so let go of whatever was held.
  matchMedia('(orientation: portrait)').addEventListener('change', () => controls.release());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && inBattle && !paused) setPaused(true);
  });

  // ----------------------------------------------------------------- events -> effects, sound, haptics
  function handleEvents(): void {
    const fx = stage.effects;
    const player = me();
    for (let i = 0; i < world.eventCount; i++) {
      const e = world.events[i];
      const mine = inBattle && e.ship === player.id;
      const onMe = inBattle && e.other === player.id;
      switch (e.type) {
        case 'gun':
          fx.muzzle(e.x, e.y, e.z);
          if (inBattle) sound.play('cannon', e.x, e.y, e.z);
          if (mine) { rig.shake = Math.max(rig.shake, 0.5); sound.buzz(15); }
          break;
        case 'launch':
          fx.launch(e.x, e.y, e.z);
          if (inBattle) sound.play('launch', e.x, e.y, e.z);
          break;
        case 'hit':
        case 'missileHit': {
          const big = e.type === 'missileHit';
          fx.explosion(e.x, e.y, e.z, big ? 1.5 : 0.7);
          if (inBattle) sound.play(big ? 'explosion' : 'hit', e.x, e.y, e.z);
          if (mine) { hud.flash('hit'); sound.buzz(big ? [30, 40, 30] : 25); }
          if (onMe) { hud.flash('damage'); rig.shake = big ? 2.4 : 1.2; sound.buzz(big ? [90, 40, 120] : 70); }
          break;
        }
        case 'splash':
          fx.splash(e.x, e.z);
          if (inBattle) sound.play('splash', e.x, 0, e.z);
          break;
        case 'rockHit':
          fx.dust(e.x, e.y, e.z);
          if (inBattle) sound.play('rock', e.x, e.y, e.z);
          break;
        case 'flares':
          if (inBattle) sound.play('flares', e.x, e.y, e.z);
          break;
        case 'ciws': {
          const s = world.ships[e.ship];
          fx.ciwsBurst(s.x, s.cls.deckY + 4, s.z, e.x, e.y, e.z);
          if (inBattle) sound.play('ciws', s.x, 6, s.z);
          break;
        }
        case 'intercept':
          fx.explosion(e.x, e.y, e.z, 0.6);
          if (inBattle) sound.play('hit', e.x, e.y, e.z);
          if (mine) hud.toast(t('intercepted'), 'good');
          break;
        case 'sunk': {
          const victim = world.ships[e.other];
          fx.explosion(victim.x, 5, victim.z, 2.6);
          fx.splash(victim.x, victim.z, 2);
          if (!inBattle) break;
          sound.play('explosion', victim.x, 5, victim.z);
          if (victim === player) { hud.toast(t('youSank'), 'bad'); sound.buzz([200, 80, 300]); rig.shake = 3; }
          else if (victim.team === player.team) hud.toast(t('sunkAlly', { name: victim.name }), 'bad');
          else {
            hud.toast(t(mine ? 'youSunkIt' : 'sunkEnemy', { name: victim.name }), 'good');
            if (mine) sound.buzz([60, 50, 60, 50, 120]);
          }
          break;
        }
        case 'collision':
          fx.dust(e.x, e.y, e.z);
          if (mine || onMe) { hud.toast(t('aground'), 'bad'); rig.shake = 1.5; sound.buzz(120); }
          break;
      }
    }
    clearEvents(world);
  }

  // ----------------------------------------------------------------- player input
  function drive(dt: number): void {
    const player = me();
    const turnScale = (rig.zoom ? 0.0013 : 0.0052) * (800 / Math.max(600, window.innerWidth));
    // dragging right looks right, which lowers the heading
    rig.yaw = wrapAngle(rig.yaw - controls.dragX * turnScale);
    rig.range = clamp(rig.range * Math.exp(-controls.dragY * (rig.zoom ? 0.0025 : 0.006)), GUN_MIN_RANGE + 15, GUN_RANGE);
    controls.dragX = controls.dragY = 0;
    if (!player.alive) return;
    player.rudderInput = controls.rudder;

    const ox = turretX(player);
    const oz = turretZ(player);
    view.aim.x = ox + Math.sin(rig.yaw) * rig.range;
    view.aim.z = oz + Math.cos(rig.yaw) * rig.range;

    // Lead indicator for the enemy nearest to the line of sight.
    let best: Ship | null = null;
    let bestAngle = 0.35;
    for (const s of world.ships) {
      if (!s.alive || s.team === player.team) continue;
      const angle = Math.abs(wrapAngle(bearing(ox, oz, s.x, s.z) - rig.yaw));
      if (angle < bestAngle && Math.hypot(s.x - ox, s.z - oz) < GUN_RANGE * 1.1) { bestAngle = angle; best = s; }
    }
    view.lead = null;
    view.assisted = false;
    let ax = view.aim.x;
    let az = view.aim.z;
    if (best) {
      leadPoint(ox, oz, best.x, best.z, Math.sin(best.heading) * best.speed, Math.cos(best.heading) * best.speed, leadStore);
      view.lead = leadStore;
      // Aim assist for thumbs: close to the marker counts as on it.
      const d = Math.hypot(leadStore.x - ox, leadStore.z - oz);
      const off = Math.abs(wrapAngle(bearing(ox, oz, leadStore.x, leadStore.z) - rig.yaw));
      if (off < Math.max(0.045, 9 / d) && Math.abs(rig.range - d) < Math.max(28, d * 0.14)) {
        view.assisted = true;
        ax = leadStore.x;
        az = leadStore.z;
        view.aim.x = ax;
        view.aim.z = az;
      }
    }
    player.aimX = ax;
    player.aimZ = az;
    updateLock(world, player, rig.yaw, dt);
    if (controls.firing) fire();
  }

  // ----------------------------------------------------------------- loop
  let last = performance.now();
  function frame(now: number): void {
    requestAnimationFrame(frame);
    const real = Math.max(0, (now - last) / 1000);
    last = now;
    stage.quality.sample(real);
    const dt = Math.min(0.1, real);
    if (paused) return;
    time += dt;

    const speed = params.has('autopilot') ? clamp(Number(params.get('speed')) || 1, 1, 12) : 1;
    accumulator = Math.min(accumulator + dt * speed, STEP * 5 * speed);
    while (accumulator >= STEP) {
      accumulator -= STEP;
      if (inBattle && me().isPlayer) drive(STEP);
      if (!world.over) stepWorld(world, STEP);
      else for (const s of world.ships) if (!s.alive) s.sunk += STEP;
      handleEvents();
    }

    const player = me();
    let focus = focusShip();
    if (!inBattle) {
      // Harbour backdrop: bots at sea, the camera slowly circling one of them.
      focus = world.ships.find((s) => s.alive) ?? world.ships[0];
      if (document.body.dataset.screen === 'menu') {
        rig.yaw = wrapAngle(rig.yaw + dt * 0.12);
        rig.range = 90;
        rig.zoom = false;
      }
      if (world.over && document.body.dataset.screen === 'menu') {
        world = createWorld({ seed: Math.floor(time) + 11, humanPlayer: false });
        stage.setShips(world);
      }
    } else if (focus !== player) {
      if (spectated !== focus.id) {
        spectated = focus.id;
        rig.zoom = false;
        rig.yaw = focus.heading;
      }
      rig.yaw = wrapAngle(rig.yaw - controls.dragX * 0.005);
      controls.dragX = controls.dragY = 0;
    }

    if (inBattle) {
      view.viewYaw = rig.yaw;
      view.zoom = rig.zoom;
      const threat = player.alive ? incomingMissile(world, player) : Infinity;
      view.incoming = threat < 320;
      alarmClock -= dt;
      if (view.incoming && alarmClock <= 0) { sound.alarm(); alarmClock = 0.55; }
      sonarClock -= dt;
      if (sonarClock <= 0) {
        const locking = view.weapon === 'missile' && player.alive && player.lockTarget >= 0;
        sound.sonar(locking ? 1 + player.lock * 0.5 : 0.75);
        sonarClock = locking ? (player.lock >= 1 ? 0.7 : 0.35) : 4.5;
      }
      sound.setEngine(player.alive ? Math.abs(player.speed) / player.cls.maxSpeed : -1);
      setHidden($('spectate'), focus === player);
      if (focus !== player) setText($('spectate-text'), t('spectating', { name: focus.name }));
      hud.update(world, player, view, stage, dt);
      if (world.over) {
        ended += dt;
        if (ended > 2.8) endBattle();
      }
    }

    stage.render(world, focus, rig, time, dt);
    sound.listen(stage.camera.position.x, stage.camera.position.y, stage.camera.position.z, rig.yaw);
  }
  showScreen('menu');
  requestAnimationFrame(frame);

  // Read-only hook used by the browser checks.
  (window as unknown as Record<string, unknown>).__sdf = {
    get world() { return world; },
    get inBattle() { return inBattle; },
    get paused() { return paused; },
    rig,
    view,
    stage,
    sound,
    placeholders: assets.placeholders,
  };
}

boot().catch((error) => {
  console.error(error);
  $('load-text').textContent = `⚠ ${error?.message ?? error}`;
});

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('service worker', e));
  });
}
