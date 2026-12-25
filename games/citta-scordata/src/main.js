/** Puts everything together: loading in stages, the frame, saves, menus. */
import { AFTER_HOUR } from './sim/after.js';
import { buildCity } from './data/city.js';
import { Sim } from './sim/sim.js';
import { Quests, migrate } from './sim/quests.js';
import { World } from './sim/world.js';
import { DT } from './data/rules.js';
import { OUTFITS } from './data/quests.js';
import { BARKS } from './data/story.js';
import { t, setLang, pick } from './data/text.js';
import { Engine } from './render/engine.js';
import { loadPack } from './render/pack.js';
import { View } from './render/view.js';
import { Audio } from './audio/audio.js';
import { Store } from './app/store.js';
import { Input } from './ui/input.js';
import { Hud } from './ui/hud.js';
import { Overlay } from './ui/overlay.js';
import { Screens } from './ui/screens.js';

const q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s), store = new Store(), opt = store.options();
if (q.has('q')) opt.quality = q.get('q'); if (q.has('lang')) opt.lang = q.get('lang'); opt.fixed = q.has('fixed'); setLang(opt.lang);
const audio = new Audio(opt), later = [], app = { opt, audio, sim: null, playing: false, device: () => input.device, yaw: () => input.yaw };
let eng, view, over, hud, input, screens, sim, world, layout, packs = {}, last = 0, acc = 0, saveT = 0, slowed = 0, padWas = {};
const wait = (ms = 0) => new Promise((f) => setTimeout(f, ms));
const FIRST = ['hero', 'city', 'people', 'lampionaia', 'lavandaia', 'spazzacamino', 'staffetta'], REST = ['crowd', 'strillona', 'serra', 'barberia', 'melma', 'imperiale', 'bordone', 'organo'];

const css = () => { const c = document.documentElement.classList; c.toggle('lefty', opt.left); c.toggle('bigui', opt.big); document.documentElement.lang = opt.lang; document.title = t('title'); };
const coat = () => { const k = sim?.quests.outfit || 'lavoro'; OUTFITS[k].pal.forEach((c, i) => view.actors.hero.skin.u.uPal.value[i].set(...c)); };
function fresh(o = {}) { layout.herbs.forEach((h) => { h.gone = false; }); const s = new Sim(layout, { world, difficulty: opt.difficulty, seed: 1 + Math.floor(Math.random() * 1e6), ...o }); new Quests(s); app.sim = sim = s; if (view) { view.sim = s; view.lampsDirty = true; view.shot = null; coat(); } return s; }
const save = (tell) => { if (!app.playing || !sim || sim.quests.locked) return; const ok = store.write(sim.quests.pack()); if (!ok && !app.warned) { app.warned = true; hud.feed(t('n.nosave'), 'bad'); } else if (tell) hud.feed(t('n.saved')); };
const check = (d) => { migrate(d); if (!d.at || !d.bag || !d.state) throw new Error('save'); return d; };

