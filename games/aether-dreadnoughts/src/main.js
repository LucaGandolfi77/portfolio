/* AETHER // DREADNOUGHTS: boot, game loop, match flow, drydock scene. Simulation lives in ./sim (no rendering). */
import * as T from '../vendor/three.js';
import { AssetManager } from './render/assets.js';
import { Stage } from './render/stage.js';
import { CameraRig } from './render/camera.js';
import { Quality, pickStart, PROFILE_NAMES } from './render/quality.js';
import { ShipView } from './render/shipview.js';
import { createMatch } from './sim/modes.js';
import { Tutorial, STEPS } from './sim/tutorial.js';
import { Recorder, Replayer } from './sim/replay.js';
import { MISSIONS, missionOptions, evaluate } from './sim/campaign.js';
import { THEATERS } from './sim/theaters.js';
import { createShip } from './sim/ship.js';
import { CLASSES, NAVAL, DT, CLOUD_TOP, stats } from './sim/data.js';
import { gunRange } from './sim/combat.js';
import { Save } from './save.js';
import { Audio } from './audio/audio.js';
import { Hud } from './ui/hud.js';
import { UI } from './ui/ui.js';
import { Controls } from './ui/input.js';
import { Touch } from './ui/touch.js';

const VERSION = '0.6.0';
const $ = id => document.getElementById(id);
const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;

const START = pickStart({ touch: isTouch, memory: navigator.deviceMemory || 0, cores: navigator.hardwareConcurrency || 0, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches });
const app = {
  version: VERSION, state: 'boot', world: null, save: new Save(), audio: new Audio(), assets: new AssetManager(), quality: new Quality(START), start: START,
  aim: { target: null, dist: 0 }, ev: {}, mode: null, acc: 0, last: 0, endT: 0, prevRedline: false, dock: null, ribbonT: 0, over: false, t: 0,
  mission: null, tut: null, rec: null, lastRec: null, replay: null, replaySpeed: 1, rpCam: 0, rpYaw: 0.6, rpPitch: 0.2, skip: 0, showFps: false
};
window.__aether = app;       // handy for tests and debugging
app.audio.muted = !!app.save.d.mute; app.audio.musicOn = app.save.d.music !== false;
app.quality.setProfile(app.save.d.quality, START);

