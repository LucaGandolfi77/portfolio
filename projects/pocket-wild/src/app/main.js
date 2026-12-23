// Glue: loop, events to sound and effects, title screen, settings, saving.
import { World, HOME } from '../sim/world.js';
import { Sim, DT, newState } from '../sim/sim.js';
import { SP, ELEMENTS } from '../data/species.js';
import { ITEMS, NODES } from '../data/items.js';
import { REGIONS } from '../data/regions.js';
import { MIRA, PAGES } from '../data/story.js';
import { OUTLINES } from '../data/outlines.js';
import { View, QUALITY } from '../render/view.js';
import { elColor } from '../render/fx.js';
import { angDiff, clamp } from '../sim/rng.js';
import { L, T, setLang, getLang } from './i18n.js';
import { Save, download, KEY } from './save.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { Hud } from './hud.js';
import { Panels } from './panels.js';

const $ = (s) => document.querySelector(s);
const VERSION = $('meta[name="app-version"]')?.content || '';

class App {
  constructor() {
    this.version = VERSION;
    this.set = { lang: /^it/i.test(navigator.language || '') ? 'it' : 'en', left: 0, music: 0.6, sfx: 0.8, sens: 0.5, shake: 1, quality: 'auto', fps: 0, ...Save.settings() };
    setLang(this.set.lang);
    this.audio = new Audio();
    this.world = new World(7);
    this.playing = false; this.panelOpen = false; this.talking = false; this.stop = 0; this.acc = 0; this.saveT = 0; this.slow = [];
    this.input = new Input($('#world'), $('#stick'), { lefty: () => !!this.set.left, zoom: (d) => { this.view.zoom = clamp(this.view.zoom + d, 0.6, 1.7); }, hotkey: (e) => this.hotkey(e), tapWorld: (e, k) => this.panels.tapWorld(e, k) });
    this.hud = new Hud(this);
    this.panels = new Panels(this);
  }

  guess() { const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4, small = Math.min(screen.width, screen.height) < 500; return mem <= 2 || cores <= 2 ? 'low' : small || cores < 8 ? 'medium' : 'high'; }

