/* Runs one memory inside the peep-show box: actors, lines, pages, lenses, and things a finger can move. */
import { T, load, U } from '../render/engine.js'; import { Puppet } from '../render/puppet.js'; import { $, el, ICON } from '../ui.js'; import { note } from '../logic.js'; import { NAME } from '../data/words.js';
class Left extends Error {}
export const isLeft = (e) => e instanceof Left;
const GOLD = new T.MeshBasicMaterial({ color: '#f2c14e' }), V = (x, y, z) => new T.Vector3(x, y, z);
const ease = (t) => t * t * (3 - 2 * t);

export class Director {
  constructor(app) { this.app = app; this.ui = app.ui; this.stage = app.stage; this.root = new T.Group(); this.A = {}; this.N = {}; this.puppets = []; this.handles = []; this.anims = new Set(); this.ticks = new Set(); this.seen = new Set(); this.lens = 'candide'; this.wob = 0; this.quit = new Promise((_, no) => { this.fail = no; }); this.quit.catch(() => {}); }
  /** Everything a scene waits for goes through here, so that leaving the box stops it wherever it is. */
  g(p) { return Promise.race([p, this.quit]); }
  leave() { this.fail(new Left('left')); }
  wait(ms) { return this.g(this.app.wait(ms)); }
  tween(ms, fn) { return this.g(new Promise((ok) => { if (this.app.fast) ms = 1; const a = { t: 0, ms, fn: (k) => fn(ease(k)), ok }; this.anims.add(a); })); }

  /* ---------- the box ---------- */
  async build(set, hide = []) {
    const [b, s] = await Promise.all([load('s_scatola'), load('s_' + set)]); this.lib = s; this.cose = await load('cose');
    for (const n of b.roots) { const o = b.make(n); o.castShadow = false; if (n === 'pelmet') o.receiveShadow = false; this.root.add(this.N[n] = o); }
    for (const n of s.roots) { const o = s.make(n); this.root.add(this.N[n] = o); if (hide.includes(n) || /^x_/.test(n) && hide.includes('x_')) o.visible = false; }
    this.home = {}; for (const n in this.N) this.home[n] = this.N[n].position.clone(); this.stage.scene.add(this.root); this.light('giorno');
  }
  light(h) { const S = this.stage, L = { giorno: ['#ffe6bd', 2.7, 1.5, .85, [-.45, .8, .9], 0], sera: ['#ffbf85', 2.3, 1.15, .7, [-.8, .5, .8], .4], notte: ['#c9b7e6', 1.3, .95, .75, [.4, .8, .9], .9], grigio: ['#e2ddd6', 1.7, 1.5, .8, [-.3, .9, .8], 0] }[h]; S.sun.color.set(L[0]); S.sun.intensity = L[1]; S.hemi.intensity = L[2]; S.fill.intensity = L[3]; S.area(4.6, [0, 1.4, 0]); S.sunAt(L[4]); U.uNight.value = L[5]; }
  /** Curtain: 1 shut, .2 open. */
  curtain(k, ms = 1100) { const a = this.N.tendaL.scale.x; return this.tween(this.app.calm ? 200 : ms, (t) => { const s = a + (k - a) * t; this.N.tendaL.scale.x = this.N.tendaR.scale.x = s; }); }
  /** Portrait screens keep the floor of the stage near the words, whatever the width of the shot. */
  shot(x = 0, y = 2, w = 0, cut = false) { this.cam = [x, y, w]; this.who = null; this.reframe(cut); }
  /** On a tall screen whoever speaks comes closer; when there is something to do or to look at, everything is in view again. */
  lean(who) { if (!this.cam || !this.app.portrait || this.app.calm) return; const p = this.A[who] ? who : null; if (p === this.who) return; this.who = p; this.reframe(); }
  reframe(cut = false) { let [x, , w] = this.cam; const p = this.A[this.who]; if (p) { const W = w || 4.5, n = Math.max(2.9, W * .72), m = (W - n) / 2; x += Math.max(-m, Math.min(m, p.o.position.x - x)); w = n; } const P = this.app.portrait, f = this.stage.free, W = w || (P ? 4.5 : 6.4), H = w ? w * .8 : P ? 4.9 : 5.7, seen = Math.max(H, W * f.h / f.w), base = P ? -.56 : w ? -.62 : -.7; this.stage.frame({ at: [x, base + seen / 2, .2], from: [0, .16, 1], wide: W, tall: H, fov: 26, cut }); }
  async actor(group, id, x, z, ry = 0, pose = 'stand', mood = 'calm', name = id) { const p = new Puppet(await this.g(load('g_' + group)), id).at(x, z, ry); pose[0] === '*' ? p.doing(pose.slice(1)) : p.pose(pose); p.mood(mood); for (let i = 0; i < 20; i++) p.update(1 / 30); this.root.add(p.o); this.puppets.push(p); return (this.A[name] = p); }
  exit(name) { const p = this.A[name]; if (!p) return; this.root.remove(p.o); this.puppets.splice(this.puppets.indexOf(p), 1); delete this.A[name]; }
  show(n, on = true) { for (const k of [].concat(n)) this.N[k].visible = on; }
  thing(id, x, y, z, s = 1, ry = 0) { const o = this.cose.make(id); o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.y = ry; this.root.add(o); return o; }
  copy(id, x, y, z, s = 1) { const o = this.lib.make(id); o.position.set(x, y, z); o.scale.setScalar(s); this.root.add(o); return o; }
  remove(o) { o.removeFromParent(); }
  move(o, to, ms = 500, arc = 0) { const a = o.position.clone(); return this.tween(ms, (t) => { o.position.lerpVectors(a, to, t); o.position.y += Math.sin(t * Math.PI) * arc; }); }
  pop(o, s = 1.25) { const k = o.userData.s ??= o.scale.x; return this.tween(260, (t) => o.scale.setScalar(k * (1 + (s - 1) * Math.sin(t * Math.PI)))); }
  sound(n, o) { this.app.audio?.play(n, o); }