async function boot() {
  const msg = $('loading-msg');
  try {
    app.stage = new Stage($('view'), app.assets, app.quality);
  } catch (e) {
    msg.textContent = 'WebGL is not available on this device, so the airships cannot take off.';
    return;
  }
  msg.textContent = 'Loading brass and rivets…';
  await Promise.race([app.assets.load(), new Promise(r => setTimeout(r, 6000))]);
  app.rig = new CameraRig(app.stage.camera);
  app.hud = new Hud($('hud'));
  app.ui = new UI(app);
  app.controls = new Controls($('view'), app.rig, {
    player: () => app.world && app.world.player, canLock: !isTouch,
    pause: () => pauseGame(), help: () => (app.state === 'play' ? pauseGame(true) : app.ui.help()), mute: () => app.toggleMute(),
    reloadAssets: async () => { await app.assets.reload(); app.ui.toast(`Models reloaded (${app.assets.glbCount()}/${app.assets.paths().length} glb)`); },
    onUnlock: () => { if (app.state === 'play') pauseGame(); }
  });
  app.touch = new Touch($('touch'), app.rig, app.controls, () => app.world && app.world.player);
  app.proj = { x: 0, y: 0, ok: false };
  app._v = new T.Vector3();
  app.projFn = (x, y, z) => { const v = app._v.set(x, y, z).project(app.stage.camera); app.proj.x = (v.x * 0.5 + 0.5) * app.hud.w; app.proj.y = (-v.y * 0.5 + 0.5) * app.hud.h; app.proj.ok = v.z < 1 && v.z > -1; return app.proj; };
  addEventListener('resize', () => { app.stage.resize(); app.hud.resize(); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  app.assets.listeners.add(() => { /* views rebuild themselves when assets.version changes */ });
  const wake = () => { app.audio.start(); removeEventListener('pointerdown', wake); removeEventListener('keydown', wake); };
  addEventListener('pointerdown', wake); addEventListener('keydown', wake);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
  addEventListener('keydown', e => { if (e.key === 'F3') { app.showFps = !app.showFps; $('fps').hidden = !app.showFps; } if (app.state === 'replay') replayKey(e); });
  const rcv = $('view'); let rdown = null;
  rcv.addEventListener('pointerdown', e => { if (app.state === 'replay') rdown = { x: e.clientX, y: e.clientY }; });
  rcv.addEventListener('pointermove', e => { if (rdown && app.state === 'replay') { app.rpYaw -= (e.clientX - rdown.x) * 0.008; app.rpPitch = Math.max(-0.1, Math.min(1.2, app.rpPitch + (e.clientY - rdown.y) * 0.006)); rdown.x = e.clientX; rdown.y = e.clientY; } });
  addEventListener('pointerup', () => { rdown = null; });
  rcv.addEventListener('wheel', e => { if (app.state === 'replay') app.rpDist = Math.max(120, Math.min(5000, (app.rpDist || 700) * (1 + e.deltaY * 0.001))); }, { passive: true });
  attract();
  $('loading').hidden = true;
  requestAnimationFrame(frame);
  const u = new URLSearchParams(location.search);
  if (u.has('theater') && THEATERS[u.get('theater')]) { const tid = u.get('theater'); if (THEATERS[tid].naval) { app.save.d.seaTheater = tid; app.menuScreen = 'navy'; } else app.save.d.theater = tid; attract(); }
  if (u.has('fps')) { app.showFps = true; $('fps').hidden = false; }
  if (u.has('mission') && MISSIONS.some(m => m.id === u.get('mission'))) { const m = MISSIONS.find(m => m.id === u.get('mission')); setTimeout(() => app.startMatch(m.mode, m), 200); }
  else if (u.has('mode')) setTimeout(() => app.startMatch(u.get('mode')), 200);
  if (u.has('dock')) setTimeout(() => app.enterDock(), 200);
}

// ---------------- state helpers ----------------
function attract() {
  app.state = 'menu';
  const sea = app.menuScreen === 'navy';
  app.world = createMatch(sea ? 'naval' : 'domination', { seed: (Math.random() * 1e6) | 0, playerClass: null, theater: sea ? app.save.d.seaTheater : app.save.d.theater });
  app.world.autoClear = false;
  app.stage.setWorld(app.world); app.stage.worldGroup.visible = true; app.stage.exitDock();
  app.stage.setTheater(app.world.theater.id, app.world.theater.storm ?? 0.2);
  app.audio.setScene(app.world.theater.id); app.audio.setIntensity(0.08);
  app.touch.show(false); app.controls.enabled = false; app.tut = null; app.mission = null; app.replay = null; app.ui.coach(null); app.ui.replayBar(false);
  if (sea) app.ui.navy(); else app.ui.menu();
}

app.preview = () => attract();

app.startMatch = function (mode, mission = null) {
  app.audio.start(); app.audio.ui();
  const d = app.save.d;
  app.mode = mode; app.mission = mission; app.replay = null; app.ui.replayBar(false);
  app.stage.exitDock(); app.stage.worldGroup.visible = true;
  const sea = mode === 'naval';
  const opts = mission ? missionOptions(mission, app.save) : { playerClass: sea ? d.navy : d.ship, up: d.up, figurehead: d.head, theater: sea ? d.seaTheater : d.theater };
  opts.seed = (Math.random() * 1e6) | 0; opts.skill = opts.skill ?? 0.8; opts.up = { ...opts.up };
  app.world = createMatch(mode, JSON.parse(JSON.stringify(opts)));
  app.world.autoClear = false;
  app.rec = mode === 'training' ? null : new Recorder(JSON.parse(JSON.stringify(opts)), mode, d.skin).attach(app.world);
  app.tut = mode === 'training' ? new Tutorial(isTouch) : null;
  const th = app.world.theater;
  app.stage.skin = d.skin; app.stage.setTheater(th.id, th.storm ?? Math.random() * 0.6);
  app.audio.setScene(th.id);
  app.stage.setWorld(app.world);
  const p = app.world.player;
  app.rig.ready = false; app.rig.yaw = p.h; app.rig.pitch = 0.16; app.rig.zoom = 1;
  app.controls.sel = 1; app.controls.rudderLock = 0; app.controls.enabled = true; app.controls.fireHeld = false;
  if (app.chase) stopChase(); app.ui.hideAll(); app.state = 'play'; app.endT = 0; app.over = false; app.acc = 0; app.prevRedline = false;
  $('ribbons').innerHTML = ''; $('feed').innerHTML = '';
  app.touch.show(isTouch); app.touch.configure(p.cls);
  app.hud.msgs.length = 0;
  const TXT = { naval: 'NAVAL COMMAND: hold the three Anchorage buoys A, B and C, or sink the enemy fleet', domination: 'SKY DOMINATION: capture beacons A, B and C', colossus: 'COLOSSUS HUNT: sink the Brass Leviathan: AP shells through the glowing core', carrier: 'CARRIER SIEGE: sink the drones to drop the Aegis, then the Matriarch', escort: 'ESCORT: keep the Bullion Zeppelin alive', intercept: 'INTERCEPT: sink the Bullion Zeppelin', training: 'TRAINING FLIGHT: follow the coach at the top of the screen' };
  app.ui.coach(app.tut);
  app.hud.message(mission ? `MISSION ${mission.n}: ${mission.title.toUpperCase()}` : TXT[mode], '#ffd24a', 4);
  if (mission) app.hud.message(TXT[mode], '#ffe9b0', 5);
  if (th.id !== 'sunset' && th.id !== 'bluewater') app.hud.message(`${th.name.toUpperCase()}: ${th.hint}`, '#ffd9a0', 6);
  if (!isTouch && !document.pointerLockElement) app.ui.toast('Click the view to capture the mouse · H for controls');
};

function pauseGame(help) {
  if (app.state !== 'play') return;
  app.state = 'pause'; app.controls.enabled = false; app.controls.fireHeld = false; app.rig.setSpy(false); if (app.chase) stopChase();
  if (document.pointerLockElement) document.exitPointerLock();
  if (help) app.ui.help(true); else app.ui.pause();
}
app.resume = function () { app.ui.close(); app.state = 'play'; app.controls.enabled = true; app.last = performance.now(); };
app.quitToMenu = function () { app.ui.close(); app.audio.update(null, false); app.touch.show(false); attract(); };
app.toggleMute = function () { app.audio.setMuted(!app.audio.muted); app.save.d.mute = app.audio.muted; app.save.commit(); app.ui.toast(app.audio.muted ? 'Sound off' : 'Sound on'); };
app.cycleQuality = function () {
  app.quality.next(START); app.save.setQuality(app.quality.profile);
  app.stage.applyQuality(); app.hud.resize();
};
app.qualityName = () => PROFILE_NAMES[app.quality.profile] + (app.quality.profile === 'auto' ? ` (${['Low', 'Medium', 'High', 'Ultra'][app.quality.level]})` : '');
app.toggleMusic = function () { const on = !app.audio.musicOn; app.audio.start(); app.audio.setMusic(on); app.save.d.music = on; app.save.commit(); };

// ---------------- drydock ----------------
app.enterDock = function (cls) {
  app.audio.start(); app.state = 'dock'; app.controls.enabled = false;
  app.ui.dockCls = cls || app.save.d.ship; app.ui.dockSel = 'boiler';
  app.stage.worldGroup.visible = false; app.stage.enterDock();
  app.dockYaw = 0.6; app.dockPitch = 0.22; app.dockPulse = 0;
  app.dockShow(app.ui.dockCls);
  app.ui.dock(); app.touch.show(false);
  const cv = $('view'); let down = null;
  if (!app._dockBound) {
    app._dockBound = true;
    cv.addEventListener('pointerdown', e => { if (app.state === 'dock') down = { x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId }; });
    cv.addEventListener('pointermove', e => { if (down && app.state === 'dock') { const dx = e.clientX - down.x, dy = e.clientY - down.y; down.moved += Math.abs(dx) + Math.abs(dy); down.x = e.clientX; down.y = e.clientY; app.dockYaw -= dx * 0.008; app.dockPitch = Math.max(-0.1, Math.min(0.9, app.dockPitch + dy * 0.006)); } });
    cv.addEventListener('pointerup', e => { if (down && app.state === 'dock' && down.moved < 6) dockPick(e.clientX, e.clientY); down = null; });
    cv.addEventListener('wheel', e => { if (app.state === 'dock') { app.dockDist = Math.max(60, Math.min(900, app.dockDist * (1 + e.deltaY * 0.001))); } }, { passive: true });
  }
};
app.exitDock = function () { app.stage.exitDock(); app.dock = null; app.menuScreen = NAVAL.includes(app.ui.dockCls) ? 'navy' : 'main'; attract(); };

app.dockShow = function (cls) {
  const st = app.stage, d = app.save.d;
  if (app.dock) { app.dock.view.dispose(); app.dock.pips.forEach(p => p.parent && p.parent.remove(p)); }
  const c = CLASSES[cls];
  const sim = createShip({ cls, team: 0, x: 0, z: 0, h: 0, up: d.up, figurehead: d.head });
  const sc = c.L / 190 * 1.0 + 0.1; st.dock && st.dock.scale.setScalar(sc);
  sim.y = c.naval ? 300 + 4 * sc + c.H * 0.37 + 3 : 300 + 4 * sc + c.H * 0.4 + 4;     // naval hulls stand with the waterline on the gantry
  app.dockDist = c.L * 2.1; sim.aim.x = 0; sim.aim.z = 2000; sim.aim.y = sim.y;
  const view = new ShipView(app.assets, sim, { figurehead: d.head, skin: d.skin });
  view.swell = 0;
  st.scene.add(view.group);
  const spots = [], pips = [];
  const mk = (obj, cat, r) => { const m = new T.Mesh(new T.SphereGeometry(r, 8, 6), new T.MeshBasicMaterial({ visible: false })); m.userData.cat = cat; obj.add(m); spots.push(m); return m; };
  view.turrets.forEach(t => mk(t.root, 'turrets', c.L * 0.06));
  view.chimneys.forEach(ch => mk(ch, 'boiler', c.W * 0.14));
  if (view.coil) mk(view.coil, 'tesla', c.W * 0.22);
  else { const bridge = new T.Object3D(); bridge.position.set(0, c.H * 0.1, c.L * 0.02); view.group.add(bridge); mk(bridge, 'tesla', c.W * 0.22); app.dockBridge = bridge; }
  // upgrade pips: glowing beads over each hotspot category
  const lv = d.up;
  const add = (obj, n) => { for (let i = 0; i < n; i++) { const b = new T.Mesh(new T.SphereGeometry(c.W * 0.035, 8, 6), new T.MeshBasicMaterial({ color: 0xffb347 })); b.position.set((i - (n - 1) / 2) * c.W * 0.1, c.W * 0.32, 0); obj.add(b); pips.push(b); } };
  if (view.chimneys[0]) add(view.chimneys[0], lv.boiler);
  if (view.turrets[0]) add(view.turrets[0].root, lv.turrets);
  add(view.coil || app.dockBridge, lv.tesla);
  const hl = new T.Mesh(new T.TorusGeometry(c.W * 0.35, c.W * 0.02, 6, 24), new T.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.9, depthTest: false }));
  hl.renderOrder = 20; view.group.add(hl);
  app.dock = { view, sim, spots, pips, hl, cls };
  app.dockSelect(app.ui.dockSel);
  st.dockShip = view;
};