  async boot() {
    const q = this.set.quality === 'auto' ? this.set.auto || this.guess() : this.set.quality;
    try { this.view = new View($('#world'), this.world, QUALITY[q] ? q : 'medium'); } catch (e) { $('#msg').textContent = T('nogl'); console.error(e); return; }
    $('#world').addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.store(); location.reload(); });
    this.applySettings(true);
    this.resize();
    addEventListener('resize', () => this.resize());
    visualViewport?.addEventListener('resize', () => this.resize());
    let n = 0;
    $('#msg').textContent = T('loading');
    await this.view.load(() => { n++; $('#load i').style.transform = `scaleX(${n / 5})`; });
    this.view.onWork = (k, x, y, z) => this.sound({ chop: 'chop', mine: 'mine', craft: 'craft', kindle: 'kindle', water: 'water', sow: 'sow', sing: 'sing' }[k], x, z);
    this.attract();
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.store(); this.audio.pause(); this.input.clear(); if (this.playing && !this.panelOpen && !this.talking) this.panels.show('bag'); } else { this.audio.resume(); this.last = 0; } });
    addEventListener('pagehide', () => this.store());
    addEventListener('pointerdown', () => this.audio.start(), { capture: true });
    $('#hud').addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (!b) return; const d = b.dataset.do; this.audio.play('ui'); if (d === 'build') this.panels.startBuild(); else { this.panels.cid = null; this.panels.show(d === 'menu' ? (this.lastTab || 'diary') : d === 'pause' ? 'opts' : d); } });
    $('#panel').addEventListener('change', (e) => { if (e.target.id === 'imp') this.importFile(e.target.files[0]); });
    requestAnimationFrame((t) => this.loop(t));
    document.body.classList.add('ready');
    try { sessionStorage.removeItem('pw_retry'); } catch { /* private mode */ }
  }

  // ------------------------------------------------------------ title
  attract() {
    const s = Save.load();
    this.begin(s || newState({ diff: 'normale' }), true);
    this.title(!!s);
  }
  title(has) {
    document.body.classList.add('title');
    $('#title').innerHTML = `<div class="logo"><h1>Pocket<br>Wild</h1><p>${T('tag')}</p></div><div class="menuT">${has ? `<button class="go" data-t="cont">${T('cont')}</button><button data-t="new">${T('fresh')}</button>` : `<button class="go" data-t="new">${T('start')}</button>`}<div class="seg"><button data-t="it" class="${getLang() === 'it' ? 'on' : ''}">Italiano</button><button data-t="en" class="${getLang() === 'en' ? 'on' : ''}">English</button></div></div>${Save.old() && !this.set.oldseen ? `<div class="old"><h2>${T('oldT')}</h2><p>${T('oldB')}</p><div class="acts"><button data-t="olddl">${T('oldD')}</button><button class="go" data-t="oldok">${T('ok')}</button></div></div>` : ''}`;
    $('#title').onclick = (e) => {
      const t = e.target.closest('[data-t]')?.dataset.t;
      if (!t) return;
      if (t === 'it' || t === 'en') { this.set.lang = t; this.applySettings(); this.title(has); return; }
      if (t === 'olddl') { download('pocket-wild-2d.json', Save.old()); return; }
      if (t === 'oldok') { this.set.oldseen = 1; this.applySettings(); this.title(has); return; }
      if (t === 'new' && has && !this.sureNew) { this.sureNew = 1; e.target.closest('button').textContent = T('o_reset2'); return; }
      document.body.classList.remove('title');
      $('#title').innerHTML = '';
      this.playing = true;
      if (t === 'new') {
        if (has) Save.retire();
        const st = newState({ seed: 7 });
        if (Save.old()) { st.inv.foglio = 8; st.inv.barattolo = 3; }
        this.begin(st);
        this.panels.scene('inizio', () => { this.hud.tip(this.input.touch ? 'tut_move' : 'tut_movek'); });
      } else { this.view.camYaw = this.sim.P.yaw; }
    };
  }
  begin(state) {
    this.sim = new Sim(state, this.world);
    this.sim.outlines = OUTLINES;
    const v = this.view;
    for (const [, a] of v.actors) { v.scene.remove(a.root); a.dispose(); }
    v.actors.clear(); v.hx = undefined; v.wave = null;
    v.camYaw = this.sim.P.yaw;
    v.land.gone = new Set(this.sim.gone.keys()); v.land.updateTrees(this.sim.P.x, this.sim.P.z, true);
    v.colour.paint(this.sim, HOME); v.syncBase(this.sim);
    this.colourAt = this.sim.S.colour;
    this.hud.clearMemo();
  }
  quit(save) { if (save) this.store(); this.playing = false; location.reload(); }

  async importFile(f) { if (!f) return; const s = Save.parse(await f.text()); if (!s) { this.hud.toast(T('badfile'), 'bad'); return; } this.store(); Save.retire(); Save.store(s); this.playing = false; location.reload(); }
  store() { if (!this.playing || !this.sim) return; if (!Save.store(this.sim.save()) && !this.warned) { this.warned = 1; this.hud.toast(T('savefail'), 'bad', 6000); } }

  applySettings(quiet) {
    const s = this.set;
    setLang(s.lang);
    document.body.classList.toggle('lefty', !!s.left);
    this.audio.volumes(s.music, s.sfx);
    if (this.view) this.view.shakeAmt = s.shake ? 1 : 0;
    $('#fps').hidden = !s.fps;
    this.hud.clearMemo();
    if (!quiet) Save.storeSettings(s);
  }
  resize() { const w = innerWidth, h = innerHeight; this.view.resize(w, h); if (this.sim?.draw) this.hud.layoutDraw(this.view); }

  hotkey(e) {
    if (!this.playing) return false;
    const c = e.code;
    if (this.view.cine) { if (['Escape', 'Enter', 'Space'].includes(c)) this.endCredits(); return true; }
    if (this.talking) { if (['Space', 'Enter', 'KeyE'].includes(c)) { this.panels.nextLine(); return true; } if (c === 'Escape') { this.panels.endScene(); return true; } return false; }
    if (this.panels.build) { if (c === 'Escape' || c === 'KeyB') this.panels.endBuild(); else if (c === 'KeyR') this.panels.build.rot = (this.panels.build.rot + 1) % 4; else if (c === 'Enter') { this.panels.placeB(); this.panels.build && this.panels.renderBuild(); } else return false; return true; }
    if (this.panelOpen) { if (c === 'Escape' || c === 'Tab' && !e.shiftKey && !document.activeElement?.matches('button,input')) { this.panels.hide(); return true; } return false; }
    if (this.sim.draw) { if (c === 'Escape') { this.hud.cancel = true; return true; } return false; }
    const m = { Tab: 'bag', KeyI: 'bag', KeyC: 'crew', KeyM: 'map', KeyT: 'tech', KeyL: 'diary', Escape: 'opts' }[c];
    if (m) { this.panels.show(m); return true; }
    if (c === 'KeyB' && !this.hud.q.bbuild.hidden) { this.panels.startBuild(); return true; }
    if (/^Digit[1-4]$/.test(c)) { const t = this.sim.team[+c[5] - 1]; if (t) this.sim.summon(t.uid); return true; }
    return false;
  }

  // ------------------------------------------------------------ loop
  loop(t) {
    requestAnimationFrame((q) => this.loop(q));
    if (document.hidden) return;
    const raw = this.last ? (t - this.last) / 1000 : 1 / 60;
    this.last = t;
    const dt = Math.min(raw, 0.1), v = this.view, sim = this.sim, t0 = performance.now();
    this.measure(raw);
    v.talk = this.talking;
    const live = this.playing && !this.panelOpen && !this.talking || (this.panelOpen && ['station', 'lamp'].includes(this.panels.open));
    if (!this.playing) { v.camYaw += dt * 0.06; v.camPitch = 0.2; this.acc = 0; }
    if (live) {
      if (this.stop > 0) { this.stop -= raw; } else if (this.slowT > 0) { this.slowT -= raw; this.acc += dt * 0.3; } else this.acc += dt;
      // camera
      const I = this.input, k = (0.0035 + 0.006 * this.set.sens) * (I.touch ? 1.25 : 1);
      if (!sim.draw) { v.camYaw -= I.lookX * k; v.camPitch = clamp(v.camPitch + I.lookY * k * 0.8, -0.25, 1.25); }
      I.lookX = I.lookY = 0;
      let n = 0;
      while (this.acc >= DT && n < 4) {
        const inp = sim.draw ? { ...this.hud.takePen() } : this.panels.build || this.panelOpen ? {} : I.read(v.camYaw);
        if (sim.draw) I.tap = {};
        sim.step(DT, inp);
        this.acc -= DT; n++;
        this.follow(inp);
        this.events();
      }
      if (n === 4) this.acc = 0;
      this.steps(dt);
      this.saveT += dt;
      if (this.saveT > 25 && !sim.draw) { this.saveT = 0; this.store(); }
      if (Math.abs(sim.S.colour - this.colourAt) > 6) { this.colourAt = sim.S.colour; v.colour.paint(sim, HOME); }
      this.baseT = (this.baseT || 0) - dt;
      if (this.baseT <= 0) { this.baseT = 0.5; const k2 = JSON.stringify(sim.base.blds.map((b) => [b.id, b.u, b.v, b.rot, b.hp > 0, b.s.st, Math.floor((b.s.g || 0) / 6), Object.values(b.s.out || {}).map((x) => Math.ceil(x / 4))])) + sim.S.base.lamp; if (k2 !== this.baseKey) { this.baseKey = k2; v.syncBase(sim); } }
      this.panels.tick();
      this.ambience();
    } else { this.input.lookX = this.input.lookY = 0; if (this.panelOpen) { this.events(); } }
    v.frameUpdate(sim, this.panelOpen && !live ? 0 : dt * (sim.draw ? 0.6 : 1), this.acc / DT);
    if (this.playing) this.hud.frame(sim, v, dt);
    this.cpu = (this.cpu || 5) * 0.95 + (performance.now() - t0) * 0.05;
  }

  /** The camera swings behind you by itself unless you have just moved it. */
  follow(inp) {
    const v = this.view, P = this.sim.P;
    const foe = this.sim.boss || this.sim.nearestFoe(P.x, P.z, 13, (q) => q.target === 'player' || q.target === this.sim.ally?.id);
    v.fight = !!foe;
    if (performance.now() - this.input.lastLook < 1400 || this.input.look || this.sim.draw) return;
    if (foe && !P.mount) { // keep the opponent in front of you
      const dx = foe.x - P.x, dz = foe.z - P.z, d = angDiff(v.camYaw, Math.atan2(dx, dz)), far = Math.min(1, Math.hypot(dx, dz) / 3);
      if (Math.abs(d) > 0.3) v.camYaw += clamp(d - Math.sign(d) * 0.3, -1.2, 1.2) * DT * 2.6 * far;
      v.camPitch += ((this.sim.boss ? 0.2 : 0.36) - v.camPitch) * DT * 1.5;
      return;
    }
    const m = Math.hypot(inp.mx || 0, inp.mz || 0);
    if (m > 0.3) { const d = angDiff(v.camYaw, P.yaw); if (Math.abs(d) < 2.4) v.camYaw += clamp(d, -1, 1) * DT * (P.mount ? 1.7 : 0.85) * m; v.camPitch += (0.3 - v.camPitch) * DT * 0.5; }
  }

  measure(raw) {
    if (raw > 0.5) return;
    this.fa = (this.fa || 1 / 60) * 0.96 + raw * 0.04;
    this.fn = (this.fn || 0) + 1;
    if (this.set.fps && this.fn % 20 === 0) $('#fps').textContent = `${Math.round(1 / this.fa)} fps · ${this.cpu?.toFixed(1)} ms · ${this.view.r.info.render.calls} dc · ${Math.round(this.view.r.info.render.triangles / 1000)}k · ×${this.view.scale.toFixed(2)}`;
    // adaptive resolution: drop quickly, recover slowly
    if (this.fn < 90 || this.fn % 45) return;
    const f = 1 / this.fa, v = this.view;
    if (f < 44 && v.scale > 0.55) { v.scale = Math.max(0.55, v.scale - 0.12); v.resize(v.w, v.h); this.good = 0; } else if (f > 57 && v.scale < 1) { this.good = (this.good || 0) + 1; if (this.good > 10) { this.good = 5; v.scale = Math.min(1, v.scale + 0.06); v.resize(v.w, v.h); } } else if (f < 32 && v.scale <= 0.55) {
      this.bad = (this.bad || 0) + 1;
      if (this.bad === 5) v.lighten();
      if (this.bad === 12 && this.set.quality === 'auto') { this.set.auto = v.qn === 'high' ? 'medium' : 'low'; Save.storeSettings(this.set); }
    }
  }

  steps(dt) {
    const P = this.sim.P;
    if (P.ground && P.st === 'free' && (P.sp > 1 || P.rs > 1)) { const sp = P.mount ? P.rs : P.sp; this.stepD = (this.stepD || 0) + sp * dt; if (this.stepD > (P.mount ? 2.2 : 1.35)) { this.stepD = 0; this.audio.play('step', P.mount ? 1.4 : 0.9, P.mount ? 0.7 : 1); if (sp > 5) this.view.fx.burst(P.x, P.y + 0.08, P.z, 2, { cols: ['#fff7e0'], sp: 0.6, up: 0.7, sh: 'puff', s0: 0.22, s1: 0.4, a: 0.5, life: 0.4 }); } }
    if (P.swim && Math.random() < dt * 5) this.view.fx.burst(P.x, 0.05, P.z, 2, { cols: ['#e6fbff'], sp: 1, up: 0.8, g: 4, s0: 0.14, life: 0.4 });
  }
  ambience() {
    const s = this.sim, a = this.audio;
    a.region = Math.max(0, s.region); a.night = s.night; a.heat = s.boss ? 2 : s.raid || (s.P.sinceHit < 5) || s.mobs.some((m) => m.target === 'player' && m.st !== 'dazed') ? 1 : 0;
    if (s.night && !this.wasNight && s.S.base.lamp) this.hud.tip('tut_night');
    this.wasNight = s.night;
    if (s.cold) this.hud.tip('tut_cold');
  }

  /** mood: above 1 happy, below 1 cross. */
  voice(sp, x, z, mood = 1) { const P = this.sim.P, d = x === undefined ? 0 : Math.hypot(x - P.x, z - P.z); if (sp) this.audio.play('voice', clamp(1.1 - d / 30, 0, 1), mood, sp); }
  sound(n, x, z, p) { if (!n) return; const P = this.sim.P, d = x === undefined ? 0 : Math.hypot(x - P.x, z - P.z); this.audio.play(n, clamp(1.15 - d / 26, 0, 1), p); }
  buzz(ms) { try { if (this.set.shake && this.input.touch) navigator.vibrate?.(ms); } catch { /* not allowed */ } }
  /** The world she drew, seen from above, with the names of everyone who lives in it. */
  credits() {
    const S = this.sim.S, mine = new Set(S.crew.map((c) => c.sp)), el = $('#credits'), list = Object.entries(SP), v = this.view;
    S.flags.epilogo = 1; this.store();
    if (this.sim.night) S.time += 720 * 0.4;
    el.innerHTML = `<div class="roll"><h1>Pocket Wild</h1><p>${T('cr_by')}</p><h2>${T('cr_who')}</h2><div class="cr">${list.map(([id, s]) => `<span class="${mine.has(id) ? '' : 'no'}">${iconOf(id)}<b>${mine.has(id) ? L(s.name) : '…'}</b></span>`).join('')}</div><h2>${T('cr_you')}</h2><p>${T('cr_stats', this.sim.day, S.count.friends || 0, S.count.raids || 0, S.count.perfect || 0, S.count.faints || 0)}</p><h2>${T('cr_end')}</h2></div><button class="skip">${T('skip')}</button>`;
    el.hidden = false; document.body.classList.add('cine'); this.talking = true; this.audio.region = 0;
    const end = () => { if (el.hidden) return; el.hidden = true; document.body.classList.remove('cine'); this.talking = false; this.input.clear(); if (v.cine) v.endFlight(); };
    el.querySelector('.skip').onclick = end; this.endCredits = end; v.fly(end);
  }
  fadeNight() { const f = $('#fade'); f.classList.add('on'); setTimeout(() => f.classList.remove('on'), 900); }

  // ------------------------------------------------------------ what happened
  events() {
    for (const e of this.sim.drain()) { const f = EV[e.t]; if (f) f(this, e, this.view.fx, this.hud, this.sim); }
  }
}