  /* ---------- words ---------- */
  async say(who, it, en, mood) { const p = this.A[who]; this.lean(who); if (p) { if (mood) p.mood(mood); p.talk(true); this.voice(who, [it, en][this.ui.lang]); } const off = setTimeout(() => p?.talk(false), Math.min(4200, 500 + it.length * 48)); try { await this.g(this.ui.say(who, [it, en])); } finally { clearTimeout(off); p?.talk(false); } }
  tell(it, en) { this.lean(); return this.g(this.ui.say(null, [it, en])); }
  voice(who, s) { this.app.audio?.murmur(who, s.length ?? s); }
  async page(id, who) { note(this.app.state, id); const p = who && this.A[who]; this.lean(who); p?.talk(true); this.sound('page'); const off = setTimeout(() => p?.talk(false), 3600); try { await this.g(this.ui.page(id)); } finally { clearTimeout(off); p?.talk(false); } }
  choose(list, lead, who) { this.lean(); return this.g(this.ui.choose(list, lead, who)).then((k) => { this.sound('tap'); return k; }); }
  /** Asks for something done by hand. `setup(done)` registers handles and returns what "do it for me" should do. */
  async task(it, en, setup, extra) { this.lean(); let ok; const p = new Promise((r) => { ok = r; }), auto = setup(ok); this.ui.task([it, en], auto && (() => auto()), extra); this.auto = auto; try { return await this.g(p); } finally { this.handles = []; this.auto = null; this.ticks.clear(); $('#spots').replaceChildren(); this.marks = []; } }