app.dockSelect = function (cat) {
  const dk = app.dock; if (!dk) return;
  const spot = dk.spots.find(s => s.userData.cat === cat) || dk.spots[0];
  dk.hl.visible = !!spot;
  dk.target = spot;
};

function dockPick(x, y) {
  const dk = app.dock; if (!dk) return;
  const ndc = new T.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  const rc = new T.Raycaster(); rc.setFromCamera(ndc, app.stage.camera);
  const hit = rc.intersectObjects(dk.spots, false)[0];
  if (hit) { app.ui.dockSel = hit.object.userData.cat; app.audio.ui(); app.dockSelect(app.ui.dockSel); app.ui.dock(); }
}

// ---------------- aiming ----------------
function computeAim(w, p, rig) {
  const info = app.aim; info.target = null;
  const ox = rig.ox, oy = rig.oy, oz = rig.oz, fx = rig.dx, fy = rig.dy, fz = rig.dz;
  let best = null, bs = 1e18, bt = 0;
  for (let i = 0; i < w.ships.length; i++) {
    const e = w.ships[i];
    if (!e.alive || e.team === p.team || !w.isSpotted(p.team, e)) continue;
    const vx = e.x - ox, vy = e.y - oy, vz = e.z - oz, t = vx * fx + vy * fy + vz * fz;
    if (t < 60) continue;
    const perp2 = vx * vx + vy * vy + vz * vz - t * t, rad = Math.max(e.L * 0.55, 70) + 30;
    if (perp2 < rad * rad) { const sc = perp2 / (rad * rad); if (sc < bs) { bs = sc; best = e; bt = t; } }
  }
  const sea = !!CLASSES[p.cls].naval;
  let t = sea ? gunRange(p) : 2600;
  if (best) { t = bt; info.target = best; } else if (fy < -0.01) t = Math.max(sea ? 150 : 500, Math.min(t, (CLOUD_TOP - oy) / fy));
  p.aim.x = ox + fx * t; p.aim.y = oy + fy * t; p.aim.z = oz + fz * t; p.aim.id = best ? best.id : 0;
  if (sea && !best) p.aim.y = Math.min(p.aim.y, CLOUD_TOP + 4);        // aiming over the horizon: shells fall at the end of their range, not in the sky
  if (best) p.aim.y = Math.max(best.y - best.H * 0.3, Math.min(best.y + best.H * 0.4, p.aim.y));   // light vertical aim assist on a locked hull
  info.dist = Math.hypot(p.aim.x - p.x, p.aim.z - p.z, (p.aim.y - p.y) * 0.5);
  if (best) info.dist = Math.hypot(best.x - p.x, best.z - p.z, best.y - p.y);
}

