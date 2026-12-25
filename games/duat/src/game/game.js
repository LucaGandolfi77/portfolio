/* The game on the screen: runs the journey in fixed steps and turns what happens into pictures,
   sound and words. All rules live in src/sim; nothing here decides anything. */
import * as T from '../../vendor/three.js';
import { createJourney } from '../sim/journey.js';
import { newState, loadGame, saveGame, clearGame, loadSecrets, saveSecrets } from '../sim/save.js';
import { createRng } from '../sim/rng.js';
import { translator, withText, pickLang } from '../sim/text.js';
import { createGovernor, startLevel, LEVELS } from '../sim/quality.js';
import { buildZones } from '../world/index.js';
import { floorAt, depthAt } from '../sim/world.js';
import { createLibrary } from '../gfx/models.js';
import { loadAtlas } from '../gfx/materials.js';
import { createStage } from '../gfx/stage.js';
import { forgetEnv } from '../gfx/sky.js';
import { createFx, glowSprite } from '../engine/fx.js';
import { createPost } from '../engine/post.js';
import { createActors } from './actors.js';
import { createCamera } from './camera.js';
import { createControls } from './controls.js';
import { createWeighing } from './weighing.js';
import { castOf } from './cast.js';
import { loadSettings, saveSettings } from './settings.js';
import { createHud } from '../ui/hud.js';
import { createPanels } from '../ui/panels.js';
import { $ } from '../ui/dom.js';