const TITLE = { at: [-20.3, 21.9, -12.1], look: [30, 22.5, 20], to: [-20.9, 22.3, -12.7], look2: [28, 23.5, 24], dur: 40, fov: 42 };
app.title = () => { app.playing = false; input.enabled = false; hud.show(false); document.exitPointerLock?.(); fresh({ hour: 19.1 }); Object.assign(sim.player, { x: -18.2, y: 19.6, z: -8.5, yaw: 0.95 }); view.shot = { ...TITLE }; audio.title = true; screens.title(!!store.read(check)); };
app.start = async (isNew) => {
  audio.wake(); let d = isNew ? null : store.read(check); fresh({ hour: 18.9 }); if (d) { try { sim.quests.load(d); opt.difficulty = sim.difficulty; } catch { d = null; store.bad = true; fresh({ hour: 18.9 }); } } if (!isNew && !d) hud.feed(t('n.badsave'));
  coat(); const p = sim.player, near = new Set(sim.machines.filter((m) => m.def.boss || Math.hypot(m.x - p.x, m.z - p.z) < 90).map((m) => m.kind)); if ([...near].some((k) => !packs[k])) { screens.loading(0.3); await Promise.all([...near].map(need)); }
  while (view.warm(p.x, p.z) < 1) await wait(); view.shot = null; audio.title = false; input.yaw = p.yaw; input.pitch = -0.08; app.playing = true; hud.label(); app.resume(); if (!d) sim.quests.begin(); fullscreen();
};
/** Phones on their side: the browser bars go away where the browser allows it. */
const fullscreen = () => { if (input.device !== 'touch' || matchMedia('(display-mode: standalone)').matches) return; document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then?.(() => globalThis.screen?.orientation?.lock?.('landscape')?.catch?.(() => {})).catch?.(() => {}); };
app.resume = () => { screens.close(); input.reset(); input.enabled = true; hud.show(true); last = performance.now(); view.shot = null; if (input.device === 'keys') { document.activeElement?.blur?.(); $('#view').requestPointerLock?.()?.catch?.(() => {}); } };
const pause = (tab) => { if (!app.playing || screens.open || sim.dialog) return; input.reset(); input.enabled = false; document.exitPointerLock?.(); audio.ui(); if (tab === 'wheel') screens.wheel(); else screens.book(tab || screens.last || 'map'); };
app.quit = () => { save(); app.title(); };
app.changed = (k) => { store.keep(opt); css(); if (k === 'music' || k === 'sound') audio.volumes(); if (k === 'quality') eng.setQuality(opt.quality); if (k === 'lang') { hud.label(); goalLine(); } if (k === 'difficulty' && app.playing) sim.difficulty = opt.difficulty; if (k === 'outfit') coat(); if (k === 'left' || k === 'big') hud.label(); $('#fps').hidden = !opt.fps; };
app.later = () => { sim.quests.flags.later = true; app.resume(); }; app.revive = () => { sim.revive(); input.yaw = sim.player.yaw; app.resume(); };
app.after = () => { const d = sim.quests.pack(); fresh(); sim.quests.load(d); coat(); goalLine(); sim.quests.warp('organo_exit'); sim.clock = AFTER_HOUR[sim.city] / 24 * 1500; view.lampsDirty = true; sim.updateSky(); input.yaw = Math.PI; app.resume(); save(true); };

const goalLine = () => { const g = sim?.quests.goal(); $('#goal').innerHTML = ''; if (!g) return; const b = document.createElement('b'), s = document.createElement('span'); b.textContent = t('q.' + g.id); s.textContent = screens.goalText(g); $('#goal').append(b, s); $('#goal').classList.remove('pop'); void $('#goal').offsetWidth; $('#goal').classList.add('pop'); };
/** Four views of the city, one for each line of the ending. What was decided can be seen in the lamps. */
const SHOTS = [{ at: [-20.3, 21.9, -12.1], look: [34, 22, 20], to: [-23, 23.4, -14.5], dur: 26, fov: 44 }, { at: [0, 3, -62], look: [6, 14, 60], to: [0, 5.5, -48], dur: 26, fov: 50 }, { at: [26, 25, 120], look: [2, 14, 194], to: [18, 27, 128], dur: 26, fov: 48 }, { at: [6, 24, -60], look: [50, 16, 60], to: [2, 29, -66], dur: 30, fov: 44 }];
function curtain(which) { const S = sim; S.quests.warp('organo_exit'); S.clock = 17.2 / 24 * 1500; save(); /* whatever happens to the phone now, the story is told */ S.quests.locked = true; Object.assign(S.player, { x: -18.2, y: 19.6, z: -8.5, yaw: 0.95, fallY: 19.6 }); S.clock = (which === 'silenzio' ? 17.9 : 6.5) / 24 * 1500; const K = { la: [0.08, 0], silenzio: [0.55, 0], accordo: [0.15, 0] }[which]; [S.fog, S.rain] = K; Object.assign(S.quests.sky, { t: 400, fog: K[0], rain: 0 }); for (const l of S.lamps) l.lit = !l.broken && which !== 'silenzio'; if (which === 'silenzio') for (const m of S.machines) Object.assign(m, { state: 'stall', held: true, gauge: 0, t: 0 }); S.updateSky(); view.lampsDirty = true; view.shot = { ...SHOTS[0] }; }
app.line = (i) => { view.shot = { ...SHOTS[i % 4] }; };
const names = () => { const T = input.device === 'touch', P = input.device === 'pad', i = (k) => (T ? `«${t('btn.' + k)}»` : ''); return { big: T ? t('k.big') : i('fire') || (P ? 'RT' : t('k.mouse')), stick: T ? t('k.stick') : P ? t('k.lstick') : 'WASD', look: T ? t('k.look') : P ? t('k.rstick') : 'mouse', listen: i('listen') || (P ? 'LB' : 'Q'), fire: i('fire') || (P ? 'RT' : 'click'), dodge: i('dodge') || (P ? 'B' : 'Space'), tool: i('tool') || (P ? 'RB' : 'X/Tab'), act: T ? `«${t('act.strike')}»` : P ? 'A' : 'E', heal: i('heal') || (P ? '↑' : 'H') }; };
const msg = $('#msg'), queue = []; let msgT = 0;
function note(k, text, who) {
  text = text[0].toUpperCase() + text.slice(1); const n = { k, text, who }; if (k === 'tip') { for (let i = queue.length; i--;) if (queue[i].k === 'tip') queue.splice(i, 1); if (!msg.hidden && msg.className === 'tip') msgT = 0.01; } // an old lesson is no use any more
  queue.push(n); if (queue.length > 2) queue.shift();
}
/** The lesson stays on screen until it is learnt; a correction takes its place for a moment. */
let stick = null; const VOICES = ['●', '◆', '▲'];
function card(text, k) { msg.hidden = false; msg.className = k; msg.textContent = text[0].toUpperCase() + text.slice(1); }
function messages(dt) { if (sim.dialog || hud.bannerOn) return; // one thing to read at a time
  if (stick && sim.quests.stepOf('m1')?.k !== 'lesson') { stick = null; document.body.classList.remove('teach'); msg.hidden = true; msgT = 0; } if (stick) { queue.length = 0; if (stick.miss > 0 && (stick.miss -= dt) > 0) return; if (msg.hidden || stick.shown !== stick.text) { stick.shown = stick.text; card(stick.text, 'tip lesson'); } return; } if (msgT > 0) { msgT -= dt; if (msgT > 0) return; msg.hidden = true; } const n = queue.shift(); if (!n) return; msg.hidden = false; msg.className = n.k; msg.innerHTML = ''; if (n.who) { const b = document.createElement('b'); b.textContent = n.who; msg.append(b); } msg.append(document.createTextNode(n.text)); msgT = Math.max(3.4, 1.4 + n.text.length * 0.058); }