// ---------------- shell camera: hold fire and the view rides the last salvo until it lands ----------------
function fireIsHeld() { const c = app.controls; return c.fireHeld || (c.touchFire && (c.touchFire[0] || c.touchFire[1])); }
function stopChase() { app.chase = null; app.rig.chase = null; app.stage.chaseShell = null; }
function startChase(w, p) {
  let best = null;
  for (let i = 0; i < w.shells.length; i++) { const sh = w.shells[i]; if (sh.alive && sh.owner === p.id && (!best || sh.age < best.age)) best = sh; }
  if (!best) return;
  app.chase = { sh: best, age: best.age - 1e-6, over: false, hold: 0, t: { x: best.x, y: best.y, z: best.z, vx: best.vx, vy: best.vy, vz: best.vz } };
  app.rig.chase = app.chase.t; app.stage.chaseShell = best;
}
function updateChase(dt, w, p) {
  const c = app.chase; if (!c) return;
  if (app.state !== 'play' || !p || !p.alive || !fireIsHeld()) { stopChase(); return; }
  const sh = c.sh, t = c.t;
  if (!c.over) {
    if (sh.alive && sh.owner === p.id && sh.age >= c.age) { c.age = sh.age; t.x = sh.x; t.y = sh.y; t.z = sh.z; t.vx = sh.vx; t.vy = sh.vy; t.vz = sh.vz; }
    else { c.over = true; c.hold = 1; app.stage.chaseShell = null; }
  } else if ((c.hold -= dt) <= 0) stopChase();
}

