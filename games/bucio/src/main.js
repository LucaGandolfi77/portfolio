import './styles.css';
import * as THREE from 'three';

import { Engine, QUALITY } from './core/engine.js';
import { Input } from './core/input.js';
import { Audio } from './core/audio.js';
import { makeRng, isTouchDevice, store } from './core/utils.js';

import { THEMES, THEME_IDS, currentTheme, setTheme, randomTheme, setScale } from './world/themes.js';
import { applyLayout, MAP, groundY } from './world/layout.js';
import { applyPalette, P } from './world/palette.js';
import { buildWeather, updateWeather } from './world/weather.js';
import {
  buildTerrain,
  buildSea,
  buildFoam,
  buildSidewalks,
  buildPonds,
  buildOpenSea,
  animateSea,
} from './world/terrain.js';
import { buildSky, buildClouds, buildLights, animateSky, aimSun } from './world/sky.js';
import { cloudUniforms } from './world/cloudlight.js';
import { PropWorld } from './world/propworld.js';
import { loadKit, kitReady, kitSize, kitGeometry } from './world/kit.js';
import { SPAWNS } from './world/layout.js';

import { createHoles, R0, TIERS } from './game/hole.js';
import { createBrain } from './game/ai.js';
import { HoleCamera } from './game/camera.js';
import { Effects } from './game/effects.js';
import { Director } from './game/director.js';
import { PowerUps, applyPower, POWERS } from './game/powerups.js';
import { MODES, MODE_IDS, DEFAULT_MODE, mode, propDensity } from './game/modes.js';
import {
  loadProfile,
  skinById,
  skinState,
  setSkin as saveSkin,
  missionState,
  recordRun,
} from './game/progression.js';

import { Hud } from './ui/hud.js';
import { Screens } from './ui/screens.js';
import { TouchControls } from './ui/joystick.js';
import { Minimap } from './ui/minimap.js';
import { initPwa, createWakeLock } from './pwa.js';

/* =============================================================== bootstrap */

const canvas = document.getElementById('scene');
// ?q=low|med|high per provare la grafica; ?t=nevegal per il tema; ?m=continente per la modalità
const params = new URLSearchParams(location.search);
const engine = new Engine(canvas, params.get('q') || store.get('bucio.quality', 'high'));
const scene = engine.scene;
const rng = makeRng(777);

/* ================================================== la modalità e il tema attivi */

let modeId = params.get('m') || store.get('bucio.mode', DEFAULT_MODE);
if (!MODES[modeId]) modeId = DEFAULT_MODE;

let themeId = params.get('t') || store.get('bucio.theme', 'portomarina');
if (!THEMES[themeId]) themeId = 'portomarina';
setTheme(themeId);
// la scala del mondo la decide la modalità: va impostata prima del layout
setScale(mode(modeId).scale);
applyLayout(themeId);
applyPalette(currentTheme().palette);

const visuals = new THREE.Group();
visuals.name = 'mondo';
const lightRig = new THREE.Group();
lightRig.name = 'luci';
scene.add(visuals, lightRig);

let sea = null;
let clouds = null;
let lights = null;
let weather = null;

function disposeChildren(group) {
  const dead = [];
  group.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.dispose();
    }
    dead.push(o);
  });
  group.clear();
}

/** Costruisce (o ricostruisce) tutto ciò che dipende dall'ambientazione. */
function buildVisuals() {
  disposeChildren(visuals);
  disposeChildren(lightRig);
  const t = currentTheme();
  const sky = t.sky;

  scene.fog = new THREE.Fog(sky.fog, sky.fogNear, sky.fogFar);
  engine.renderer.toneMappingExposure = t.exposure;
  // il cielo lo disegna la cupola, non il fondo scena
  scene.background = null;

  visuals.add(buildOpenSea());
  visuals.add(buildTerrain());
  if (MAP.water) {
    sea = buildSea();
    visuals.add(sea);
    visuals.add(buildFoam());
  } else {
    sea = null;
  }
  visuals.add(buildSidewalks());
  visuals.add(buildPonds());
  visuals.add(buildSky());
  weather = buildWeather(themeId);
  visuals.add(weather);
  clouds = buildClouds();
  visuals.add(clouds);
  lights = buildLights(lightRig);
  // le ombre delle nuvole: solo dove ci sono nuvole sopra il paese e c'è sole
  cloudUniforms.uCloudStrength.value = currentTheme().sky.cloudShadow ?? 0;
}