const seen = new Set(), tipOnce = (k) => { if (seen.has(k) || sim.quests.flags['tip.' + k]) return; seen.add(k); sim.quests.flags['tip.' + k] = true; note('tip', t('tip.' + k, names())); };

function news(e) {
  const S = sim, Q = S.quests; switch (e.t) {
    case 'gain': hud.gain(e.k, e.n); break; case 'goal': goalLine(); break; case 'tip': note('tip', t('tip.' + e.k, names())); break; case 'bark': note('bark', pick(BARKS[e.k]), t('who.colombe')); break;
    case 'lesson': document.body.classList.toggle('teach', e.i < 3); stick = { text: t('lesson.' + e.i, names()), miss: 0 }; break; case 'lessonMiss': if (stick) { stick.miss = 2.2; stick.shown = null; card(t('lesson.' + e.k, { v: VOICES[e.v] }), 'tip miss'); } break;
    case 'say': input.reset(); document.exitPointerLock?.(); msg.hidden = true; msgT = 0; screens.line(); break; case 'sayNext': screens.line(); break; case 'sayEnd': screens.line(); input.reset(); if (input.device === 'keys' && !screens.open) $('#view').requestPointerLock?.()?.catch?.(() => {}); break;
    case 'quest': hud.banner(t(e.k === 'done' ? 'n.done' : 'n.quest'), t('q.' + e.id), e.k === 'done' ? `+${e.xp} xp · +${e.coins} ${t('coins')}` : ''); goalLine(); break; case 'level': hud.feed(t('n.level', { n: e.n }), 'good'); break; case 'contract': hud.feed(t('n.contract', { n: e.coins }), 'good'); break; case 'contractStep': hud.feed(t('n.step', e)); break;
    case 'learn': if (e.full) hud.feed(`${t('m.' + e.kind)}: ${t('n.learn')}`, 'good'); break; case 'got': hud.feed(t('n.' + e.k), 'good'); if (e.k === 'outfit') coat(); break; case 'tuned': hud.feed(t('n.tuned', { k: t('m.' + e.kind) }), 'good'); break; case 'ear': if (e.fresh) hud.feed(t('n.ear'), 'good'); setTimeout(() => app.playing && !screens.open && !S.dialog && pause('map'), 700); break;
    case 'empty': hud.feed(t('n.empty')); break; case 'lineFar': hud.feed(t('n.far')); break; case 'camp': setTimeout(() => pause('workshop'), 250); break; case 'save': saveT = 0.4; break; case 'warp': $('#fade').classList.add('on'); break; case 'warped': case 'rested': $('#fade').classList.add('on'); setTimeout(() => $('#fade').classList.remove('on'), 420); if (e.yaw !== undefined) input.yaw = e.yaw; view.lampsDirty = true; break;
    case 'picked': view.lampsDirty = true; break; case 'break': tipOnce('pipe'); break; case 'vent': break; case 'hurt': if (S.player.hp < S.player.hpMax * 0.4 && S.ammo.tisana > 0) tipOnce('down'); break; case 'cloud': if (S.combat <= 0 && Math.hypot(e.x - S.player.x, e.z - S.player.z) < 6) tipOnce('steam'); break;
    case 'down': input.enabled = false; setTimeout(() => { if (S === sim && S.player.state === 'down') { document.exitPointerLock?.(); screens.down(); } }, 1500); break;
    case 'ending': input.enabled = false; document.exitPointerLock?.(); screens.ending(e.n, e.of); break; case 'finale': curtain(e.which); screens.finale(e.which); break; case 'bossStart': hud.boss(e.kind); break; case 'bossDown': case 'revive': hud.boss(null); break; case 'dazzle': $('#dazzle').animate([{ opacity: opt.calmFlash ? 0.35 : 0.85 }, { opacity: 0 }], { duration: 900, easing: 'ease-out' }); break;
  }
}
const ONCE = ['dodge', 'act', 'act2', 'melee', 'crouch', 'listen', 'heal', 'tool', 'essence', 'cancel'], TOOLS = ['cannetta', 'mantice', 'argano', 'carillon'], ESS = ['gelo', 'olio', 'brace', 'scintilla'];