// ---------------- events ----------------
function onEvents(w) {
  const p = w.player, ev = w.events;
  const cam = app.stage.camera.position;
  for (let i = 0; i < ev.length; i++) {
    const e = ev[i];
    if (e.x !== undefined) { const d = Math.hypot(e.x - cam.x, e.z - cam.z, e.y - cam.y); app.audio.event(e, Math.max(0, 1 - d / 4200), p && e.id === p.id); }
    else app.audio.event(e, 1, false);
    if (e.owner === (p && p.id) || e.id === (p && p.id)) { const k = e.t + (e.kind ? ':' + e.kind : '') + (e.owner === p.id ? '>' : '<'); app.ev[k] = (app.ev[k] || 0) + 1; }
    if (!p) continue;
    switch (e.t) {
      case 'shot': if (e.id === p.id && fireIsHeld() && (!app.chase || app.chase.over)) startChase(w, p); break;
      case 'hit':
        if (e.owner === p.id) { if (e.kind === 'citadel') app.ui.ribbon('core'); else if (e.kind !== 'ric' && e.kind !== 'shatter' && w.time - app.ribbonT > 0.5) { app.ui.ribbon('hit'); app.ribbonT = w.time; } if (e.kind === 'ric') app.hud.message('Ricochet!', '#bbb', 1.2); }
        if (e.id === p.id) { app.rig.shake = Math.max(app.rig.shake, e.kind === 'citadel' ? 12 : 3); if (e.kind === 'citadel') app.hud.message('AETHER CORE HIT!', '#ff5a4a', 3); }
        break;
      case 'fire': if (e.owner === p.id) app.ui.ribbon('fire'); if (e.id === p.id) app.hud.message('FIRE ON BOARD: press C', '#ffb347'); break;
      case 'torphit': if (e.owner === p.id) app.ui.ribbon('torp'); if (e.id === p.id) app.hud.message(app.world.sea ? 'TORPEDO HIT: flooding, speed reduced' : 'SKY-TORPEDO HIT: boiler leak', '#ff6a4a', 3); break;
      case 'arc': if (e.id === p.id && e.count >= 2) app.ui.ribbon('arc'); break;
      case 'downed': {
        const k = w.byId(e.owner), v = w.byId(e.id);
        if (e.owner === p.id) app.ui.ribbon('down');
        if (v) app.ui.feed(`${k ? k.name : 'The clouds'} downed ${v.name}`, v.team === p.team ? '#c0392b' : '#2d8fd0');
        break;
      }
      case 'blowout': if (e.id === p.id) app.hud.message('VALVE BLOWOUT! Engine stalled, position revealed', '#ff6a4a', 3.5); break;
      case 'crash': if (e.id === p.id) app.hud.message('Collision with an island!', '#ff9e6a'); break;
      case 'captured': app.hud.message(`Beacon ${e.name} captured by ${w.teamName[e.team]}`, e.team === p.team ? '#7fd0ff' : '#ff8a80'); app.ui.feed(`Beacon ${e.name}: ${w.teamName[e.team]}`); break;
      case 'lost': app.ui.feed(`Beacon ${e.name} neutralised`); break;
      case 'wave': app.hud.message(e.n ? `Raider wave ${e.n} incoming!` : `Drones launched from the ${w.boss ? w.boss.name : 'Leviathan'}!`, '#ff8a80', 3); break;
      case 'phase': app.hud.message(w.boss && w.boss.cls === 'carrier' ? 'THE MATRIARCH SCRAMBLES HER HEAVY WING: phase 2' : `THE LEVIATHAN ROARS: phase ${e.n}`, '#ff6a4a', 4); break;
      case 'aegis': app.hud.message(e.on ? 'AEGIS UP: sink drones to drop the shield' : 'AEGIS DOWN: strike the hull!', e.on ? '#7fd0ff' : '#ffd24a', 3); break;
      case 'dc': if (e.id === p.id) app.hud.message('Damage-control crew at work', '#a0e0a0'); break;
      case 'module': if (e.id === p.id) app.hud.message(e.what === 'rudder' ? 'RUDDER DISABLED: press C' : 'TURRET DISABLED: press C', '#ff9e6a'); break;
      case 'archit': if (e.id === p.id) app.hud.message('Tesla arc: steering disrupted!', '#7fd0ff'); break;
      case 'warn': { const d = Math.hypot(e.x - p.x, e.z - p.z); if (e.k === 'pulse' ? d < 1100 : d < 520 && (e.k === 'meteor' || p.y > 380)) app.hud.message(e.k === 'bolt' ? 'LIGHTNING! Clear the column or drop low' : e.k === 'pulse' ? 'AETHER PULSE: get clear of the ring!' : 'METEOR INBOUND: leave the ring', '#ffd24a', 1.6); break; }
      case 'strike': { const d = Math.hypot(e.x - p.x, e.z - p.z); if (e.hits && d < e.r + p.W) { app.rig.shake = Math.max(app.rig.shake, 16); app.hud.message(e.k === 'bolt' ? 'STRUCK BY LIGHTNING: rudder jammed' : e.k === 'pulse' ? 'AETHER PULSE HIT: rudder jammed, boiler surging' : 'METEOR IMPACT!', '#ff6a4a', 2.5); } else if (d < 700) app.rig.shake = Math.max(app.rig.shake, 7); break; }
      case 'absorb': if (e.id === p.id) app.hud.message('Tesla coil drank the bolt: Arc recharged!', '#7fd0ff', 3); break;
    }
  }
  if (p) {
    if (p.redline && !app.prevRedline) { app.hud.message('REDLINE: +20% reload and speed', '#ffb347'); app.audio.whistle(); }
    app.prevRedline = p.redline;
  }
}