/* ================================================================== il gioco */

const holes = createHoles(SPAWNS);
for (const h of holes) scene.add(h.group);

const player = holes[0];
const cam = new HoleCamera(engine.camera);
const minimap = new Minimap(document.getElementById('hud-minimap'));
const fx = new Effects(scene);
const audio = new Audio();
const input = new Input(canvas);
const hud = new Hud();
const wake = createWakeLock();
const touch = isTouchDevice();
const powers = new PowerUps(scene, { rng: makeRng(5150) });

let world = null;
let director = null;

/* ------------------------------------------------------ profilo e skin */
let profile = loadProfile();
let missions = missionState();
let skin = skinById(profile.skin);

function refreshProgress() {
  profile = loadProfile();
  missions = missionState();
  skin = skinById(profile.skin);
  screens.setProgress(profile, missions);
}

function chooseSkin(id) {
  if (!saveSkin(id, profile)) {
    hud.toast('Skin bloccata: cresci di livello per sbloccarla');
    screens.setProgress(loadProfile(), missions);
    return false;
  }
  profile = loadProfile();
  skin = skinById(profile.skin);
  player.setSkin(skin);
  screens.setProgress(profile, missions);
  hud.toast(`Skin del buco: ${skin.name} — ${skin.desc}`, 2200);
  return true;
}

const screens = new Screens({
  onPlay: () => startMatch(),
  onResume: () => resume(),
  onQuit: () => toMenu(),
  onTheme: (id) => chooseTheme(id),
  onMode: (id) => chooseMode(id),
  onSkin: (id) => chooseSkin(id),
  onQuality: (q) => {
    store.set('bucio.quality', q);
    engine.applyQuality(q);
    buildWorld(propDensity(QUALITY[q].density, modeId));
    hud.toast(`Grafica: ${QUALITY[q].label} — mondo ricaricato`);
  },
  onSound: (on) => {
    store.set('bucio.sound', on ? 'on' : 'off');
    audio.setEnabled(on);
    if (on) audio.init();
  },
  onShake: (on) => {
    store.set('bucio.shake', on);
    cam.shakeEnabled = on;
  },
  onInstall: () => doInstall(),
  onToast: (t) => hud.toast(t),
});

const touchCtl = new TouchControls(input, { onPulse: () => tryPulse() });

/* ==================================================================== stato */

let state = 'loading';

function setState(s) {
  state = s;
  const playing = s === 'playing';
  hud.show(playing);
  touchCtl.show(playing && touch);
}

/* ================================================================ debug/API */

const debug = {
  engine,
  holes,
  player,
  fx,
  cam,
  audio,
  powers,
  world: null,
  director: null,
  clouds: cloudUniforms,
  autopilot: null,
  powerKitMeshes: 0,
  start: () => startMatch(),
  theme: (id) => chooseTheme(id, { silent: true }),
  themeId: () => currentTheme().id,
  themes: THEME_IDS,
  power: (id) => applyPower(player, id, { rivals: holes }),
  pickup: (id) => director?.onPickup(player, { id, ...POWERS[id] }, { x: player.x, z: player.z, y: 0 }),
  mode: () => modeId,
  modes: MODE_IDS,
  setMode: (id) => chooseMode(id, { silent: true }),
  profile: () => loadProfile(),
  missions: () => missionState(),
  skin: () => skin.id,
  skill: (id) => chooseSkin(id),
  skins: () => skinState(),
  weather: () => weather?.children[0]?.name ?? null,
  /** Avanza la simulazione senza renderizzare: utilissimo per i test. */
  ff(seconds, dtStep = 1 / 60) {
    const n = Math.round(seconds / dtStep);
    for (let i = 0; i < n; i++) {
      engine.time += dtStep;
      step(dtStep, engine.time);
    }
    engine.render();
    return engine.time;
  },
};
/** @type {any} */ (window).__bucio = debug;

