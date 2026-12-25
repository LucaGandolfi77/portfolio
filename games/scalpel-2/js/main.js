/* Scalpel 2 — application shell: screens, saves, story order, the frame loop. */
import { Stage } from './view/stage.js';
import { Field } from './view/field.js';
import { Overlay } from './ui/overlay.js';
import { Hud } from './ui/hud.js';
import { Session } from './session.js';
import { OPS, byId } from './data/ops/index.js';
import { STORY, PROLOGUE, ending } from './data/story.js';
import * as S from './ui/screens.js';
import { setLang, t, L } from './ui/i18n.js';
import { load, store, record, mean } from './store.js';
import { shift, windy, today } from './watch.js';
import { nextCase } from './data/variants.js';
import { A, unlock, setVolumes, play as snd, suspend, resume, Score, drive } from './audio/sound.js';

const $ = (s) => document.querySelector(s);
const boot = (k) => { $('#bootmsg').textContent = t(k); };
class App {
  constructor() {
    this.save = load(); this.ops = OPS; this.story = STORY; this.at = ''; this.day = today();
    if (!this.save.set.lang) this.save.set.lang = (navigator.language || 'it').toLowerCase().startsWith('it') ? 'it' : 'en';
    setLang(this.save.set.lang); A.vol.sfx = this.save.set.sfx; A.vol.music = this.save.set.music;
    this.tune = new Score(); this.tuneT = 0; this.beatT = 0; this.stats = { frames: 0, late: 0, sum: 0 };
  }
  async init() {
    try { this.stage = new Stage($('#gl')); } catch (e) { console.warn(e); $('#boot').classList.add('stop'); boot('noGL'); return; }
    this.field = new Field(this.stage); this.overlay = new Overlay($('#fx'), this.stage);
    this.hud = new Hud({ tool: (i) => this.s.tool(i), hold: () => this.s.hold(), pause: () => this.pause(), bed: () => this.s.bed() });
    this.s = new Session({ stage: this.stage, field: this.field, overlay: this.overlay, hud: this.hud, surface: $('#fx'), settings: this.save.set, onOver: (o) => this.over(o) });
    this.s.taught = this.save.taught; this.s.onTaught = () => store(this.save);
    const fit = () => { const land = innerWidth > innerHeight && innerHeight < 560, l = this.save.set.left; this.stage.setInsets(land ? { top: 52, bottom: 8, left: l ? 150 : 104, right: l ? 104 : 150 } : { top: 112, bottom: 196, left: 0, right: 0 }); this.stage.resize(); this.overlay.resize(); this.save && store(this.save); };
    this.fit = fit; addEventListener('resize', fit); fit();
    addEventListener('pointerdown', () => { this.kb = false; unlock(); }, { capture: true }); addEventListener('keydown', (e) => { unlock(); this.kb = true; this.key(e); });
    for (const k of ['pointerup', 'touchend', 'click']) addEventListener(k, unlock, { capture: true, passive: true }); // on a touch screen only these count as a user gesture for audio
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pause(); suspend(); } else if (!this.s.op || this.s.running) resume(); }); addEventListener('pagehide', () => { this.pause(); suspend(); });
    const gl = $('#gl'); gl.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.dead = true; this.pause(); this.hud.toast(t('lost')); }); gl.addEventListener('webglcontextrestored', () => { this.dead = false; });
    try { await this.field.init(); } catch (e) { console.warn(e); $('#boot').classList.add('stop'); boot('fail'); return; }
    this.go('title'); $('#boot').classList.add('off'); this.ready = true;
    let last = performance.now(); this.stage.r.setAnimationLoop((n) => { const dt = Math.min(.25, (n - last) / 1000); last = n; this.frame(dt); });
  }
  frame(dt) {
    if (this.s.op && !this.dead) { this.s.frame(dt); if (this.s.op) this.stage.render(); if (this.s.running) { this.stage.measure(dt * 1000); const q = this.stats; q.frames++; q.sum += dt; if (dt > .0225) q.late++; } } else if (this.at !== 'pause') this.menuMusic(dt);
  }
  menuMusic(dt) { if (!A.ctx || A.ctx.state !== 'running') return; if ((this.tuneT -= dt) < 0) { this.tuneT = 5.2; this.tune.chord(5.2, 0, .8); } if ((this.beatT -= dt) < 0) { this.beatT = .86; this.tune.pluck(0); } drive(null, .8); }
  snd(k) { snd[k]?.(); }
  set(k, v) { this.save.set[k] = v; if (k === 'lang') setLang(v); if (k === 'sfx' || k === 'music') { A.vol[k] = v; setVolumes(); } if (k === 'left') { this.fit(); document.body.classList.toggle('left', v); } this.snd('ui'); store(this.save); }
  show(el, at) { const root = $('#screen'); root.replaceChildren(...(el ? [el] : [])); this.at = at; document.body.dataset.at = at || ''; root.hidden = !el; const f = el?.querySelector('.main,.b'); if (this.kb) f?.focus({ preventScroll: true }); }
  go(name, arg) {
    if (name === 'pause') return this.show(S.pause(this), 'pause'); if (this.ready) this.snd(name === 'log' || name === 'title' ? 'back' : 'ui'); this.day = today();
    if (name === 'watch') return this.show(S.watch(this, this.tonight()), name); if (!['options', 'help'].includes(name)) this.tune.set(this.save.ended ? 'last' : 'sea'); return this.show(S[name](this, arg), name);
  }
  key(e) { if (e.key === 'Escape') { if (this.s.running) this.pause(); else if (this.at === 'pause') this.unpause(); return; } if (!this.s.running || e.repeat) return; if (e.key === ' ' && e.target.id !== 'hold') { e.preventDefault(); this.s.hold(); } if (e.key === 'Tab' && this.s.duo) return; const n = +e.key; if (n >= 1 && n <= this.s.op.def.tools.length) this.s.tool(this.s.op.def.tools[n - 1]); }

  // ---- story order
  begin() { this.save.scene.prologue = 1; store(this.save); this.scene(PROLOGUE, () => this.go('brief', 'vetro')); }
  scene(sc, next) { this.tune.set(sc.mood || 'sea'); this.show(S.scene(this, sc, next), 'scene'); }
  async play(id, o = {}) {
    const def = byId[id], b = STORY[id].before; if (b && !this.save.scene[id] && !o.def) { this.save.scene[id] = 1; store(this.save); this.scene(b, () => this.play(id)); return; }
    this.cur = id; const again = !o.def && this.save.done[id] ? nextCase(def, this.save.vary[id], Math.random) : null; if (again) { this.save.vary[id] = again.k; store(this.save); }
    await this.launch(o.def || again?.def || def, { level: this.save.set.level, seed: o.seed || 1 + Math.floor(Math.random() * 1e6) });
  }
  async launch(def, opts, from) {
    this.show(null, 'op'); $('#boot').classList.remove('off'); boot('loading'); this.def = def; this.optsOp = opts; await new Promise((r) => { setTimeout(r, 60); });
    try { await this.s.start(def, opts, from); } catch (e) { console.warn(e); this.s.stop(); boot('fail'); setTimeout(() => { $('#boot').classList.add('off'); this.go('log'); }, 2200); return; }
    $('#boot').classList.add('off'); resume(); if (document.hidden) this.pause();
  }
  restart() { this.s.stop(); this.launch(this.def, { ...this.optsOp, seed: this.night ? this.optsOp.seed : 1 + Math.floor(Math.random() * 1e6) }); }
  resumeFrom() { const snap = this.snap; this.launch(this.def, this.optsOp, snap); }
  leave() { this.s.stop(); this.night = null; resume(); this.go('log'); }
  pause() { if (!this.s?.op || !this.s.running) return; this.s.pause(true); this.go('pause'); }
  unpause() { this.show(null, 'op'); this.hud.open(this.s.op, { left: this.save.set.left, keep: true }); this.s.pause(false); }

  over(o) {
    const def = this.def, id = this.cur; this.snap = this.s.snap; this.s.stop();
    if (this.night) { this.nightNext(o); return; }
    if (!o.ok) { this.show(S.failed(this, def, this.snap, o.why), 'failed'); return; }
    const r = o.report, first = !this.save.done[id], better = record(this.save, id, r, this.save.set.level, OPS.length, def.n); store(this.save); this.tune.set('sea');
    this.show(S.result(this, def, r, better, () => { const af = STORY[id].after; if (id === 'nives') { this.finale(); return; } if (af && first) this.scene(af, () => this.go('log')); else this.go('log'); }), 'result');
  }
  finale() { this.save.ended = true; store(this.save); this.scene(ending(this.save.choices, mean(this.save)), () => this.show(S.album(this), 'album')); }

  // ---- night watch
  tonight() { return shift(this.day, OPS.filter((o) => !o.duo && o.id !== 'nives' && this.save.done[o.id]).map((o) => o.id)); }
  startWatch() { this.night = { list: this.tonight(), i: 0, res: [] }; this.nightPlay(); }
  nightPlay() { const q = this.night.list[this.night.i], turn = ((q.seed % 100) / 100 - .5) * .5; this.cur = q.id; this.launch(windy(byId[q.id], q.wind, turn), { level: this.save.set.level, seed: q.seed }); }
  nightNext(o) {
    const n = this.night, d = byId[n.list[n.i].id], r = o.report; n.res.push({ title: d.title, face: d.patient.face, ok: o.ok, total: r?.total || 0, rank: r?.rank, scar: r?.scar });
    if (++n.i < n.list.length) { this.nightPlay(); return; }
    const sum = n.res.reduce((a, q) => a + q.total, 0), w = this.save.watch; if (w.day !== this.day) { w.day = this.day; w.best = 0; w.days = (w.days || 0) + 1; } w.best = Math.max(w.best, sum); store(this.save); this.night = null; this.show(S.watchEnd(this, n.res, sum, w.best), 'watchEnd');
  }
}
const app = new App(); window.__scalpel2 = app; app.init();

if ('serviceWorker' in navigator && location.protocol !== 'file:') addEventListener('load', () => navigator.serviceWorker.register('sw.js', { scope: './' }).catch((e) => console.warn('sw', e)));
export { L };