// ---------------- main loop ----------------
function frame(now) {
  requestAnimationFrame(frame);
  const ms = Math.min(100, now - (app.last || now)); app.last = now;
  const dt = ms / 1000; app.t += dt;
  if (app.quality.tick(ms)) { app.stage.applyQuality(); app.hud.resize(); }
  const w = app.world, st = app.stage, state = app.state;
  if (!w) return;
  const p = w.player;
  const run = state === 'play' || state === 'menu' || state === 'replay';
  const sdt = state === 'replay' ? dt * app.replaySpeed : dt;
  if (run) {
    app.acc += sdt;
    let n = 0;
    if (state === 'play' && p) { app.controls.apply(p); computeAim(w, p, app.rig); }
    const cap = state === 'replay' ? 24 : 6;
    while (app.acc >= DT && n < cap) { w.step(DT); app.acc -= DT; n++; }
    if (n === cap) app.acc = 0;
    if (state === 'replay') replayTick(w);
  }
  if (state === 'dock') dockFrame(dt);
  else {
    // camera
    if (state === 'play' && p) {
      updateChase(dt, w, p);
      app.rig.update(dt, p);
      st.fx.shake > 0 && (app.rig.shake = Math.max(app.rig.shake, st.fx.shake * 6), st.fx.shake = 0);
    } else if (state === 'menu') {
      let f = null, bd = 1e18;
      for (const s of w.ships) { if (!s.alive) continue; const d = Math.hypot(s.x, s.z); if (d < bd) { bd = d; f = s; } }
      if (f) { app.rig.orbit(dt, f.x, f.y + 20, f.z, 420 + 60 * Math.sin(app.t * 0.1), app.t * 0.12, 0.18); }
    }
    if (state === 'replay') replayCamera(dt, w, p);
    st.sync(w, run ? sdt : 0, state === 'menu' || state === 'replay' ? -1 : p ? p.team : -1);
    onEvents(w); w.events.length = 0;
  }
  if (state === 'play' && p) {
    app.audio.update(p, true); app.touch.sync(p);
    app.audio.setIntensity(combatIntensity(w, p));
    if (app.tut && app.tut.update(w, p)) { app.audio.ribbon(); app.ui.coach(app.tut); }
    if (w.result && !app.over) { app.over = true; app.endT = 0; }
    if (!w.result && !p.alive) { app.endT += dt; if (app.endT > 3.5 && w.mode.id === 'domination') { w.result = { winner: 1, reason: 'Your flagship was downed' }; app.over = true; app.endT = 0; } }
    if (app.over) {
      app.endT += dt;
      if (app.endT > 2.8) { finish(w); }
    }
  } else if (state !== 'play') app.audio.update(null, false);
  if (app.quality.fpsCap === 30 && (app.skip ^= 1) && state !== 'dock') { app.fpsMs = ms; return; }       // Battery saver: draw every other frame
  st.render();
  if (app.showFps) { app.fpsAcc = (app.fpsAcc || 0) * 0.9 + ms * 0.1; $('fps').textContent = `${Math.round(1000 / Math.max(1, app.fpsAcc))} fps · ${app.qualityName()} · ${app.stage.renderer.info.render.calls} draws`; }
  if (state === 'play' || state === 'pause') app.hud.draw({ world: w, t: app.t, dt: state === 'play' ? dt : 0, spy: app.rig.spy, rig: app.rig, proj: app.projFn, aim: app.aim, sel: app.controls.sel, touch: isTouch });
  else app.hud.ctx.clearRect(0, 0, app.hud.w, app.hud.h);
}