/* ========================================================== mondo e match */

function buildWorld(density) {
  world = new PropWorld(scene, { density });
  // per il test E2E: quanti oggetti di questo mondo vengono dal kit di Blender
  document.documentElement.dataset.kit = String(kitSize(themeId));
  const brains = [];
  for (const s of [0.95, 0.82, 0.9, 0.72]) brains.push(createBrain(rng, s));

  director = new Director({
    world,
    holes,
    brains,
    effects: fx,
    audio,
    cam,
    powers,
    mode: mode(modeId),
    hooks: {
      onFeed: (text, kind) => hud.pushFeed(text, kind),
      onPickup: (h, def, pos) => director.onPickup(h, def, pos),
      onTick: (sec) => audio.tick(sec <= 3),
      onTier: (h, tier) => {
        if (!h.isPlayer) return;
        audio.tier();
        cam.shake(0.35);
        cam.kick(0.6);
        hud.banner(
          `LIVELLO ${tier}: ${TIERS[tier].name.toUpperCase()}`,
          TIERS[tier].perk,
          '#ffd15c'
        );
        fx.ring(h.x, h.z, h.r * 0.5, h.r * 4.2, 0.8, P.gold);
        fx.confetti(h.x, 1.2, h.z, [P.gold, P.coral, P.mint, P.lemon], 36, 1.8);
        buzz([20, 60, 30]);
      },
      onCombo: (h) => {
        if (h.combo === 9 || h.combo === 15 || h.combo === 21) {
          hud.banner(`COMBO x${h.combo}`, 'Punti bonus in crescita!', '#ffb04a');
        }
      },
      onGoldSpawn: (g) => {
        cam.shake(0.25);
        fx.text(g.x, g.def.r + 2.6, g.z, 'ORO!', '#ffd15c', 2.4);
      },
      onPowerSpawn: (p) => {
        fx.ring(p.x, p.z, 0.4, 6, 0.7, p.def.color);
        fx.text(p.x, p.y + 3.4, p.z, p.def.label, `#${p.def.color.toString(16).padStart(6, '0')}`, 1.8);
      },
      onPower: (h, info) => {
        hud.toast(`${info.label}: ${info.desc}${info.amount ? ` (+${info.amount})` : ''}`);
        hud.banner(info.label, info.desc, `#${(info.color ?? 0xffd15c).toString(16).padStart(6, '0')}`);
        if (info.label === 'GELO') audio.freeze();
        else audio.power();
        buzz([18, 40, 18]);
        cam.shake(0.45);
        cam.kick(0.35);
        fx.confetti(h.x, 1.2, h.z, [info.color ?? 0xffd15c, P.white, P.lemon], 22, 1.4);
      },
      onBite: (h) => {
        if (h.isPlayer) {
          cam.shake(0.9);
          cam.kick(1.1);
          buzz([60, 40, 90]);
          flashHurt();
        }
      },
      onEliminate: (win, lose) => {
        if (win.isPlayer) {
          buzz([80, 50, 120]);
          cam.kick(1.2);
          const left = holes.filter((h) => !h.out).length;
          fx.confetti(lose.x, 1.4, lose.z, [P.gold, P.coral, P.lemon], 48, 2.1);
          if (left === 1) {
            hud.banner('ULTIMO IN PIEDI!', 'Hai divorato tutti gli altri', '#ffd15c');
          } else {
            hud.banner(`${lose.name.toUpperCase()} ELIMINATO`, `Restano ${left - 1} rivali`, '#ff9d9d');
          }
        } else if (lose.isPlayer) {
          hud.toast(`${win.name} ti ha divorato: partita finita`, 2400);
        }
      },
      onEnd: (res) => {
        const theme = currentTheme().id;
        const key = `bucio.best.${res.mode}.${theme}`;
        const old = res.mode === DEFAULT_MODE ? store.get(`bucio.best.${theme}`, 0) : 0;
        const rec = Math.max(store.get(key, 0), old, store.get('bucio.best', 0));
        res.record = res.player.score > rec;
        const summary = recordRun(res);
        refreshProgress();
        setState('results');
        touchCtl.show(false);
        wake.release();
        screens.showResults(res, summary);
        if (summary.leveledUp) {
          audio.levelUp();
          hud.toast(`Livello ${summary.levelAfter}! Nuove skin sbloccate`, 2600);
        } else if (summary.xp.missions > 0) {
          audio.mission();
        }
      },
    },
  });
  debug.world = world;
  debug.director = director;
}