const EV = {
  item: (a, e, fx, h) => { h.item(e.id, e.n); a.sound('item'); },
  hit: (a, e, fx, h) => {
    const c = elColor(e.el);
    if (e.foe) { fx.burst(e.x, e.y, e.z, 7, { cols: [c, '#3b2a55', c], sp: 3.6, up: 3, g: 11, sh: 'splat', s0: 0.32, life: 0.5 }); h.mark(String(e.n), e.x, e.y + 0.4, e.z, 'dmg' + (e.f > 1 ? ' crit' : e.f < 1 ? ' weak' : ''), 0.8); } else if (e.side === 'ally' || e.side === 'crew') { fx.burst(e.x, e.y, e.z, 4, { cols: ['#3b2a55'], sp: 2, sh: 'splat', s0: 0.25 }); h.mark(String(e.n), e.x, e.y + 0.3, e.z, 'dmg own', 0.8); }
  },
  smack: (a, e) => { a.stop = e.big ? 0.075 : 0.035; a.sound(e.big ? 'bigsmack' : 'smack'); a.buzz(e.big ? 18 : 8); },
  swing: (a, e, fx) => { fx.swing(e.x, e.y, e.z, e.yaw, e.k, elColor(e.el)); a.sound('swing', undefined, 0, 1 + e.k * 0.08); },
  dodge: (a, e, fx) => { a.sound('dodge'); fx.burst(e.x, e.y + 0.1, e.z, 6, { cols: ['#fff'], sp: 1.6, up: 0.6, sh: 'puff', s0: 0.3, s1: 0.5, a: 0.6, life: 0.4 }); },
  perfect: (a, e, fx, h) => { a.slowT = 0.34; a.sound('perfect'); a.buzz(12); h.mark(T('perfect'), e.x, e.y + 1.2, e.z, 'skn', 0.9, 0.5); fx.burst(e.x, e.y, e.z, 14, { cols: ['#fff', '#ffd95a', '#7fd8f0'], sp: 4, up: 1.6, sh: 'star', s0: 0.3, life: 0.5 }); h.tip('tut_perfect'); },
  edge: (a, e, fx) => { a.stop = 0.1; a.sound('bigsmack', undefined, 0, 0.8); fx.burst(e.x, e.y, e.z, 22, { cols: ['#ffd95a', '#fff', '#ff8f5a'], sp: 6, up: 3, g: 6, sh: 'splat', s0: 0.36, life: 0.55 }); a.view.punch = 1; },
  jump: (a) => a.sound('jump'),
  land: (a, e, fx) => { a.sound('land'); fx.burst(e.x, e.y + 0.05, e.z, 6, { cols: ['#fff7e0'], sp: 1.8, up: 0.5, sh: 'puff', s0: 0.25, s1: 0.5, a: 0.6, life: 0.4 }); },
  ouch: (a, e, fx, h) => { a.sound('ouch'); h.mark('-' + e.n, e.x, e.y + 0.8, e.z, 'dmg me', 0.9); const v = h.q.hurtv; v.classList.remove('hit'); void v.offsetWidth; v.classList.add('hit'); a.stop = 0.05; a.buzz(35); h.tip('tut_dodge'); },
  windup: (a, e, fx, h) => { a.sound('windup', e.x, e.z); h.mark('!', e.x, e.y + 0.5, e.z, 'warn', 0.45, 0.2); },
  notice: (a, e, fx, h) => { a.sound('notice', e.x, e.z); a.voice(e.sp, e.x, e.z, 0.85); h.mark('!', e.x, e.y + 0.3, e.z, 'alert', 0.7, 0.4); },
  startle: (a, e, fx, h) => { a.voice(e.sp, e.x, e.z, 1.25); h.mark('!?', e.x, e.y + 0.4, e.z, 'alert', 0.7, 0.4); },
  thanks: (a, e, fx, h) => { h.mark('♥', e.x, e.y + 1.4, e.z, 'love', 1.4); a.voice(e.sp, e.x, e.z); },
  skill: (a, e, fx, h) => { a.voice(e.sp, e.x, e.z, 0.8); if (e.side === 'ally') { h.mark(L(e.name), e.x, e.y + 2.2, e.z, 'skn', 1.1, 0.5); } fx.burst(e.x, e.y + 0.6, e.z, 8, { cols: [elColor(e.el), '#fff'], sp: 1.4, up: 2, sh: 'star', s0: 0.24, life: 0.6 }); },
  cast: (a, e) => a.sound('windup', e.x, e.z, 0.6),
  boom: (a, e, fx) => {
    a.sound('boom', e.x, e.z);
    const c = e.side === 'wild' ? ['#3b2a55', '#e0304e', elColor(e.el)] : [elColor(e.el), '#fff', elColor(e.el)];
    if (e.line || e.arc) for (let i = 0; i < 16; i++) { const d = Math.random() * e.r, k = e.yaw + (e.arc ? (Math.random() - 0.5) * 2 * e.arc : 0), s = e.line ? (Math.random() - 0.5) * 2 * e.line : 0, x = e.x + Math.sin(k) * d + Math.cos(k) * s, z = e.z + Math.cos(k) * d - Math.sin(k) * s; fx.burst(x, e.y + 0.2, z, 1, { cols: c, sp: 1.6, up: 3.4, g: 9, sh: 'splat', s0: 0.42 }); } else for (let i = 0; i < 20; i++) { const k = i / 20 * 6.283, d = e.r * (0.3 + 0.65 * Math.random()); fx.burst(e.x + Math.sin(k) * d, e.y + 0.2, e.z + Math.cos(k) * d, 1, { cols: c, sp: 1.8, up: 3.6, g: 9, sh: 'splat', s0: 0.44 }); }
  },
  splash: (a, e, fx) => { a.sound(e.k === 'jar' ? 'jar' : 'pop', e.x, e.z); fx.burst(e.x, e.y + 0.2, e.z, e.k === 'jar' ? 22 : 7, { cols: [elColor(e.el), '#fff', elColor(e.el)], sp: e.k === 'jar' ? 5 : 2.4, up: 3.4, g: 11, sh: 'splat', s0: 0.4 }); },
  nojar: (a, e, fx, h) => { h.toast(T('nojar')); a.sound('no'); },
  noskill: (a, e, fx, h) => { h.toast(T('noskill')); a.sound('no'); },
  hard: (a, e, fx, h) => { h.toast(T('hard')); },
  nomats: (a, e, fx, h) => { h.toast(T('nomats'), 'bad'); a.sound('no'); },
  tired: (a, e, fx, h) => h.toast(T('tired'), 'bad'),
  chip: (a, e, fx) => { a.sound(e.kind === 'tree' ? 'chop' : 'mine', e.x, e.z); a.stop = 0.03; a.view.land.wobble?.(e.id); if (e.kind === 'tree') fx.burst(e.x, e.y + 0.2, e.z, 7, { cols: ['#f0cf9c', '#c68b59', '#8ccb6a'], sp: 2.6, up: 3, g: 9, sh: 'leaf', s0: 0.2 }); else fx.burst(e.x, e.y, e.z, 7, { cols: ['#d5cddd', '#8d85a0'], sp: 2.8, up: 3, g: 11, sh: 'shard', s0: 0.2 }); },
  fell: (a, e, fx) => {
    a.view.land.gone.add(e.id); a.view.land.updateTrees(a.sim.P.x, a.sim.P.z, true);
    if (e.kind === 'bush') { a.sound('rustle', e.x, e.z); fx.burst(e.x, e.y + 0.5, e.z, 9, { cols: ['#7dbb5e', '#a9d977', '#e8536b'], sp: 1.8, up: 2.4, g: 7, sh: 'leaf', s0: 0.2 }); return; }
    a.sound(e.kind === 'tree' ? 'fall' : 'crumble', e.x, e.z);
    if (e.kind === 'tree') { a.view.fall(e); } fx.burst(e.x, e.y + 0.4, e.z, 14, { cols: e.kind === 'tree' ? ['#8ccb6a', '#c68b59', '#6fae58'] : ['#d5cddd', '#8d85a0', '#fff'], sp: 3, up: 3.4, g: 8, sh: e.kind === 'tree' ? 'leaf' : 'shard', s0: 0.26, life: 0.8 });
  },
  grow: (a, e) => { a.view.land.gone.delete(e.id); a.view.land.lastX = 1e9; },
  tend: (a, e, fx) => { a.sound(e.k); const w = e.k === 'water'; fx.burst(e.x, a.world.sample(e.x, e.z) + 0.8, e.z, 18, { cols: w ? ['#7fd8f0', '#fff', '#4aa8e0'] : ['#f3cc5a', '#8fcf74'], sp: 2.4, up: 2, g: 8, s0: 0.12 }); a.baseKey = null; },
  rustle: (a, e) => a.sound('rustle', e.x, e.z),
  need: (a, e, fx, h) => { h.toast(T('need_' + e.what), '', 4200); a.sound('no'); },
  washed: (a, e, fx, h) => { a.sound('washed'); a.stop = 0.12; h.toast(T('washed')); fx.burst(e.x, e.y, e.z, 22, { cols: ['#fff', '#ffe27a', '#9fe0ff', '#ffb0c4'], sp: 4, up: 4, g: 6, sh: 'star', s0: 0.36, life: 0.9 }); },
  pop: (a, e, fx) => { a.sound('pop', e.x, e.z); fx.burst(e.x, e.y, e.z, e.big ? 26 : 13, { cols: ['#3b2a55', '#6b4a94', '#fff'], sp: 3.4, up: 3, g: 8, sh: 'splat', s0: 0.4 }); },
  poof: (a, e, fx) => fx.burst(e.x, e.y, e.z, 8, { cols: ['#fff'], sp: 1.3, up: 1, sh: 'puff', s0: 0.4, s1: 0.7, a: 0.7, life: 0.5 }),
  blot: (a, e, fx) => { fx.burst(e.x, e.y + 0.4, e.z, 10, { cols: ['#3b2a55'], sp: 2.4, sh: 'splat', s0: 0.4 }); },
  phase: (a, e) => { a.sound('phase'); a.sim.shake = 1; a.buzz(60); },
  faintally: (a, e, fx) => { a.voice(e.sp, e.x, e.z, 0.72); EV.poof(a, e, fx); },
  summon: (a, e, fx) => { a.voice(e.sp, e.x, e.z); fx.burst(e.x, e.y + 0.6, e.z, 12, { cols: ['#fffdf5', '#ffe27a'], sp: 2, up: 2.4, g: 4, sh: 'star', s0: 0.28 }); },
  faint: (a, e, fx, h) => { a.sound('faint'); h.big(T('faint'), '', 2400); $('#fade').classList.add('on'); },
  wake: (a, e, fx, h) => { $('#fade').classList.remove('on'); h.toast(T(e.bag ? 'wakebag' : 'wake'), '', 5000); },
  feed: (a, e, fx, h) => { a.sound('heart', e.x, e.z); a.voice(e.sp, e.x, e.z); fx.burst(e.x, e.y + 0.2, e.z, 4 + Math.round(e.calm * 4), { cols: ['#ff7d9c', '#ffc4d6'], sp: 0.7, up: 1.5, sh: 'heart', s0: 0.3, life: 1.1 }); },
  pet: (a, e, fx) => { a.sound('heart', e.x, e.z); a.voice(e.sp, e.x, e.z, 1.1); fx.burst(e.x, e.y + 0.2, e.z, 5, { cols: ['#ff7d9c', '#ffc4d6'], sp: 0.7, up: 1.5, sh: 'heart', s0: 0.3, life: 1.2 }); },
  mount: (a, e, fx, h) => { a.voice(e.sp, undefined, 0); if (SP[e.sp].ride.type === 'fly') h.tip('tut_fly'); },
  page: (a, e, fx, h) => { a.sound('page'); a.sound('quest'); fx.burst(e.x, e.y + 1, e.z, 16, { cols: ['#ffe9a0', '#fff'], sp: 2, up: 2.6, g: 3, sh: 'star', s0: 0.3, life: 1 }); a.panels.say([['lina', ...PAGES[e.region * 4 + +e.id.slice(-1)]]], () => h.toast(T('pages', e.n))); },
  chest: (a, e, fx) => { a.sound('build'); fx.burst(e.x, e.y + 0.6, e.z, 16, { cols: ['#ffd95a', '#fff'], sp: 2.4, up: 3.4, g: 6, sh: 'star', s0: 0.3, life: 0.9 }); },
  draw: (a, e) => { a.sound('page'); a.input.clear(); },
  scratch: (a, e) => a.sound('scratch', undefined, 0, 0.8 + e.k * 0.6),
  beat: (a, e) => { a.sound('beat', undefined, 0, 1 + e.n * 0.06); a.buzz(25); },
  nopage: (a, e, fx, h) => { h.toast(T('nopage'), 'bad', 4000); a.sound('no'); },
  torn: (a, e, fx, h) => { a.sound('torn'); h.toast(T('torn'), 'bad'); fx.burst(e.x, e.y + 1, e.z, 18, { cols: ['#fffdf5', '#e9e2d0'], sp: 3.4, up: 3, g: 5, sh: 'shard', s0: 0.36, life: 1 }); },
  friend: (a, e, fx, h) => {
    a.sound('friend'); a.sim.shake = 0.3; a.buzz([20, 40, 60]);
    fx.burst(e.x, e.y + 0.8, e.z, 34, { cols: ['#ffe27a', '#ff9ab0', '#8fd8ff', '#b8e986', '#fff'], sp: 4.4, up: 4.6, g: 6, sh: 'star', s0: 0.4, life: 1.3 });
    h.big(L(SP[e.sp].name), T(e.first ? 'newfriend' : 'friend', L(SP[e.sp].name)).replace(L(SP[e.sp].name), '').replace(/^[: ]+|[: ]+$/g, '') || '', 2600);
    if (a.sim.rec(e.uid)?.at !== 'team') h.toast(T('tobase'));
    a.view.lib.peek(e.sp);
    a.store();
  },
  level: (a, e, fx, h) => { a.sound('level'); h.toast(`<b>${T('level', e.lvl)}</b>`, 'good', 3200); const P = a.sim.P; fx.burst(P.x, P.y + 1, P.z, 16, { cols: ['#ffe27a', '#fff'], sp: 2, up: 3, g: 3, sh: 'star', s0: 0.28, life: 1 }); },
  crewlevel: (a, e, fx, h) => { const c = a.sim.rec(e.uid), m = a.sim.mobs.find((q) => q.rec === c); if (m && Math.hypot(m.x - a.sim.P.x, m.z - a.sim.P.z) < 18) { h.mark(T('lvl', e.lvl), m.x, m.y + m.d.h + 0.5, m.z, 'skn', 1.4); a.sound('made', m.x, m.z, 1.3); } },
  lume: (a, e, fx) => { a.sound('lume'); if (e.id === 'bianco') { if (!a.talking) a.view.startWave(e.x, e.z, 640, 46); else a.panels.after = () => { a.sound('lume'); a.view.startWave(e.x, e.z, 640, 46); }; } else a.view.startWave(e.x, e.z, 210); a.sim.shake = 0.6; for (let i = 0; i < 40; i++) fx.add({ x: e.x + (Math.random() - 0.5) * 2, y: e.y + Math.random() * 3, z: e.z + (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 4, vx: (Math.random() - 0.5) * 2, vz: (Math.random() - 0.5) * 2, s0: 0.5, life: 1.8, sh: 'star', col: ['#ffe27a', '#ff9ab0', '#8fd8ff', '#b8e986'][i % 4] }); a.store(); },
  lamp: (a, e, fx) => { a.sound('lume'); a.view.startWave(HOME.x, HOME.z, 34 + e.lvl * 9 + 30, 18); a.view.syncBase(a.sim); const y = a.world.sample(HOME.x, HOME.z); fx.burst(HOME.x, y + 2.4, HOME.z, 30, { cols: ['#ffe27a', '#fff', '#ffb35a'], sp: 3.4, up: 4, g: 4, sh: 'star', s0: 0.4, life: 1.3 }); a.store(); },
  opened: (a, e, fx, h) => h.toast(T('opened'), 'good', 5000),
  wall: (a, e, fx, h) => h.toast(T('wall'), '', 3600),
  region: (a, e, fx, h) => { const r = REGIONS[e.r]; h.big(L(r.name), e.first ? L(r.whisper) : '', e.first ? 5200 : 2000); if (e.first) a.sound('page'); },
  quest: (a, e, fx, h) => { a.sound('quest'); h.q.goal.classList.remove('new'); void h.q.goal.offsetWidth; h.q.goal.classList.add('new'); if (e.id === 'cammina') h.tip('tut_hit'); if (e.id === 'accendi') h.tip('tut_act'); a.store(); },
  scene: (a, e) => a.panels.scene(e.id, e.id === 'epilogo' ? () => a.credits() : null),
  talk: (a) => { a.miraN = ((a.miraN ?? Math.floor(Math.random() * MIRA.length)) + 1) % MIRA.length; a.panels.say([['mira', ...MIRA[a.miraN]]]); },
  ui: (a, e) => { a.panels.cid = null; a.panels.show(e.open, e.id); if (e.open === 'lamp' && !a.sim.S.base.lamp) { a.panels.hide(); if (a.sim.lightUp()) { /* events follow */ } else { a.hud.toast(T('nomats'), 'bad'); a.sound('no'); } } },
  tech: (a, e) => { a.sound('level'); void e; },
  gear: (a, e, fx, h) => { a.sound('build'); a.sound('quest'); if (e.id === 'ombrello') h.tip('tut_glide'); },
  eat: (a) => a.sound('pop', undefined, 0, 0.7),
  fedcrew: () => {},
  built: (a, e, fx) => { a.sound('build', e.x, e.z); a.view.syncBase(a.sim); fx.burst(e.x, a.world.sample(e.x, e.z) + 0.2, e.z, 14, { cols: ['#fff7e0'], sp: 2.6, up: 1, sh: 'puff', s0: 0.4, s1: 0.8, a: 0.7, life: 0.6 }); },
  removed: (a) => a.view.syncBase(a.sim),
  made: (a, e, fx, h) => { a.sound('made', e.x, e.z); if (Math.hypot(e.x - a.sim.P.x, e.z - a.sim.P.z) < 16) h.mark('', e.x, a.world.sample(e.x, e.z) + 1.6, e.z, 'mk-i', 1.1), h.live.at(-1) && (h.live.at(-1).e.innerHTML = iconOf(e.item)); },
  collect: (a) => a.sound('item'),
  stow: (a, e) => a.sound('craft', e.x, e.z, 0.7),
  ripe: () => {},
  morning: (a, e, fx, h) => { a.sound('quest'); h.big(T('home'), '', 1200); },
  raidwarn: (a, e, fx, h) => { a.sound('bell'); const d = ['east', 'south', 'west', 'north'][Math.round(((e.a % 6.283) + 6.283) % 6.283 / (Math.PI / 2)) % 4]; h.toast(`<b>${T('raidwarn', T(d))}</b>`, 'bad', 7000); },
  wave: (a, e, fx, h) => { a.sound('phase'); h.big(T('wave', e.n, e.of), '', 1800); },
  raidend: (a, e, fx, h) => { a.sound(e.won ? 'level' : 'faint'); h.big(T(e.won ? 'raidwon' : 'raidlost'), '', 3600); a.store(); },
  lamphit: (a, e, fx) => { a.sound('boom', HOME.x, HOME.z, 1.4); fx.burst(HOME.x, a.world.sample(HOME.x, HOME.z) + 1.5, HOME.z, 8, { cols: ['#ffe27a', '#3b2a55'], sp: 3, up: 3, g: 8, s0: 0.3 }); },
  bldhit: (a, e) => a.sound('chop', e.x, e.z, 0.7),
  broken: (a, e, fx, h) => { a.sound('crumble', e.x, e.z); h.toast(T('broken'), 'bad'); a.view.syncBase(a.sim); },
  heal: (a, e, fx) => { a.sound('heal', e.x, e.z); fx.burst(e.x, e.y, e.z, 7, { cols: ['#9ff0b8', '#fff'], sp: 0.8, up: 1.6, sh: 'star', s0: 0.26, life: 0.9 }); },
  travel: (a) => { a.sound('page'); a.fadeNight(); a.view.hx = undefined; }
};
import { IC as iconOf } from './icons.js';

const app = (window.__pw = new App());
app.boot();
if ('serviceWorker' in navigator && !/[?&]nosw/.test(location.search)) addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
export { ITEMS, NODES, ELEMENTS, KEY };