  /** Someone goes on talking while the hands work. */
  aside(who, it, en) { const r = $('#dock .row'); if (!r) return; $('#dock .aside')?.remove(); r.before(el('p', { cls: 'aside line' }, el('b', {}, this.ui.t(NAME[who]) + ': '), [it, en][this.ui.lang])); const p = this.A[who]; if (p) { p.talk(true); this.voice(who, it.length); setTimeout(() => p.talk(false), 2600); } }
  /* ---------- fingers ---------- */
  handle(o, h = {}) { const x = { o, r: 46, ...h }; this.handles.push(x); if (h.mark !== false) this.mark(() => this.world(o, h.up ?? .12)); return x; }
  drop(x) { const i = this.handles.indexOf(x); if (i >= 0) this.handles.splice(i, 1); }
  world(o, up = 0) { const v = o.isVector3 ? o.clone() : o.o ? o.o.getWorldPosition(new T.Vector3()).add(V(0, 1.2, 0)) : o.getWorldPosition(new T.Vector3()); v.y += up; return v; }
  down(x, y) {
    let best = null, bd = 1e9; for (const h of this.handles) { const s = this.stage.screen(this.world(h.o, h.up ?? .12)), d = Math.hypot(s.x - x, s.y - y) - (h.r - 46); if (d < 46 && d < bd) { bd = d; best = h; } }
    if (best) { this.held = best; this.sound('pick'); best.start?.(this.point(x, y, best), x, y); return true; } if (this.free) { this.free.down?.(x, y); return true; } return false;
  }
  point(x, y, h) { return h.wall !== undefined ? this.stage.ground(x, y, h.wall, true) : this.stage.ground(x, y, h.h ?? 0); }
  drag(x, y) { if (this.held) { const p = this.point(x, y, this.held); if (p) this.held.move?.(p, x, y); } else this.free?.move?.(x, y); }
  up(x, y) { const h = this.held; this.held = null; if (h) { const p = this.point(x, y, h); h.end?.(p || h.o.position, x, y); } else this.free?.up?.(x, y); }
  near(x, y, list, r = 60) { let b = -1, bd = r; list.forEach((o, i) => { const s = this.stage.screen(this.world(o, .12)), d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; b = i; } }); return b; }
  /* small rings that say "this can be touched" */
  mark(at, cls = 'hint') { (this.marks ||= []).push({ at }); }

  /* ---------- threads of gold ---------- */
  thread(a, b, mat = GOLD, r = .014) { const m = new T.Mesh(new T.BufferGeometry(), mat); m.userData.ends = [a, b]; m.userData.r = r; m.castShadow = false; this.root.add(m); this.rethread(m); return m; }
  rethread(m, a, b) { const e = m.userData.ends; if (a) e[0] = a; if (b) e[1] = b; const p = this.world(e[0], .1), q = this.world(e[1], .1), k = p.clone().add(q).multiplyScalar(.5); k.y += .12 + p.distanceTo(q) * .22; m.geometry.dispose(); m.geometry = new T.TubeGeometry(new T.QuadraticBezierCurve3(p, k, q), 18, m.userData.r, 5); }

  /* ---------- the three ways of looking ---------- */
  setLens(l) { this.lens = l; this.app.lens(l); this.sound('lens'); this.onlens?.(l); }
  /** spots: { pangloss: [[where, it, en]…], martin: […] }. The reader may look at all, some or none. */
  async look(spots, o = {}) {
    this.lean();
    const ui = this.ui, board = $('#spots'), got = new Set(); let lens = 'candide', threads = [], over = false;
    const draw = (line) => { const box = el('div', { cls: 'lenses' }, ['candide', 'pangloss', 'martin'].map((l) => el('button', { type: 'button', 'data-lens': l, 'aria-pressed': String(lens === l), on: () => pick(l) }, ui.html(ICON[l]), ui.t('l_' + l)))); ui.dock('', line ? [el('p', { cls: 'who' }, ui.t(line.who === 'martin' ? 'l_martin' : 'l_pangloss')), el('p', { cls: 'line' }, ui.t(line.text))] : el('p', { cls: 'line mute' }, ui.t(o.lead || ['Guarda questa scena come vuoi: con gli occhiali di Pangloss, con la lente di Martin, o senza niente.', 'Look at this scene as you like: with Pangloss’s glasses, with Martin’s lens, or with nothing.'])), box, el('div', { cls: 'row' }, el('span'), el('button', { type: 'button', cls: 'more', 'data-go': true, on: () => ok() }, ui.t('next')))); };
    let ok; const end = new Promise((r) => { ok = r; });
    const pick = (l) => { if (over) return; lens = l; this.setLens(l); threads.forEach((t) => this.remove(t)); threads = []; board.replaceChildren(); this.marks = []; if (l === 'pangloss') for (const [a, b] of o.threads || []) threads.push(this.thread(a, b));
      (spots[l] || []).forEach(([at, it, en], i) => { const key = l + i, b = el('button', { type: 'button', 'aria-label': `${i + 1}`, cls: got.has(key) ? 'seen' : '', style: `--c:${l === 'martin' ? '#c9d6ea' : '#f2c14e'}`, on: () => { got.add(key); this.seen.add(l); b.classList.add('seen'); this.sound('spot'); draw({ who: l, text: [it, en] }); } }); board.append(b); this.marks.push({ at: () => (at.isVector3 ? at : this.world(at, .25)), b }); }); draw(); };
    pick('candide'); try { await this.g(end); } finally { over = true; threads.forEach((t) => this.remove(t)); board.replaceChildren(); this.marks = []; this.setLens('candide'); }
  }
  auto_() { this.auto?.(); }

  update(dt) {
    for (const a of [...this.anims]) { a.t += dt * 1000; const k = Math.min(1, a.t / a.ms); a.fn(k); if (k >= 1) { this.anims.delete(a); a.ok(); } }
    for (const f of [...this.ticks]) f(dt); for (const p of this.puppets) p.update(dt); this.always?.(dt);
    const board = $('#spots'); for (const m of this.marks || []) { if (!m.b) { m.b = el('i', { cls: 'ring' }); board.append(m.b); } const s = this.stage.screen(m.at()); m.b.style.left = s.x + 'px'; m.b.style.top = s.y + 'px'; }
  }
  close() { this.stage.scene.remove(this.root); $('#spots').replaceChildren(); this.ui.hush(); this.app.lens('candide'); this.anims.clear(); this.puppets.length = 0; }
}
export { V, T };