function rebuildAll(density) {
  scene.remove(world.group);
  world.group.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
  });
  buildWorld(density ?? propDensity(QUALITY[engine.quality].density, modeId));
  resetHoles();
}

/** Cambia ambientazione e ricostruisce il mondo. */
function chooseTheme(id, { silent = false } = {}) {
  const next = id === 'random' ? randomTheme(themeId) : id;
  if (!THEMES[next]) return;
  themeId = setTheme(next);
  store.set('bucio.theme', id === 'random' ? 'random' : id);
  applyLayout(themeId);
  applyPalette(currentTheme().palette);
  buildVisuals();
  rebuildAll();
  // Se il kit di Blender di questo tema non è ancora arrivato si parte col
  // backup procedurale; appena arriva, nel menu, il mondo si rifà scolpito.
  if (!kitSize(themeId)) {
    const wanted = themeId;
    loadKit(wanted).then((ok) => {
      if (ok && themeId === wanted && state === 'menu') rebuildAll();
    });
  }
  if (!silent) {
    const t = currentTheme();
    hud.toast(`${t.emoji} ${t.name} — ${t.subtitle}`);
    screens.setTheme(themeId);
    screens.refreshBest();
  }
}

/**
 * Cambia modalità: cambia la scala del mondo, la durata, la densità di cibo e
 * le regole del morso, quindi va ricostruito tutto quello che ne dipende.
 */
function chooseMode(id, { silent = false } = {}) {
  if (!MODES[id] || id === modeId) {
    if (MODES[id]) screens.setMode(modeId);
    return;
  }
  modeId = id;
  store.set('bucio.mode', modeId);
  setScale(mode(modeId).scale);
  applyLayout(themeId);
  applyPalette(currentTheme().palette);
  buildVisuals();
  rebuildAll();
  cam.orbit(0, { x: 0, y: 0, z: 0 }, orbitRadius());
  screens.setMode(modeId);
  screens.refreshBest();
  if (!silent) {
    const m = mode(modeId);
    const rule = m.knockout
      ? 'il morso è definitivo'
      : m.id === 'oro'
        ? 'caccia al tesoro, oro ogni 10 secondi'
        : 'i rivali si rimettono in gioco';
    hud.toast(`${m.emoji} ${m.name} — ${rule}`);
  }
}

/** Quanto è lontano l'orbita del menu: deve stare dentro la mappa. */
function orbitRadius() {
  return Math.min(220, MAP.half * 0.92);
}

/* ================================================================= partita */