function step(dt) {
  const live = app.playing && (!screens.open || screens.page === 'wheel'), speed = screens.page === 'wheel' ? 0.12 : 1; if (screens.open && !['title', 'wheel', 'fin'].includes(screens.page)) { acc = 0; padMenu(); return; } if (sim.dialog || screens.open) padMenu();
  const inp = live && !screens.open && !sim.dialog ? input.read(sim, dt) : {}; if (inp.pause) { pause(); return; } if (inp.map) { pause('map'); return; } if (inp.wheel) { pause('wheel'); return; }
  if (inp.cycle) inp.tool = TOOLS[(TOOLS.indexOf(sim.player.tool) + 1) % 4]; if (inp.cycleEss) inp.essence = ESS[(ESS.indexOf(sim.player.essence) + 1) % 4]; delete inp.cycle; delete inp.cycleEss;
  acc = Math.min(acc + dt * speed, 0.1); let first = true; while (acc >= DT) { sim.step(inp); acc -= DT; if (first) { first = false; for (const k of ONCE) delete inp[k]; } } if (first && !sim.dialog) for (const k of ONCE) if (inp[k]) input.taps[k] = inp[k];
}
function padMenu() { const g = navigator.getGamepads?.().find?.((p) => p && p.connected); if (!g) return; const b = (i) => !!g.buttons[i]?.pressed, y = g.axes[1] || 0, x = g.axes[0] || 0, now = { up: b(12) || y < -0.6, down: b(13) || y > 0.6, left: b(14) || x < -0.6, right: b(15) || x > 0.6, ok: b(0), back: b(1) || b(9), l: b(4), r: b(5) }, hit = {}; let any = false; for (const k in now) if (now[k] && !padWas[k]) any = hit[k] = true; padWas = now; if (any) { input.device = 'pad'; input.was = { act: true, dodge: true, pause: true }; screens.pad(hit); } }