/* 0..1: how hot the fight is, for the music. */
function combatIntensity(w, p) {
  let near = 1e9;
  for (const e of w.ships) if (e.alive && e.team !== p.team && w.isSpotted(p.team, e)) near = Math.min(near, Math.hypot(e.x - p.x, e.z - p.z));
  let k = near < 3200 ? Math.max(0, 1 - near / 3200) : 0;
  if (w.boss && w.boss.alive) k = Math.max(k, 0.45 + 0.5 * (1 - w.boss.hp / w.boss.maxHp));
  if (w.mode.id === 'training') k = 0.12;
  return k;
}

function finish(w) {
  app.state = 'result'; app.controls.enabled = false; app.touch.show(false); app.ui.coach(null);
  if (document.pointerLockElement) document.exitPointerLock();
  app.rig.setSpy(false); if (app.chase) stopChase();
  const win = w.result.winner === (w.player ? w.player.team : 0);
  win ? app.audio.win() : app.audio.lose(); app.audio.setIntensity(0);
  const d = app.save.d;
  if (w.mode.id === 'training') {                                  // the first completed flight pays a small purse; nothing else is recorded
    const first = win && !d.tut;
    const reward = { sov: first ? 150 : 0, xp: first ? 60 : 0 };
    if (win) { d.tut = true; d.sov += reward.sov; d.xp += reward.xp; app.save.commit(); }
    app.ui.result(w, reward, { training: true, first });
    return;
  }
  const reward = w.reward(); app.save.award(reward, w);
  if (app.rec) { app.lastRec = app.rec.finish(w); app.rec = null; }
  let camp = null;
  if (app.mission) { const ev = evaluate(app.mission, w); const grant = app.save.completeMission(app.mission, ev.stars); camp = { m: app.mission, ev, grant }; }
  app.ui.result(w, reward, camp);
}