function resetHoles() {
  holes.forEach((h, i) => {
    h.comeBack();
    const s = SPAWNS[i % SPAWNS.length];
    h.x = s.x;
    h.z = s.z;
    h.vx = 0;
    h.vz = 0;
    h.mass = 1;
    h.r = R0;
    h.score = 0;
    h.combo = 0;
    h.tier = 0;
    h.pulse = null;
    h.invuln = 1;
    h.stun = 0;
    h.frozen = 0;
    h.eaten = 0;
    h.kills = 0;
    h.bestR = R0;
    h.newTier = 0;
    h.satiety = 0;
    h.lastVictim = null;
    h.idleT = 0;
    h.comboT = 0;
    h._chomp = 0;
    h._tierPop = 0;
    h.justPulsed = false;
    h.resetPowers();
    h.input.mag = 0;
    if (h.isPlayer) h.setSkin(skin);
    h.group.position.set(h.x, groundY(h.x, h.z), h.z);
    h.group.scale.setScalar(R0);
  });
  fx.clear();
  powers.clear();
}

function startMatch() {
  audio.init();
  audio.setEnabled(store.get('bucio.sound', 'on') === 'on');
  // "casuale" cambia scena a ogni partita
  if (store.get('bucio.theme', 'portomarina') === 'random' || params.get('t') === 'random') {
    chooseTheme(randomTheme(themeId), { silent: true });
  }
  director.reset();
  resetHoles();
  world.resetAll();
  hud.clearFeed();
  screens.hideAll();
  setState('playing');
  cam.intro = 1;
  cam.snapTo(player);
  audio.whoosh();
  wake.request();
  const m = mode(modeId);
  hud.toast(`Divora ${currentTheme().name}! ${m.emoji}`, 1500);
}

function pause() {
  if (state !== 'playing') return;
  setState('paused');
  screens.show('pause');
  wake.release();
}

function resume() {
  if (state !== 'paused') return;
  screens.hideAll();
  setState('playing');
  audio.init();
  wake.request();
}

function toMenu() {
  screens.show('menu');
  setState('menu');
  resetHoles();
  director.reset();
  fx.clear();
  wake.release();
}

function tryPulse() {
  if (state !== 'playing') return;
  if (player.firePulse()) buzz([14, 24, 40]);
}

/* ================================================================== input */

input
  .on('pulse', tryPulse)
  .on('pause', () => {
    if (state === 'playing') pause();
    else if (state === 'paused') resume();
  })
  .on('mute', () => {
    const on = store.get('bucio.sound', 'on') !== 'on';
    store.set('bucio.sound', on ? 'on' : 'off');
    audio.setEnabled(on);
    if (on) audio.init();
    hud.toast(on ? 'Audio on 🔊' : 'Audio muto 🔇');
  })
  .on('confirm', () => {
    if (state === 'menu' || state === 'results') startMatch();
  });

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && state === 'playing') pause();
});

/* =============================================================== feedback */

function buzz(pattern) {
  if (navigator.vibrate) navigator.vibrate(pattern);
}

function flashHurt() {
  const v = document.getElementById('vignette');
  v.style.transition = 'none';
  v.style.boxShadow = 'inset 0 0 130px 30px rgba(220,40,40,0.75)';
  requestAnimationFrame(() => {
    v.style.transition = 'box-shadow 0.5s ease-out';
    v.style.boxShadow = 'inset 0 0 130px 30px rgba(220,40,40,0)';
  });
}

/* =================================================================== loop */

let hudAcc = 0;