const STEP = 1 / 60;
export async function createGame({ base, canvas, storage, audio, progress }) {
  const settings = loadSettings(storage), { zones, brazierZone, order } = buildZones();
  const json = async p => { const r = await fetch(base + p); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); };
  const lang = pickLang(settings.lang, navigator.language), [world, text] = await Promise.all([json('data/world.json'), json(`data/text/${lang}.json`)]);
  const G = { lang, zones, brazierZone, order, settings, audio, J: null, W: withText(world, text), saved: loadGame(storage), t: null, lastBrazier: null };
  G.t = translator(G.W);

  /* ------------------------------------------------------------- pictures */
  const mobile = matchMedia('(pointer: coarse)').matches, dpr = () => devicePixelRatio || 1;
  let gov = createGovernor(startLevel(settings.quality, { mobile, dpr: dpr() }), { auto: settings.quality === 'auto' });
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.outputColorSpace = T.SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene(), lib = createLibrary(base), view = createCamera(settings), cam = view.cam;
  scene.add(cam);
  const post = createPost(renderer, scene, cam), fx = createFx(scene);
  progress(0.05);
  let doneN = 0; const part = p => p.then(v => { progress(0.05 + 0.85 * ++doneN / 5); return v; });
  await Promise.all([part(loadAtlas(base, mobile ? 512 : 512)), part(lib.loadProps()), part(lib.creature('hero')), part(lib.creature('behemoth')), part(lib.creature('jackal'))]);
  const stage = createStage({ renderer, scene, lib, quality: gov.settings }), actors = createActors({ scene, lib, stage });
  const dropGlow = glowSprite(0xffd060, 2.2, 0); scene.add(dropGlow);

  function size() { const q = gov.settings, w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(dpr(), q.ratio)); renderer.setSize(w, h, false); view.resize(w / h, stage.s?.far); }
  function applyQuality(q) { post.setLevel(q.post, q.msaa); stage.setQuality(q); size(); }
  addEventListener('resize', size); addEventListener('orientationchange', () => setTimeout(size, 250));

  /* ------------------------------------------------------------- words, buttons */
  const hud = createHud({ t: (...a) => G.t(...a), onPrompt: () => { audio.unlock(); use(); } }), panels = createPanels({ G });
  const input = createControls({ canvas, touchRoot: $('touch'), settings, on });
  let mode = 'title', paused = false, busy = false, acc = 0, stop = 0, slow = 0, weighing = null, steps = 0, stepLen = 0, last = { x: 0, z: 0 }, mood = 0, moodT = 0, time = 0;

  function labels() { document.documentElement.lang = G.lang; for (const b of document.querySelectorAll('[data-label]')) { const s = G.t(b.dataset.label); b.setAttribute('aria-label', s); b.title = s; } $('hull-label').textContent = G.t('hud.hull'); }
  G.setLang = async l => {
    const tx = await json(`data/text/${l}.json`), W2 = withText(world, tx);
    settings.lang = G.lang = l; saveSettings(storage, settings);
    /* keep the same object: the journey holds a reference to it */
    for (const k of Object.keys(G.W)) delete G.W[k]; Object.assign(G.W, W2);
    G.t = translator(G.W); for (const [k, v] of Object.entries(G.W.enemies)) v.id = k; labels(); hud.reset();
    if (G.J) for (const e of G.J.enemies) if (G.W.enemies[e.kind]) e.def = { ...e.def, name: G.W.enemies[e.kind].name };
  };
  G.applySettings = () => {
    saveSettings(storage, settings); audio.volumes(settings.music, settings.sfx);
    const s = document.documentElement.style; s.setProperty('--btn', settings.size); s.setProperty('--btn-up', settings.pos); s.setProperty('--btn-op', settings.opacity); s.setProperty('--text', settings.text);
    document.body.classList.toggle('left', settings.left); document.body.classList.toggle('contrast', settings.contrast); $('fps').hidden = !settings.fps;
    if (G.qPref !== settings.quality) { G.qPref = settings.quality; gov = createGovernor(startLevel(settings.quality, { mobile, dpr: dpr() }), { auto: settings.quality === 'auto' }); applyQuality(gov.settings); }
  };

  /* ------------------------------------------------------------- journeys */
  let warnedSave = false;
  const save = (st, sec) => { if (mode === 'title') return; const ok = saveGame(storage, st); saveSecrets(storage, sec); if (!ok && !warnedSave) { warnedSave = true; hud.toast(G.t('toast.saveFail'), true); } };
  function journey(state) { return createJourney({ W: G.W, state, secrets: loadSecrets(storage), rng: createRng((Math.random() * 2 ** 31) | 0), zones, brazierZone, settings, save }); }
  G.newGame = async d => { clearGame(storage); const s = newState(); s.difficulty = d; await start(journey(s), J => J.load('shore')); };
  G.play = async saved => { const s = structuredClone(saved); if (s.flags.migrated) s.flags.migrated_seen = true; if (!zones[s.zone]) s.zone = 'shore'; await start(journey(s), J => J.load(s.zone, s.flags[`lit_${s.brazier}`] && brazierZone[s.brazier] === s.zone ? s.brazier : null)); };
  /* one change of place at a time: a second one waits for the first, or a frame could draw one hour with another's rules */
  let line = Promise.resolve();
  const inTurn = fn => (line = line.then(fn, fn));
  const start = (J, load) => inTurn(() => begin(J, load));
  async function begin(J, load) {
    if (!await ready(J.state.zone, () => start(J, load))) return;
    G.J = J; J.viewYaw = 0; mode = 'play'; panels.hideAll(); load(J); await enter(); J.persist();
  }
  /* run something that moves you elsewhere: first fetch what that hour needs, behind a curtain */
  G.go = (fn, zone) => (busy ? undefined : inTurn(async () => { panels.hideAll(); if (!await ready(zone, () => G.go(fn, zone))) return; fn(); await enter(); }));
  async function ready(zone, retry) {
    busy = true; curtain(true, G.t('title.loadingZone', { h: zones[zone].hour }));
    try { await Promise.all(castOf(zones[zone], G.W.enemies).map(n => lib.creature(n))); busy = false; return true; } catch (e) { console.error(e); busy = false; curtain(false); panels.failed(retry); return false; }
  }
  function curtain(on, msg = '') { const c = $('curtain'); c.classList.toggle('on', on); $('curtain-text').textContent = msg; }
  const nextFrame = () => new Promise(r => setTimeout(r, 30));
  async function enter() {
    const J = G.J; busy = true; curtain(true); await nextFrame();
    J.ev.length = 0; weighing?.dispose(); weighing = null;
    stage.build(J.zone, J); actors.load(J); view.snap(J.p); size();
    renderer.toneMappingExposure = stage.s.L.exposure; post.setGlow(...(stage.s.L.glow || [])); last = { x: J.p.x, z: J.p.z };
    hud.reset(); acc = 0; stop = slow = 0; mood = 0;
    actors.update(J, 0.016, J.p, settings.view); view.update(0.016, J, { x: 0, y: 0, lx: 0, ly: 0 }, settings.view); stage.update(0.016, J, cam, J.p);
    try { await renderer.compileAsync(scene, cam); } catch { /* compiles on first use instead */ }
    render();
    audio.track(J.zone.music); audio.mood(0); audio.wind(0);
    paused = false; busy = false; curtain(false);
    hud.card(G.W.zones[J.zone.id].card || G.W.zones[J.zone.id].name, G.t('hour', { h: J.zone.hour }));
    J.setFlag(`seen_${J.zone.id}`); show();
    /* the next hour, quietly, while you walk through this one */
    const nx = J.zone.exits[0]?.to; if (nx && zones[nx]) setTimeout(() => { for (const n of castOf(zones[nx], G.W.enemies)) lib.creature(n).catch(() => {}); }, 6000);
  }
  G.toTitle = () => inTurn(async () => { G.J?.persist(); mode = 'title'; G.J = null; G.saved = loadGame(storage); await backdrop(); panels.title(); show(); });
  async function backdrop() {
    const J = createJourney({ W: G.W, state: newState(), secrets: loadSecrets(storage), rng: createRng(5), zones, brazierZone, settings, save() {} });
    J.load('shore'); J.npcs = []; J.enemies = []; J.ev.length = 0; J.p.x = -1.6; J.p.z = 20; J.p.yaw = 0.2; J.state.flags.lit_b1 = true; G.back = J;
    stage.build(J.zone, J); actors.load(J); renderer.toneMappingExposure = stage.s.L.exposure; post.setGlow(...(stage.s.L.glow || [])); size(); hud.reset(); $('hud').hidden = true; audio.track('title'); audio.mood(0);
    await nextFrame();
  }

  /* ------------------------------------------------------------- intentions */
  function use() { const J = G.J; if (J && !J.ui && J.interact()) audio.sfx.ui(); drain(); show(); }
  G.ui = () => { drain(); show(); };
  G.resume = () => { paused = false; panels.hideAll(); show(); input.capture(); };
  function show() {
    const J = G.J, playing = mode === 'play' && J && !busy, talk = playing && (J.ui || paused || J.mode === 'weighing' || J.mode === 'ending');
    if (playing && !paused) panels.show();
    input.enable(!!playing && !talk); document.body.classList.toggle('playing', !!playing && !talk); $('hud').hidden = !playing || J.mode === 'weighing' || J.mode === 'ending';
  }
  function on(a, e) {
    const J = G.J; audio.unlock();
    if (a === 'device') return;
    if (a === 'back') { if (paused || panels.open) { e?.preventDefault?.(); panels.back(); } return; }
    if (a === 'padmenu') { if (e === 1 || e === 9) panels.back(); else { const L = [...document.querySelectorAll('.screen:not([hidden]) button:not([disabled]), #dialogue:not([hidden]) button')], i = L.indexOf(document.activeElement); if (e === 0) (L[i] || L[0])?.click(); if (e === 13) L[(i + 1) % L.length]?.focus(); if (e === 12) L[(i - 1 + L.length) % L.length]?.focus(); } return; }
    if (!J || busy || mode !== 'play') return;
    if (a === 'pause' || a === 'unlocked') { if (!J.ui && J.mode === 'play' && !paused) { paused = true; J.persist(); panels.pause(); show(); } return; }
    if (paused || J.ui) return;
    if (weighing) { if (a === 'use' || a === 'light' || a === 'tap') weighing.skip(); return; }
    if (a === 'use') return use();
    if (a === 'lock') { J.lock(!!J.p.lock && J.targets().filter(q => q.aggro).length > 1 && false); audio.sfx.ui(); return; }
    if (a === 'view') { settings.view = settings.view === 'first' ? 'third' : 'first'; saveSettings(storage, settings); return; }
    if (a === 'tap') { const b = pickAt(e); if (b) { J.p.lock = J.p.lock === b ? null : b; audio.sfx.ui(); } return; }
    J.act(a);
  }
  const pv = new T.Vector3();
  function pickAt({ x, y }) { let b = null, m = 70; for (const e of G.J.targets()) { if (e.submerged || Math.hypot(e.x - G.J.p.x, e.z - G.J.p.z) > 24) continue; pv.set(e.x, e.y + actors.height(e) * 0.5, e.z).project(cam); if (pv.z > 1) continue; const d = Math.hypot((pv.x * 0.5 + 0.5) * innerWidth - x, (-pv.y * 0.5 + 0.5) * innerHeight - y); if (d < m) { m = d; b = e; } } return b; }
  const buzz = ms => { if (settings.haptic && input.st.touch) navigator.vibrate?.(ms); };
  const screen = (k, s = 0.4) => { if (settings.flash && k !== 'hurt') return; const f = $('flash'); f.className = ''; void f.offsetWidth; f.className = k; f.style.setProperty('--fl', `${s}s`); };

  /* ------------------------------------------------------------- events */
  const strong = a => a && (a.unparryable || ['charge', 'slam', 'pulse', 'beam', 'sweep'].includes(a.kind));
  const tone = k => ({ isfet: 0xff5a2a, fire_arrow: 0xff7a2a, arrow: 0xffe8c0, venom: 0x8aff6a }[k] || 0xffd070);
  function side(p) { return p.combo % 2 ? -1 : 1; }
  const E = {
    toast: (x, J) => hud.toast(G.t(`toast.${x.key}`, x.vars), x.long), spawn(x) { if (x.sudden && !x.target.def.object) { fx.dust(x.target.x, x.target.y, x.target.z, 8, 1.4); fx.ring(x.target.x, x.target.y, x.target.z, 1.6, 0xffa050, 0.5); audio.sfx.smoke(x.target); } },
    pickup(x, J) { audio.sfx.pickup(); const p = J.p; fx.flash(x.x ?? p.x, p.y + 0.8, x.z ?? p.z, 0xffe090, 2.6, 0.6); fx.spray(x.x ?? p.x, p.y + 0.6, x.z ?? p.z, 12, 3); }, sistrum: () => audio.sfx.sistrum(),
    'serpent-fire'(x, J) { audio.sfx.fire(); fx.flash(J.p.x, J.p.y + 1, J.p.z, 0xff7a30, 6, 0.7); stage.burst(J.p.x, J.p.y + 2, J.p.z, 0xff7030, 60, 0.7); screen('burn'); view.shake(0.6); },
    roar(x) { audio.sfx.roar(x.target, x.target?.radius > 1.2 ? 0.8 : 1.2); view.shake(0.45); }, card: x => hud.card(x.text, '', x.boss ? 2.2 : 3.5), brazier(x) { audio.sfx.brazier(); fx.flash(x.b.x, (x.b.y || 0) + 1.6, x.b.z, 0xffc860, x.first ? 9 : 5, 0.9); stage.burst(x.b.x, (x.b.y || 0) + 2, x.b.z, 0xffb050, 80, 1); if (x.first) { screen('gold', 0.8); fx.ring(x.b.x, x.b.y || 0, x.b.z, 9, 0xffd070, 1.1); } },
    levelup(x, J) { fx.flash(J.p.x, J.p.y + 1, J.p.z, 0xffe8a0, 4, 0.6); }, gear: () => audio.sfx.block(null), fanfare() { audio.sfx.fanfare(); audio.duck(2); screen('gold', 0.7); }, motes(x, J) { fx.kaMotes(x.target.x, x.target.y + 1, x.target.z, Math.min(16, 4 + x.target.def.ka / 40), J.p); },
    cleared: () => audio.sfx.sistrum(0.2), 'boss-down'(x) { audio.sfx.fanfare(); audio.duck(3); screen('gold', 1.2); slow = settings.motion ? 1.6 : 0; stop = 0.16; for (let i = 0; i < 5; i++) fx.flash(x.target.x + (Math.random() - 0.5) * 2, x.target.y + 0.8 + Math.random() * 1.6, x.target.z + (Math.random() - 0.5) * 2, 0xffd880, 5, 1.2); stage.burst(x.target.x, x.target.y + 2, x.target.z, 0xffd080, 120, 1.6); view.shake(0.9); },
    altar(x) { audio.sfx.solved(); fx.flash(x.a.x, (x.a.y || 0) + 1.4, x.a.z, 0xfff4d0, 5, 1); fx.ring(x.a.x, x.a.y || 0, x.a.z, 4, 0xfff0c0, 0.9); },
    weighing(x, J) { input.enable(false); hud.reset(); weighing = createWeighing({ scene, cam, audio, stage, zone: J.zone, verdict: x.verdict, fx, onDone: () => { J.afterWeighing(); G.ui(); } }); audio.mood(0); show(); }, ending(x, J) { audio.mood(0); audio.duck(1); if (x.outcome !== 'devoured') { audio.sfx.fanfare(); screen('gold', 1.6); } void J; },
    mock: x => hud.toast(`${G.W.npcs.behemoth.name}: ${x.text}`, true, 'cat'), fall(x, J) { screen('dark', 0.6); (x.how === 'water' ? audio.sfx.splash : audio.sfx.whoosh)(null); view.snap(J.p); view.shake(0.4); }, gate(x) { const g = G.J.zone.gates.find(q => q.id === x.id); audio.sfx.gate(g); if (Math.hypot(g.x - G.J.p.x, g.z - G.J.p.z) < 25) view.shake(0.25); },
    'no-lock': () => hud.toast(G.t('toast.noLock')), ritual() { screen('gold', 1.4); audio.sfx.fanfare(); }, gust(x) { if (x.phase === 'warn') { audio.sfx.whoosh(null); hud.toast(G.t('toast.storm'), false, 'warn'); } }, blinded(x) { fx.dust(x.target.x, x.target.y, x.target.z, 6, 1.2); fx.flash(x.target.x, x.target.y + 1.8, x.target.z, 0xffe0a0, 1.6, 0.6); },
    'deck-go': () => audio.sfx.water(null), 'deck-stop'() { audio.sfx.stone(null); view.shake(0.2); }, boarded() { hud.toast(G.t('toast.boarded'), false, 'warn'); audio.sfx.splash(null); view.shake(0.3); }, reeds() { audio.sfx.step('grass', 4); }, lamp(x) { audio.sfx.lamp(); fx.flash(x.x, x.y + 1.5, x.z, 0xb0e0ff, 3, 0.7); }, 'lamps-out'(x) { audio.sfx.fail(); hud.toast(G.t(x.wrong ? 'toast.wrong' : 'toast.lampsOut')); },
    solved() { audio.sfx.solved(); hud.toast(G.t('toast.solved'), true); screen('gold', 0.8); }, sluice(x) { audio.sfx.water(null); audio.sfx.stone(null); void x; }, sinking() { hud.toast(G.t('toast.sinking'), false, 'warn'); }, moulded(x) { audio.sfx.stone(x); fx.dust(x.x, x.target.y, x.z, 8, 1.2); }, crystal(x) { audio.sfx.lamp(); fx.flash(x.x, (x.m.y || 0) + 1.3, x.z, 0xffe8a0, 4, 0.8); }, mirror: x => audio.sfx.stone(x), stuck(x) { audio.sfx.hull(x); hud.toast(G.t('toast.stuck')); }, push(x) { audio.sfx.stone(x); view.shake(0.12); },
    defend() { hud.toast(G.t('toast.defend'), true, 'warn'); audio.sfx.roar(null, 1.3); }, wave: () => audio.sfx.roar(null, 1.5), hull(x) { audio.sfx.hull(x.m); x.m.shake = 0.4; }, 'hull-lost'() { hud.toast(G.t('toast.hullLost'), true); screen('dark', 0.8); },
    /* blows */
    hit(x, J) {
      const e = x.target, big = x.how === 'heavy' || x.how === 'riposte', y = e.y + Math.min(1.9, actors.height(e) * 0.55), a = Math.atan2(J.p.x - e.x, J.p.z - e.z), r = Math.min(e.radius, 1.3), hx = e.x + Math.sin(a) * r, hz = e.z + Math.cos(a) * r;
      actors.hitFoe(e, big); if (e.def.object) e.shake = 0.25; audio.sfx.hit(e, x.how, e.radius > 1); fx.flash(hx, y, hz, x.how === 'riposte' ? 0xffffff : 0xffc870, big ? 2.6 : 1.5, big ? 0.24 : 0.16); fx.spray(hx, y, hz, big ? 20 : 9, big ? 7 : 5); if (big) fx.dust(e.x, e.y, e.z, 4, 1);
      hud.number(e.x, y + 0.7, e.z, x.dmg, x.how === 'riposte' ? 'crit' : big ? 'big' : ''); if (!['arrow', 'spell', 'light_ray', 'geyser', 'sand'].includes(x.how) || big) { stop = Math.max(stop, x.how === 'riposte' ? 0.15 : big ? 0.095 : 0.045); view.shake(big ? 0.34 : 0.14); if (big) view.kick(); buzz(big ? 22 : 9); }
    },
    kill(x) { const e = x.target; audio.sfx.kill(e); if (e.def.object) { fx.dust(e.x, e.y, e.z, 12, 1.6); fx.spray(e.x, e.y + 1, e.z, 20, 5); audio.sfx.slam(e); } if (!e.isBoss) stop = Math.max(stop, 0.08); }, yield: x => audio.sfx.guardBreak(x), 'poise-break'(x) { hud.toast(G.t('toast.stagger'), false, 'gold'); audio.sfx.parry(x.target); fx.ring(x.target.x, x.target.y, x.target.z, 2.6, 0xffe08a, 0.45); }, smoke(x) { audio.sfx.smoke(x.target); fx.dust(x.target.x, x.target.y + 0.8, x.target.z, 3, 0.8); hud.toast(G.t('toast.smoke')); }, ambush(x) { hud.toast(G.t('toast.ambush'), false, 'gold'); fx.flash(x.target.x, x.target.y + 1.2, x.target.z, 0xffffff, 2.4, 0.3); },
    telegraph(x) { const s = strong(x.attack), e = x.target, h = actors.height(e); audio.sfx.telegraph(e, s); fx.flash(e.x, e.y + h * 0.8, e.z, s ? 0xff4a20 : 0xfff0b8, settings.contrast ? 2.8 : s ? 1.9 : 1.1, 0.4); }, feint: x => audio.sfx.swing(false, 'khopesh'),
    'enemy-strike'(x) { const e = x.target, a = x.attack, k = a.kind; if (k === 'slam' || k === 'pulse') { audio.sfx.slam(e); view.shake(0.55); fx.ring(e.x, e.y, e.z, a.range + e.radius, 0xffa050, 0.45); fx.dust(e.x, e.y, e.z, 12, 2.2); } else if (k === 'volley') audio.sfx.arrow(e); else if (k !== 'beam') { audio.sfx.whoosh(e); fx.slash(e.x, e.y + 1.15, e.z, e.yaw, 'light', 1); } },
    phase(x) { audio.sfx.roar(x.target, 0.8); audio.duck(1.2); view.shake(0.8); hud.toast(G.t('toast.phase', { name: x.target.def.name }), true, 'warn'); fx.ring(x.target.x, x.target.y, x.target.z, 7, 0xff7a40, 0.8); stop = 0.12; }, alert: x => audio.sfx.telegraph(x.target, false), emerge(x) { fx.dust(x.target.x, x.target.y, x.target.z, 12, 1.8); audio.sfx.splash(x.target); }, crash(x) { audio.sfx.slam(x.target); view.shake(0.8); fx.dust(x.target.x, x.target.y, x.target.z, 16, 2.4); hud.toast(G.t('toast.crash'), false, 'gold'); },
    beam(x) { fx.sunBeam(x.x0, (x.target?.y ?? G.J.p.y) + 1.2, x.z0, x.x1, x.z1, x.target?.def.model === 'apep' ? 0x9a70ff : 0xffe9a0); if (!x.sweep || Math.random() < 0.1) audio.sfx.beam(x.target); }, swing(x, J) { audio.sfx.swing(x.heavy, J.state.weapon); }, strike(x, J) { const p = J.p, r = J.state.weapon === 'glaive' ? 'riposte' : x.kind; if (x.whirl) { fx.slash(p.x, p.y + 1.1, p.z, p.yaw, 'light', 1); fx.slash(p.x, p.y + 1.1, p.z, p.yaw + Math.PI, 'light', 1); } else if (!x.thrust) fx.slash(p.x, p.y + 1.15, p.z, p.yaw, r, side(p)); else fx.flash(p.x + Math.sin(p.yaw) * 1.7, p.y + 1.2, p.z + Math.cos(p.yaw) * 1.7, 0xffe2a0, 1.3, 0.14); if (x.kind === 'heavy') { fx.dust(p.x + Math.sin(p.yaw) * 1.4, p.y, p.z + Math.cos(p.yaw) * 1.4, 4, 0.8); view.shake(0.12); } },
    shot(x, J) { audio.sfx.arrow(null); fx.flash(J.p.x + Math.sin(J.p.yaw) * 0.6, J.p.y + 1.35, J.p.z + Math.cos(J.p.yaw) * 0.6, 0xffd080, 1.1, 0.15); }, dodge(x, J) { audio.sfx.dodge(); fx.dust(J.p.x, J.p.y, J.p.z, 3, 0.7); }, dodged() { audio.sfx.perfect(); if (settings.motion) slow = Math.max(slow, 0.22); }, 'parry-raise': () => audio.sfx.swing(false, 'x'),
    parry(x, J) { const p = J.p, sx = p.x + Math.sin(p.yaw) * 0.8, sz = p.z + Math.cos(p.yaw) * 0.8; audio.sfx.parry(null); screen('gold', 0.35); fx.flash(sx, p.y + 1.25, sz, 0xfff2c0, 5, 0.45); fx.spray(sx, p.y + 1.25, sz, 30, 8); fx.ring(p.x, p.y, p.z, 3.4, 0xffe8a0, 0.5); stage.burst(sx, p.y + 1.6, sz, 0xffe0a0, 90, 0.4); stop = 0.13; if (settings.motion) slow = 0.5; view.shake(0.4); view.kick(); buzz([15, 20, 30]); hud.toast(G.t('toast.riposte'), false, 'gold'); },
    block(x, J) { audio.sfx.block(null); fx.spray(J.p.x + Math.sin(J.p.yaw) * 0.7, J.p.y + 1.2, J.p.z + Math.cos(J.p.yaw) * 0.7, 9, 5); view.shake(0.22); buzz(10); }, 'guard-break'() { audio.sfx.guardBreak(); hud.toast(G.t('toast.guardBreak'), false, 'warn'); view.shake(0.6); },
    hurt(x) { audio.sfx.hurt(); screen('hurt', 0.45); view.shake(Math.min(0.9, 0.3 + x.dmg / 60)); actors.hero.u.uFlashC.value.set(0xff5030); actors.hero.u.uFlash.value = 0.8; stop = Math.max(stop, 0.05); buzz(35); }, death() { audio.sfx.death(); audio.duck(4); audio.mood(0); if (settings.motion) slow = 1.4; },
    heal(x, J) { audio.sfx.heal(); fx.flash(J.p.x, J.p.y + 1, J.p.z, 0x80ffe0, 3, 0.6); }, 'empty-flask'() { hud.toast(G.t('toast.emptyFlask')); audio.sfx.fail(); }, 'no-spell'() { hud.toast(G.t('toast.noSpell')); }, 'chaos-spell'() { audio.sfx.fire(); }, utterance(x, J) { audio.sfx.utter(); screen('gold', 0.6); fx.ring(J.p.x, J.p.y, J.p.z, x.radius, 0xffe08a, 0.7); fx.ring(J.p.x, J.p.y, J.p.z, x.radius * 0.6, 0xffffff, 0.5); stage.burst(J.p.x, J.p.y + 2, J.p.z, 0xffe0a0, 130, 0.7); view.shake(0.7); },
    'geyser-warn': x => fx.ring(x.h.x, x.h.y || 0, x.h.z, x.h.r, 0xff8040, 0.9), geyser(x) { audio.sfx.fire(x.h); fx.flash(x.h.x, (x.h.y || 0) + 1.6, x.h.z, 0xff9040, 5, 0.5); fx.spray(x.h.x, (x.h.y || 0) + 0.6, x.h.z, 14, 8); }, fizzle(x) { fx.spray(x.x, x.y ?? 1, x.z, 5, 3); },
    leave() {},
  };
  let moved = false;
  function drain() { const J = G.J; if (!J) return; for (let i = 0; i < J.ev.length; i++) { const x = J.ev[i]; if (x.type === 'zone') { moved = true; continue; } E[x.type]?.(x, J); } J.ev.length = 0; }

  /* ------------------------------------------------------------- one frame */
  function footsteps(J) {
    const p = J.p, d = Math.hypot(p.x - last.x, p.z - last.z); last = { x: p.x, z: p.z }; if (d > 1 || p.state !== 'idle') return; stepLen += d; if (stepLen < 1.55) return; stepLen = 0; steps++;
    const f = floorAt(J.world, p.x, p.z), m = depthAt(J.world, p.x, p.z) > 0.05 ? 'water' : f?.deck ? 'wood' : J.zone.floors[J.world.floors.indexOf(f)]?.mat; audio.sfx.step(m, 1); if (m === 'sand' || m === 'water') fx.dust(p.x, p.y, p.z, 1, 0.45);
  }
  function inside(J) { let c = 0; for (const f of J.zone.floors) if (f.ceil && J.p.x > f.minX && J.p.x < f.maxX && J.p.z > f.minZ && J.p.z < f.maxZ) c = f.ceil; return c; }
  function frame(dt) {
    time += dt; audio.update();
    if (busy) return;
    if (mode === 'title') { const J = G.back; if (!J || !stage.s) return; J.time += dt; const a = 0.2 + Math.sin(time * 0.05) * 0.16, p = J.p, port = cam.aspect < 1; cam.fov = port ? 62 : 46; cam.updateProjectionMatrix(); cam.position.set(p.x - 1.4 + Math.sin(time * 0.05) * 1.2, 2.1 + Math.sin(time * 0.11) * 0.12, p.z - (port ? 6.4 : 5.4)); cam.lookAt(p.x + 1.6 + a * 2, port ? 2.6 : 2.3, p.z + 12); actors.update(J, dt, cam.position, 'third'); stage.update(dt, J, cam, p); fx.update(dt); render(); return; }
    const J = G.J; if (!J) return;
    /* words can move you too: take what they caused before drawing, or a fast screen shows the old hour with the new one's gates */
    if (J.ev.length) drain();
    if (moved) { moved = false; crossed(); return; }
    const inp = input.read(dt), first = settings.view === 'first';
    if (weighing && J.mode === 'play') { weighing.dispose(); weighing = null; view.snap(J.p); show(); } // the verdict was refused: back to the hall
    if (!paused && !J.ui && !weighing && J.mode !== 'ending') {
      let k = 1; if (stop > 0) { stop -= dt; k = 0; } else if (slow > 0) { slow -= dt; k = 0.35; }
      acc = Math.min(acc + dt * k, 0.1);
      const s = Math.sin(view.s.yaw), c = Math.cos(view.s.yaw), I = { mx: inp.y * s - inp.x * c, mz: inp.y * c + inp.x * s, guard: inp.guard, aim: view.s.yaw, free: !first };
      while (acc >= STEP) { acc -= STEP; J.step(I, STEP); if (J.ev.length) drain(); if (moved || J.ui || J.mode === 'weighing') break; }
      if (moved) { moved = false; crossed(); return; }
      footsteps(J); hud.tick(dt);
      if (J.ui || J.mode === 'weighing' || J.mode === 'ending') show();
    } else if (moved) { moved = false; crossed(); return; }
    J.viewYaw = view.s.yaw;
    const live = paused ? 0 : dt * (stop > 0 ? 0.05 : slow > 0 ? 0.35 : 1);
    actors.update(J, live, cam.position, weighing ? 'hidden' : first ? 'first' : 'third');
    if (weighing) weighing.update(dt); else view.update(dt, J, J.ui || paused ? { x: 0, y: 0, lx: 0, ly: 0 } : inp, settings.view, inside(J));
    stage.update(live, J, cam, J.p); fx.syncProjectiles(J.world.projectiles); fx.update(live);
    const d = J.state.drop; dropGlow.visible = !!d && d.zone === J.zone.id; if (dropGlow.visible) { dropGlow.position.set(d.x, J.safe.y + 0.7 + Math.sin(time * 2) * 0.1, d.z); dropGlow.material.opacity = 0.7 + Math.sin(time * 3) * 0.2; }
    if (!$('hud').hidden) hud.update(J, cam, dt, actors, settings);
    /* the music listens to the fight */
    moodT -= dt; if (moodT <= 0) { moodT = 0.4; const fight = J.boss ? 2 : J.enemies.some(e => e.alive && e.aggro && !e.dormant && !e.def.passive && !e.def.object && Math.hypot(e.x - J.p.x, e.z - J.p.z) < 22) || J.mech.some(m => m.kind === 'barque' && m.on) ? 1 : 0; mood = J.mode === 'dead' ? 0 : fight; audio.mood(mood); const st = J.mech.find(m => m.kind === 'storm'); audio.wind(st?.inside ? st.k : 0); audio.ears(J.p.x, J.p.z, view.s.yaw); }
    render();
  }
  const crossed = () => { busy = true; return inTurn(cross); };
  async function cross() {
    const J = G.J; if (!J) { busy = false; return; }
    const z = J.zone.id; input.reset(); J.ev.length = 0;
    if (!await ready(z, () => { panels.hideAll(); crossed(); })) { paused = true; show(); return; }
    await enter();
  }
  const sd = new T.Vector3(0, 1, 0);
  function render() { if (stage.s) sd.copy(stage.s.dir); renderer.info.reset(); post.render(sd); }
  renderer.info.autoReset = false;

  /* ------------------------------------------------------------- the page */
  let fpsT = 0, fpsN = 0;
  function tick(now) {
    const raw = (now - (tick.prev ?? now)) / 1000; tick.prev = now;
    if (document.hidden || G.lost || G.hold) { requestAnimationFrame(tick); return; }
    if (!busy && mode === 'play' && !paused && !(G.J?.ui)) { const q = gov.sample(raw); if (q) applyQuality(q); }
    if (settings.fps) { fpsT += raw; fpsN++; if (fpsT > 0.5) { $('fps').textContent = `${Math.round(fpsN / fpsT)} fps · ${renderer.info.render.calls} · ${Math.round(renderer.info.render.triangles / 1000)}k · Q${gov.level}`; fpsT = fpsN = 0; } }
    try { frame(Math.min(0.05, raw)); } catch (e) { if (!G.failed) { G.failed = e; console.error(e); } }
    requestAnimationFrame(tick);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { G.J?.persist(); if (mode === 'play' && G.J && !G.J.ui && !paused && !busy && G.J.mode === 'play') on('pause'); audio.suspend(); } else { tick.prev = undefined; audio.resume(); } });
  addEventListener('pagehide', () => G.J?.persist());
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); G.lost = true; G.J?.persist(); curtain(true, G.t('title.loading')); });
  /* a new context needs every texture again: the simplest honest answer is a fresh start from the save */
  canvas.addEventListener('webglcontextrestored', () => { forgetEnv(); location.reload(); });

  document.addEventListener('pointerdown', () => audio.unlock(), { capture: true });
  labels(); G.applySettings(); applyQuality(gov.settings); await backdrop(); progress(1); panels.title(); show();
  G.dev = { stage, actors, view, renderer, lib, input, fx, scene, frame, gov: () => gov, enter, get busy() { return busy; }, get paused() { return paused; }, LEVELS };
  G.run = () => requestAnimationFrame(tick);
  return G;
}