function frame(now) {
  requestAnimationFrame(frame); const ms = now - last; if (document.hidden || eng.lost) { last = now; return; } last = now; const dt = Math.min(ms / 1000, 0.1);
  const heavy = eng.adapt(ms); if (heavy && ++slowed > 3 && opt.quality !== 'bassa' && !opt.fixed) { slowed = 0; opt.quality = opt.quality === 'alta' ? 'media' : 'bassa'; eng.setQuality(opt.quality); } else if (!heavy && eng.ms < 20) slowed = 0;
  try { step(dt); } catch (e) { if (!app.err) { app.err = e; console.error(e); } }
  for (const e of sim.drain()) { over.event(e, sim); view.event(e); audio.event(e, sim); if (app.playing) news(e); }
  const menu = screens.open && !['title', 'wheel', 'fin'].includes(screens.page); if (!menu || (app.lazy = (app.lazy || 0) + 1) % 6 === 0 || screens.page === 'ending') { view.frame(input, menu ? 0 : dt); over.draw(sim, eng.cam, dt, { yaw: input.yaw, hidden: !app.playing || screens.open || !!sim.dialog, goal: app.playing ? goals() : null, calm: opt.calmFlash }); }
  if (app.playing && !menu) { hud.update(sim, input.device); messages(dt); if (saveT > 0 && (saveT -= dt) <= 0) save(); if ((app.auto = (app.auto || 0) + dt) > 45 && sim.combat <= 0) { app.auto = 0; save(); } } else if (!app.playing) msg.hidden = true;
  audio.frame(sim, input.yaw, dt, menu); if (opt.fps && (app.ft = (app.ft || 0) + 1) % 20 === 0) $('#fps').textContent = `${Math.round(1000 / eng.ms)} · ${Math.round(eng.scale * 100)}% · ${opt.quality}`;
}
let gT = 0, gL = null; const goals = () => { if (performance.now() - gT > 250) { gT = performance.now(); gL = sim.quests.places(); } return gL; };
const need = (k) => (packs[k] ? Promise.resolve() : (later[k] ??= loadPack(`models/${k}.csp`).then((p) => { packs[k] = p; }).catch((e) => { delete later[k]; throw e; })));

async function boot() {
  css(); input = new Input(document, $('#view'), opt); document.body.dataset.dev = input.device; screens = new Screens(app); screens.loading(0.02);
  const hello = () => audio.wake(); for (const k of ['pointerup', 'touchend', 'keydown', 'click']) addEventListener(k, hello, { passive: true });
  try { eng = new Engine($('#view'), opt); } catch (e) { console.error(e); screens.fail('n.gl'); return; }
  let n = 0; try { await Promise.all(FIRST.map((k) => need(k).then(() => screens.loading(0.05 + 0.75 * ++n / FIRST.length)))); } catch (e) { console.error(e); screens.fail('n.load'); return; }
  layout = buildCity(); world = new World(layout); world.buildNav(); app.layout = layout; hud = new Hud(opt); over = new Overlay($('#over')); fresh({ hour: 19.1 }); view = new View(eng, sim, packs, opt); $('#fps').hidden = !opt.fps;
  const resize = () => { eng.resize(); over.resize(); if (screens.page === 'book' && screens.tab === 'map') screens.drawMap(); }; addEventListener('resize', resize); resize();
  for (let k = 0; (k = view.warm(-13, -20)) < 1;) { screens.loading(0.8 + 0.2 * k); await wait(); }
  document.addEventListener('visibilitychange', () => { audio.sleep(document.hidden); if (document.hidden && app.playing) { save(); if (sim.combat > 0 || !screens.open) pause(); } last = performance.now(); }); addEventListener('pagehide', () => save());
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && app.playing && input.device === 'keys' && !screens.open && !sim.dialog && input.enabled && input.locked) pause(); input.locked = !!document.pointerLockElement; });
  app.title(); last = performance.now(); requestAnimationFrame(frame); dev(); Object.assign(globalThis, { __cs: { app, get sim() { return sim; }, eng, input, layout, over, view, screens, hud, audio, opt, store, packs, ready: true } });
  for (const k of REST) await need(k).catch(() => {});
  globalThis.__cs.all = REST.every((k) => packs[k]);
  if ('serviceWorker' in navigator && !q.has('nosw')) navigator.serviceWorker.register('sw.js').then((r) => { const had = !!navigator.serviceWorker.controller; r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'activated' || w.state === 'installed') hud.feed(t(had ? 'n.update' : 'n.offline')); }); }); }).catch(() => {});
}
/** Shortcuts for tests and screenshots: ?at=x,z&y=&h=&yaw= jumps straight into the street; ?m=m4 begins a mission. */
function dev() { if (!q.has('at') && !q.has('m')) return; app.warned = true; fresh({ hour: +(q.get('h') || 20.8) }); sim.quests.locked = true; const p = sim.player; if (q.has('m')) { for (const m of ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10']) { if (m === q.get('m')) break; sim.quests.state[m] = { i: 99, done: true }; } sim.quests.start(q.get('m')); } if (q.has('at')) { const [x, z] = q.get('at').split(',').map(Number); Object.assign(p, { x, z, y: +(q.get('y') || 0), yaw: +(q.get('yaw') || 0) }); p.fallY = p.y; } input.yaw = p.yaw; app.playing = true; audio.title = false; hud.label(); goalLine(); app.resume(); }
boot();