function step(dt, t) {
  if (sea) animateSea(sea, t);
  if (clouds) animateSky(clouds, dt);
  if (weather) updateWeather(weather, dt, state === 'playing' ? player : null);
  cloudUniforms.uCloudTime.value = t;

  if (state === 'playing' && director) {
    steer();
    director.update(dt, t);
    cam.intro = Math.max(0, cam.intro - dt * 0.7);
    cam.update(dt, player);

    const sp = Math.hypot(player.vx, player.vz);
    if (sp > player.speed * 0.72 && rng() < dt * 26) {
      fx.trail(player.x, player.z, player.r * 0.85, player.powers.turbo > 0 ? skin.accent : P.sandDark);
    }

    hudAcc += dt;
    if (hudAcc > 0.08) {
      hudAcc = 0;
      hud.setScore(player.score);
      hud.setTimer(director.time, director.timeTotal);
      hud.setTier(player.tier);
      hud.setSize(player.r);
      hud.setBoard(director.board());
      hud.setCombo(player.combo, player.comboT / 1.5);
      hud.setPowers(player.powers);
      hud.setPulseReady(player.pulseReady);
      touchCtl.setPulseReady(player.pulseReady);
    }
  } else if (state === 'menu' || state === 'results' || state === 'loading') {
    for (const h of holes) {
      if (h.out) continue; // i buchi fuori partita restano spenti
      h.update(dt, t);
      if (h.isPlayer) h.input.mag = 0;
    }
    cam.orbit(dt, { x: 0, y: 0, z: 0 }, orbitRadius());
  }

  if (director && state === 'playing') powers.update(dt, t, holes, director);
  // in pausa il mondo è davvero fermo: niente respawn, niente mare mosso
  if (world && state !== 'paused') world.update(dt, t, holes);
  fx.update(dt);
  hud.update(dt);
  if (world && state === 'playing') minimap.update(dt, holes, world.golds, t, powers.active);
  const q = QUALITY[engine.quality];
  aimSun(lights, cam.look, cam.dist, { size: q.shadowSize, soft: q.soft ?? 1.5 });
}

/** Tiene il buco sotto il puntatore del mouse, o segue tasti/dita. */
function steer() {
  if (debug.autopilot) {
    player.input.x = debug.autopilot.x;
    player.input.y = debug.autopilot.y;
    player.input.mag = debug.autopilot.mag;
    return;
  }
  const v = input.sample();
  if (input.mode === 'mouse' && input.hasPointer) {
    const g = input.screenToGround(input.pointerNdc, engine.camera);
    if (g) player.steerTo(g.x, g.z);
    else player.input.mag = 0;
  } else {
    player.input.x = v.x;
    player.input.y = v.y;
    player.input.mag = v.mag;
  }
}

/* ==================================================================== PWA */

const pwa = initPwa({
  onInstallAvailable: (on) => screens.setInstallAvailable(on),
  onInstalled: () => {
    screens.setInstallAvailable(false);
    hud.toast('BUCIO installato. Buon divertimento! 🕳️');
  },
  onOffline: (off) => screens.setOffline(off),
  onToast: (t) => hud.toast(t),
});
screens.setIosHint(pwa.needsIosHint);

async function doInstall() {
  const ok = await pwa.promptInstall();
  if (!ok) hud.toast('Nessun problema: si gioca lo stesso dal browser 🕳️');
}

/* ================================================================= avvio */

function boot() {
  screens.setMode(modeId);
  refreshProgress();
  screens.show('menu');
  screens.refreshBest();
  screens.hideLoader();
  setState('menu');
}

// Il kit di Blender arriva prima del mondo: se tarda o manca, si parte con i
// modelli procedurali (oltre 4 s non vale la pena di aspettare).
const loaderText = document.querySelector('.loader-text');
if (loaderText) loaderText.textContent = `Costruisco ${currentTheme().name}…`;
kitReady(themeId).then(() => {
  buildVisuals();
  buildWorld(propDensity(QUALITY[engine.quality].density, modeId));
  resetHoles();
  cam.orbit(0, { x: 0, y: 0, z: 0 }, orbitRadius());
  engine.start(step);
  // le gemme dei potenziamenti scolpite in Blender arrivano in sottofondo
  loadKit('powers').then((ok) => {
    if (ok) debug.powerKitMeshes = powers.applyKit((id) => kitGeometry(`power-${id}`, 'powers'));
  });
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(boot, 40)));
  // gli altri kit si scaricano dopo, uno alla volta, per i cambi di scena
  setTimeout(async () => {
    for (const id of THEME_IDS) await loadKit(id);
  }, 3000);
});