// ---------------- replay: the match is re-simulated from its recorded commands ----------------
app.startReplay = function () {
  const rec = app.lastRec; if (!rec) return;
  app.audio.start(); app.ui.hideAll(); app.stage.exitDock(); app.stage.worldGroup.visible = true;
  app.mission = null; app.tut = null;
  app.world = createMatch(rec.mode, JSON.parse(JSON.stringify(rec.opts)));
  app.world.autoClear = false; app.replay = new Replayer(rec).attach(app.world);
  const th = app.world.theater;
  app.stage.skin = rec.skin; app.stage.setTheater(th.id, th.storm ?? 0.3); app.audio.setScene(th.id);
  app.stage.setWorld(app.world);
  app.replayEnded = false; app.state = 'replay'; app.controls.enabled = false; app.touch.show(false); app.acc = 0; app.replaySpeed = 1; app.rpCam = 0; app.rpYaw = app.world.player.h + Math.PI * 0.8; app.rpPitch = 0.22; app.rpDist = 0;
  $('ribbons').innerHTML = ''; $('feed').innerHTML = ''; app.hud.msgs.length = 0;
  app.ui.replayBar(true);
};
function replayTick(w) {
  if (w.result && !app.replayEnded) { app.replayEnded = true; app.ui.replayBar(true, true); }
}
function replayCamera(dt, w, p) {
  const ships = w.ships; let f = p;
  if (app.rpCam === 1) { let bd = 1e18; f = null; for (const s of ships) { if (!s.alive || (p && s.team === p.team)) continue; const d = p ? Math.hypot(s.x - p.x, s.z - p.z) : 0; const k = s.cls === 'colossus' || s.cls === 'carrier' ? -1 : d; if (k < bd) { bd = k; f = s; } } f = f || p; }
  if (app.rpCam === 2) { app.rig.orbit(dt, 0, 420, 0, app.rpDist || 4200, app.rpYaw + app.t * 0.03, Math.max(0.3, app.rpPitch)); return; }
  if (!f) return;
  const L = CLASSES[f.cls].L;
  app.rig.orbit(dt, f.x, f.y + 20, f.z, app.rpDist || L * 3.2 + 260, app.rpYaw + app.t * 0.02, app.rpPitch);
}
app.exitReplay = function () { app.replayEnded = false; app.ui.replayBar(false); app.world.hook = null; app.replay = null; attract(); };
function replayKey(e) {
  if (e.key === 'Escape') app.exitReplay();
  else if (e.key === ' ') { app.replaySpeed = app.replaySpeed ? 0 : 1; app.ui.replayBar(true, app.replayEnded); e.preventDefault(); }
  else if (e.key === 'c') { app.rpCam = (app.rpCam + 1) % 3; app.rpDist = 0; app.ui.replayBar(true, app.replayEnded); }
  else if ('1234'.includes(e.key) && e.key.length === 1) { app.replaySpeed = [1, 2, 4, 8][+e.key - 1]; app.ui.replayBar(true, app.replayEnded); }
}

function dockFrame(dt) {
  const dk = app.dock, st = app.stage; if (!dk) return;
  app.t2 = (app.t2 || 0) + dt;
  dk.sim.h = app.dockYaw * 0 + Math.sin(app.t2 * 0.2) * 0.15;
  dk.sim.aim.x = Math.sin(dk.sim.h) * 2000; dk.sim.aim.z = Math.cos(dk.sim.h) * 2000;
  dk.view.update(dk.sim, app.t2, dt);
  dk.view.group.updateMatrixWorld(true);
  const lvB = app.save.d.up.boiler;
  for (const g of dk.view.glows) g.material.opacity = lvB ? 0.12 * lvB + 0.1 * Math.sin(app.t2 * 3) : 0;
  if (dk.target) { dk.target.getWorldPosition(app._v); dk.view.group.worldToLocal(app._v); dk.hl.position.copy(app._v); dk.hl.rotation.x = Math.PI / 2; dk.hl.rotation.z += dt; dk.hl.scale.setScalar(1 + 0.12 * Math.sin(app.t2 * 4)); }
  app.rig.orbit(dt, 0, 300 + CLASSES[dk.cls].H * 0.2 + 10, 0, app.dockDist, app.dockYaw, app.dockPitch);
  st.clouds.uniforms.uTime.value = st.sky.uniforms.uTime.value = app.t2; st.clouds.uniforms.uCam.value.copy(st.camera.position);
  st.soft.update(dt); st.add.update(dt);
}

boot();
