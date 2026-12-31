/* The farm: one finger pulls weeds, waters, picks and plants; everything else is a neighbour, a table or a box. */
import { GardenView, BEDS, SPOT, SEATS } from '../render/garden.js'; import { Puppet } from '../render/puppet.js'; import { T, load, U } from '../render/engine.js'; import { cloth } from '../render/cloth.js';
import * as L from '../logic.js'; import { bring } from '../net.js'; import { $, el, ICON, ROMAN } from '../ui.js'; import { PLANT, PLACE, SUB, DISHN, ORNN, BUYER, SEASONS, CHAT, NAME, NOTES, BEAT } from '../data/words.js'; import { SUPPER, AGAIN } from '../data/suppers.js'; import { QUOTES, Q, SOURCE } from '../data/quotes.js'; import { playMemory } from './play.js';
const WHERE = { vasi: [-1.75, -1.95, 0], casetta: [-2.6, 4.7, .3], panchina: [1.35, 4.9, 0], lanterne: [0, -2.3, 0], meridiana: [-2.75, 3.4, 0], altalena: [-.55, -3.9, 0], fontana: [-.7, 5.2, 0], palets: [2.9, 4.6, .2] };
const BOX = [.62, -1.55, -.12], GOLD = new T.MeshBasicMaterial({ color: '#f2c14e' });
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

export class Garden {
  constructor(app) { this.app = app; this.pan = { x: 0, z: 0 }; this.flying = []; this.people = {}; this.lens = 'candide'; }
  get s() { return this.app.state; }
  async build(tell) {
    const part = [0, 0, 0], all = ['giardino', 'g_cast', 'cose'].map((n, i) => load(n, (k) => { part[i] = k; tell?.(part.reduce((a, b) => a + b) / 3); })); await Promise.all(all); this.view = await new GardenView().build(this.app.stage); this.lib = await load('g_cast'); this.cose = await load('cose'); const box = this.box = this.view.add('box', 'scatolina', BOX[0], BOX[1], BOX[2]); box.userData.tap = 'box';
    for (const id of ['candide', 'cunegonde', 'pangloss', 'martin', 'cacambo', 'vieille']) this.join(id);
  }
  join(id) { if (this.people[id]) return; const p = this.people[id] = new Puppet(this.lib, id); this.view.root.add(p.o); this.stand(id); for (let i = 0; i < 20; i++) p.update(1 / 30); }
  /** Where each one is, and doing what, depends on what has been remembered. */
  stand(id) {
    const W = L.works(this.s), p = this.people[id]; if (!p) return; const put = (k, pose, mood) => { const a = SPOT[k] || k; p.at(...a); p.turnTo = p.path = null; pose[0] === '*' ? p.pose('stand').doing(pose.slice(1)) : p.pose(pose); p.mood(mood); };
    ({ candide: () => put('davanti', 'stand', 'happy'), cunegonde: () => W.forno ? put('forno', '*knead', 'happy') : put('casa', 'stand', 'tired'), pangloss: () => this.s.end ? put([-2.5, .2, 1.57], '*dig', 'calm') : W.stoffa ? put('prato', 'lecture', 'proud') : put('prato', 'shrug', 'tired'), martin: () => W.martin ? put('orto', '*weed', 'calm') : put('ombra', 'proud', 'sour'), cacambo: () => W.mercato ? put('carro', 'stand', 'happy') : put('orto2', '*dig', 'angry'), vieille: () => W.bucato ? put('filo', '*hang', 'calm') : put('filo', 'shrug', 'tired'), paquette: () => put([1.7, -2.05, .1], '*sew', 'calm'), giroflee: () => put('banco', '*plane', 'happy') })[id]();
  }
  /** Everything the state says, put on stage. */
  sync() {
    if (this.cast) return; // a small scene has moved things about: it puts them back, and then we look again
    const s = this.s, W = L.works(s), V = this.view; if (W.nuovi) { this.join('paquette'); this.join('giroflee'); } else for (const id of ['paquette', 'giroflee']) if (this.people[id]) { V.root.remove(this.people[id].o); delete this.people[id]; }
    s.beds.forEach((b, i) => V.setBed(i, { ...b, wet: b.wet || L.guarded(s, i) && !!b.plant })); V.show({ banco: W.nuovi, arnia0: W.miele, arnia1: W.miele, arnia2: W.miele, cart: W.mercato });
    for (let k = 0; k < 5; k++) V.show({ ['panno' + k]: W.bucato || k < 2 });
    for (const o in WHERE) { const on = o === 'palets' ? W.palets : s.orn.includes(o); if (on && !V.extra[o]) { V.add(o, 'o_' + o, ...WHERE[o]).userData.tap = 'orn'; if (o === 'altalena') V.add('sedile', 'o_sedile', WHERE[o][0], WHERE[o][1]); } if (!on) { V.drop(o); if (o === 'altalena') V.drop('sedile'); } }
    const G = s.gestures, keep = (n, on, m, x, z, ry = 0, y = 0, k = 1) => on ? V.extra[n] || V.add(n, m, x, z, ry, y, k) : V.drop(n); keep('k_fazzoletto', G.vestfalia === 'fazzoletto', 'fazzoletto', 4.56, -.45, 1.57, 1.55); keep('k_pane', G.vestfalia === 'pane', 'bread', 2.4, -3.1, .4, .75, .7); keep('k_sasso', G.eldorado === 'sasso', 'pebble', 1.05, -1.35, 0, 0, 1.3); keep('k_libro', L.allSeen(s), 'book', 4.1, -3.0, .5, .75, .8);
    if (this.clothKey !== String(s.cloth)) { this.clothKey = String(s.cloth); if (this.cloth) V.root.remove(this.cloth); this.cloth = null; if (s.cloth) { this.cloth = cloth(s.cloth, 2.5, .92); const b = new T.Box3().setFromObject(V.p.table); this.cloth.position.set(3.2, b.max.y + .006, -3.05); V.root.add(this.cloth); } }
    this.tableY ??= new T.Box3().setFromObject(V.p.table).max.y; this.light = L.nextMem(s); this.listen(); this.bar(); this.goal();
  }
  /** Is somebody talking this morning? Then a small bubble says so. */
  listen() { this.waiting = L.beatToday(this.s); }
  /** Shows the bubble over whoever has something to say; if they are out of sight, at the edge of the picture on their side. */
  hover() {
    const e = $('#beat'), b = this.waiting && this.on && this.app.mode === 'garden' && !this.busy && !this.lock && !this.placing && L.BEATS.find((x) => x.id === this.waiting), p = b && this.people[b.who[0]]; if (!p) { this.bubble = null; e.hidden = true; return; }
    const f = this.app.stage.free, q = p.o.position, s = this.app.stage.screen([q.x, q.y + 1.75, q.z]), x = Math.max(30, Math.min(f.w - 30, s.x)), y = Math.max(f.y + 74, Math.min(f.y + f.h - 34, s.y)); this.bubble = [x, y]; e.hidden = false; e.style.left = x + 'px'; e.style.top = y + 'px'; e.classList.toggle('left', s.x < x - 4); e.classList.toggle('right', s.x > x + 4);
    if (!this.s.beats.length && !this.hinted && !this.app.ui.open) { this.hinted = true; this.app.ui.toast('beat_hint', 4600); }
  }
  /** One small scene. Seen again from the notebook, it changes nothing. */
  beat(id) { if (this.busy || this.lock || !id) return null; return this.alone(async () => { try { const { playBeat } = await bring(new URL('./beats.js', import.meta.url).href); await playBeat(this, id); L.beatSeen(this.s, id); this.app.save(); } catch (e) { console.error(e); this.app.ui.toast('beat_lost'); } this.sync(); }); }
  enter() { this.view.root.visible = true; this.on = true; const S = this.app.stage; S.area(9, [0, 0, 0]); this.view.hour(this.hour || 'mattina', true); for (const id in this.people) this.stand(id); this.sync(); this.frame(true); $('#bar').hidden = false; $('#top').hidden = false; $('#where').textContent = this.when(); }
  exit() { this.view.root.visible = false; this.on = false; $('#bar').hidden = true; this.app.ui.goal(null); this.setLens('candide'); }
  when() { return `${this.app.ui.t('day')} ${this.s.day} · ${this.app.ui.t(SEASONS[L.season(this.s)])}`; }
  frame(cut) { const P = this.app.portrait; this.pan.x = Math.max(-4.6, Math.min(4.6, this.pan.x)) * (P ? 1 : .5); this.pan.z = Math.max(-2.2, Math.min(1.6, this.pan.z)); const at = this.close || [this.pan.x, .3, (P ? .55 : .1) + this.pan.z, P ? 5.7 : 9, P ? 6.2 : 6.3]; this.app.stage.frame({ at: at.slice(0, 3), from: this.close ? [0, .42, 1] : [0, P ? .86 : .78, 1], wide: at[3], tall: at[4], fov: 26, cut }); }

  /* ---------- fingers ---------- */
  bedAt(x, y) { const p = this.app.stage.ground(x, y, .2); if (!p) return -1; return BEDS.findIndex(([bx, bz]) => Math.abs(p.x - bx) < .68 && Math.abs(p.z - bz) < .68); }
  down(x, y) { if (this.busy || this.lock) return; this.t0 = { x, y, pan: { ...this.pan }, moved: false }; this.swept = new Set(); this.bed0 = this.bedAt(x, y); }
  move(x, y) {
    const a = this.t0; if (!a || this.busy) return; if (!a.moved && Math.hypot(x - a.x, y - a.y) < 9) return;
    if (!a.moved) { a.moved = true; if (this.bed0 >= 0) this.sweep(this.bed0); } if (this.bed0 >= 0) { const i = this.bedAt(x, y); if (i >= 0) this.sweep(i); return; }
    const k = this.app.stage.dist * Math.tan(13 * Math.PI / 180) * 2 / this.app.stage.h; this.pan.x = a.pan.x - (x - a.x) * k; this.pan.z = a.pan.z - (y - a.y) * k * 1.3; this.frame();
  }
  up(x, y) {
    const a = this.t0; this.t0 = null; if (!a || a.moved || this.busy) return; if (this.bubble && Math.hypot(this.bubble[0] - x, this.bubble[1] - y) < 34) return this.beat(this.waiting); const who = this.who(x, y); if (who) return this.chat(who); const i = this.bedAt(x, y); const hit = i < 0 && this.app.stage.pick(x, y, [this.box, ...Object.values(this.view.extra), ...['table', 'cart', 'boat', 'pancaA', 'pancaB', 'arnia0', 'arnia1', 'arnia2', 'well', 'house', 'oven'].map((n) => this.view.p[n] || this.view.boat).filter((o) => o?.visible)])[0]; const near = this.app.stage.screen(this.box.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, .9, 0)));
    if (Math.hypot(near.x - x, near.y - y) < 40) return this.memories(); if (i >= 0) return this.act(i, true);
    let o = hit?.object; while (o && o.parent !== this.view.root) o = o.parent; if (!o) return; if (o === this.box) return this.memories(); if (/^panca|^table/.test(o.name)) return this.supper(); if (o === this.view.boat || o.name === 'cart') return this.market(); this.jig(o); if (/^arnia/.test(o.name)) this.float(o.position, [`${this.app.ui.t('honey')} ×${this.s.honey}`]);
  }
  who(x, y) { let b = null, bd = 34; for (const id in this.people) { const p = this.people[id].o.position, s = this.app.stage.screen([p.x, p.y + 1.05, p.z]), d = Math.hypot((s.x - x), (s.y - y) * .7); if (d < bd) { bd = d; b = id; } } return b === 'candide' && this.bedAt(x, y) >= 0 ? null : b; }
  sweep(i) { if (this.swept.has(i)) return; this.swept.add(i); this.act(i, false); }
  /** One touch does what the bed needs. A stroke never opens the seed list. */
  act(i, tap) {
    const s = this.s, V = this.view, A = this.app.audio, v = L.verb(s, i), [x, z] = BEDS[i]; if (this.lens !== 'candide') { this.app.ui.toast('hands'); return this.setLens('candide'); }
    if (v === 'plant' || !v) { if (tap) v ? this.sow(i) : this.about(i); return; } const C = this.people.candide; C.walk(x + (x > 0 ? 0 : 0), Math.min(4.15, z + .95), () => C.face_(Math.PI), 4.2);
    if (v === 'weed') { const w = V.beds[i].weeds; L.weed(s, i); V.setBed(i, s.beds[i]); if (w) { V.root.add(w); w.position.set(x, .2, z); this.fly(w, .55); } A?.play('weed'); }
    if (v === 'water') { L.water(s, i); this.pour(x, z); V.setBed(i, { ...s.beds[i] }); V.bounce(i); A?.play('water'); }
    if (v === 'pick') { const p = s.beds[i].plant, n = L.pick(s, i), g = this.cose.make(p); g.position.set(x, .4, z); g.scale.setScalar(.7); V.root.add(g); this.fly(g, .8); V.setBed(i, { ...s.beds[i], wet: s.beds[i].wet || L.guarded(s, i) }); V.bounce(i); this.float({ x, y: 1.2, z }, [`${this.app.ui.t(PLANT[p])} ×${n}`]); A?.play('harvest', n); C.mood('happy'); }
    this.app.save(); this.bar(); this.goal();
  }
  fly(o, t) { this.flying.push({ o, t, T: t, s: o.scale.x }); }
  pour(x, z) { const c = this.cose.make('can'); c.position.set(x - .42, 1.0, z); c.rotation.z = -.5; this.view.root.add(c); this.flying.push({ o: c, t: .8, T: .8, still: true }); if (!this.app.calm) for (let k = 0; k < 7; k++) { const d = this.cose.make('drop'); d.position.set(x - .05 + Math.random() * .3, 1.0 + k * .11, z + Math.random() * .3 - .15); d.scale.setScalar(1.5); d.castShadow = false; this.view.root.add(d); this.flying.push({ o: d, t: .75, T: .75, fall: 2.2 }); } }
  jig(o) { if (o.userData.jig) return; o.userData.jig = 1; const k = o.scale.x; let t = 0; this.flying.push({ o, t: .35, T: .35, jig: k }); this.app.audio?.play('knock'); }
  float(at, words) { const s = this.app.stage.screen([at.x, (at.y || 0) + .4, at.z]), e = el('span', { cls: 'up' }, words); e.style.left = s.x + 'px'; e.style.top = s.y + 'px'; $('#spots').append(e); setTimeout(() => e.remove(), 1300); }

  /* ---------- lenses over the garden: who helps whom ---------- */
  setLens(l) { if (l === this.lens) l = 'candide'; this.lens = l; this.app.lens(l); (this.threads || []).forEach((t) => { this.view.root.remove(t); t.geometry.dispose(); }); this.threads = []; $('#spots').querySelectorAll('.tag').forEach((e) => e.remove()); this.tags = []; if (this.on === false) return; const s = this.s, ui = this.app.ui;
    if (l === 'pangloss') s.beds.forEach((b, i) => { if (L.kind(b.plant) !== 'p') return; for (const j of L.near(i)) if (L.kind(s.beds[j].plant) === 'f' && s.beds[j].stage > 1) { const a = new T.Vector3(BEDS[j][0], .5, BEDS[j][1]), c = new T.Vector3(BEDS[i][0], .7, BEDS[i][1]), m = a.clone().add(c).multiplyScalar(.5); m.y = 1.5; const t = new T.Mesh(new T.TubeGeometry(new T.QuadraticBezierCurve3(a, m, c), 14, .018, 5), GOLD); this.view.root.add(t); this.threads.push(t); } if (b.stage > 1) this.tag(i, `×${L.yieldOf(s, i)}`); });
    if (l === 'martin') s.beds.forEach((b, i) => { if (!b.plant) return; this.tag(i, ui.t(L.guarded(s, i) ? ['al sicuro', 'safe'] : b.weeds ? ['soffocata', 'choked'] : b.wet ? ['stanotte cresce', 'grows tonight'] : ['ha sete', 'thirsty'])); });
    this.bar(); if (l !== 'candide') { this.app.audio?.play('lens'); if (!this.told?.[l]) { (this.told ||= {})[l] = 1; ui.toast(l === 'pangloss' ? ['Fili d’oro: i fiori mandano le api ai frutti accanto.', 'Gold threads: flowers send bees to the fruit next door.'] : ['Che cosa rischia ogni aiuola, stanotte.', 'What each bed risks tonight.'], 3400); } } }
  tag(i, t) { const e = el('span', { cls: 'tag' }, t); $('#spots').append(e); this.tags.push({ e, p: [BEDS[i][0], .35, BEDS[i][1] + .35] }); }

  /* ---------- the bar and the goal ---------- */
  bar() {
    const ui = this.app.ui, s = this.s, b = (k, on, n) => el('button', { type: 'button', 'data-b': k, on }, ui.html(ICON[k]), el('span', {}, ui.t(k)), n ? el('b', {}, n) : null); const ready = s.orders.filter((o) => L.canSell(s, o)).length;
    $('#bar').replaceChildren(el('div', { cls: 'lens' }, ['pangloss', 'martin'].map((l) => el('button', { type: 'button', 'data-lens': l, 'aria-pressed': String(this.lens === l), 'aria-label': ui.t('l_' + l), title: ui.t('l_' + l), on: () => this.setLens(l) }, ui.html(ICON[l])))), el('div', {}, b('book', () => this.notebook()), b('store', () => this.larder()), b('boat', () => this.market(), ready), b('supper', () => this.supper())));
  }
  goal() {
    const s = this.s, f = L.finaleStep(s), B = s.beds; let g = null;
    if (s.day === 1 && !s.mem.vestfalia) g = B.some((b) => b.weeds) ? 'goal_weed' : B.some((b, i) => L.verb(s, i) === 'water') ? 'goal_water' : B.some((b) => b.stage >= 3) ? 'goal_pick' : B.filter((b) => b.plant).length < 5 ? 'goal_plant' : 'goal_box';
    else if (f === 'derviche') g = 'goal_derv'; else if (f === 'turco') g = 'goal_turk'; else if (f === 'crescere') g = 'goal_grow'; else if (f === 'cena') g = 'goal_last'; else if (L.nextMem(s)) g = 'goal_box'; else if (!s.end && s.day < 5) g = 'goal_supper'; this.goalKey = g; this.app.ui.goal(this.busy ? null : g);
  }

  /* ---------- talk ---------- */
  async chat(id) {
    if (this.busy || this.lock) return;
    const s = this.s, f = L.finaleStep(s), p = this.people[id]; if (f === 'derviche' && id === 'pangloss') return this.finale('derviche'); if (this.waiting && L.BEATS.find((b) => b.id === this.waiting).who[0] === id) return this.beat(this.waiting); const after = { cunegonde: 'forno', pangloss: 'stoffa', martin: 'martin', cacambo: 'mercato', vieille: 'bucato' }[id], pool = CHAT[id][!after || L.works(s)[after] ? 1 : 0]; if (!pool.length) return; const k = (this.said ||= {})[id] = ((this.said[id] ?? -1) + 1) % pool.length; await this.talk(async () => { await this.line(id, pool[k]); });
    if (id === 'cacambo' && k === 0 && !L.works(s).mercato && !s.quotes.includes('cacambo')) { await this.talk(() => this.page('cacambo')); }
  }
  async talk(fn) { if (this.busy) return; this.busy = true; this.goal(); $('#bar').hidden = true; this.app.box(true); try { await fn(); } finally { this.busy = false; for (const id of this.turned || []) if (!this.fixed) this.stand(id); this.turned = null; this.app.ui.hush(); this.app.box(false); $('#bar').hidden = !this.on; this.close = null; this.frame(); this.goal(); this.bar(); } }
  /** Whoever speaks leaves the work and turns to us; `talk` sends everyone back to it. */
  turn(id) { const p = this.people[id]; if (!p || this.fixed || id === 'candide') return; const a = p.o.rotation.y; if (p.work || Math.cos(a) < .75) { if (p.work) p.pose('stand'); p.face_(Math.sin(a) * .45); (this.turned ||= new Set()).add(id); } }
  async line(id, pair) { this.turn(id); const p = this.people[id] || this.guest?.[id]; if (p) { this.focus(p); p.talk(true); setTimeout(() => p.talk(false), Math.min(4000, 500 + pair[0].length * 46)); this.app.audio?.murmur(id, pair[0].length); } await this.app.ui.say(id, pair); p?.talk(false); }
  focus(p) { if (this.fixed) return; const q = p.o.position; this.close = [q.x, 1.0, q.z, 3.0, 2.9]; this.frame(); }
  async page(q, id) { L.note(this.s, q); this.app.save(); this.app.audio?.play('page'); this.turn(id); const p = this.people[id] || this.guest?.[id]; if (p) { this.focus(p); p.talk(true); setTimeout(() => p.talk(false), 3500); } await this.app.ui.page(q); p?.talk(false); }
  async lines(list) { for (const l of list) { if (l[0] === 'q') { const w = Q[l[1]].who; await this.page(l[1], w); } else if (this.people[l[0]] || this.guest?.[l[0]]) await this.line(l[0], [l[1], l[2]]); } }

  /* ---------- sheets ---------- */
  sow(i) { const ui = this.app.ui, s = this.s, kinds = ['v', 'p', 'f', 'h'].filter((k) => s.seeds.some((p) => L.kind(p) === k)); ui.sheet('plantwhat', kinds.map((k) => [el('h3', {}, ui.t(k)), el('div', { cls: 'grid' }, s.seeds.filter((p) => L.kind(p) === k).map((p) => el('button', { type: 'button', cls: 'cell', 'data-plant': p, on: () => { ui.close(); L.plant(s, i, p); this.view.setBed(i, s.beds[i]); this.app.audio?.play('plant'); this.app.save(); this.goal(); this.bar(); } }, ui.pic(p), ui.t(PLANT[p]))))])); }
  about(i) { const ui = this.app.ui, s = this.s, b = s.beds[i]; if (!b.plant) return; ui.sheet(PLANT[b.plant], el('p', {}, ui.t(L.kind(b.plant))), el('p', { cls: 'dim' }, ui.t(L.guarded(s, i) ? ['Un’erba amara la tiene al fresco. Cresce da sola, di notte.', 'A bitter herb keeps it cool. It grows by itself, at night.'] : ['Ha bevuto. Cresce stanotte.', 'It has had its water. It grows tonight.'])), el('p', { style: 'margin-top:18px' }, el('button', { type: 'button', cls: 'soft', 'data-dig': true, on: () => { L.dig(s, i); this.view.setBed(i, s.beds[i]); this.app.save(); ui.close(); this.goal(); } }, ui.t('digup')))); }
  larder() { const ui = this.app.ui, s = this.s, have = Object.entries(s.store).filter(([, n]) => n > 0), cell = (p, n, t) => el('div', { cls: 'cell' }, ui.pic(p), t, el('b', {}, n)); ui.sheet('store', have.length || s.honey ? el('div', { cls: 'grid' }, have.map(([p, n]) => cell(p, n, ui.t(PLANT[p]))), s.honey ? cell('honey', s.honey, ui.t('honey')) : null) : el('p', { cls: 'dim' }, ui.t('empty'))); }
  market() {
    const ui = this.app.ui, s = this.s; if (!L.works(s).mercato) return ui.sheet('boat', el('p', {}, ui.t('nomarket'))); const again = () => { this.app.save(); this.sync(); this.market(); };
    ui.sheet('boat', el('p', { cls: 'dim' }, `${s.coins} ${ui.t('coins')}`), el('h3', {}, ui.t('orders')), el('div', { cls: 'list' }, s.orders.map((o, k) => el('div', {}, el('div', { cls: 'grow' }, ui.t(BUYER[o.who]), el('small', {}, Object.entries(o.want).map(([p, n]) => `${ui.t(PLANT[p])} ${Math.min(n, s.store[p] || 0)}/${n}`).join(' · '))), L.canSell(s, o) ? el('button', { type: 'button', cls: 'main', 'data-sell': k, on: () => { const c = L.sell(s, k); this.app.audio?.play('coin'); ui.toast([`+${c} monete`, `+${c} coins`]); again(); } }, `${ui.t('sell')} +${o.pay}`) : el('button', { type: 'button', cls: 'soft', on: () => { L.decline(s, k); again(); } }, ui.t('notthis')))), s.orders.length < 3 && el('p', { cls: 'dim' }, ui.t(['Altri ordini domattina.', 'More orders in the morning.']))),
      el('h3', {}, ui.t('ornaments')), el('div', { cls: 'list' }, Object.keys(L.ORN).map((o) => el('div', {}, ui.pic(o, 1), el('div', { cls: 'grow' }, ui.t(ORNN[o]), s.orn.includes(o) && el('small', {}, ui.t('owned'))), !s.orn.includes(o) && el('button', { type: 'button', cls: 'soft', 'data-buy': o, disabled: s.coins < L.price(s, o), on: () => { if (L.buy(s, o)) { this.app.audio?.play('build'); ui.close(); this.app.save(); this.sync(); const [x, z] = WHERE[o]; this.pan = { x: x, z: z * .4 }; this.frame(); this.jig(this.view.extra[o]); } } }, `${ui.t('buy')} · ${L.price(s, o)}`)))));
  }
  memories() {
    const ui = this.app.ui, s = this.s, next = L.nextMem(s), first = L.MEM.find((m) => !s.mem[m.id])?.id;
    ui.sheet('memories', el('div', { cls: 'list' }, L.MEM.map((m) => { const e = s.mem[m.id], open = e || m.id === next; return el('div', {}, el('div', { cls: 'grow' }, `${ROMAN[m.ch]}. ${open || m.id === first ? ui.t(PLACE[m.id]) : '…'}`, el('small', {}, e ? (e.read ? `${ui.t('read_')}: ${ui.t('l_' + e.read)}` : ui.t('listened')) : open ? ui.t(SUB[m.id]) : m.id === first ? ui.t('tomorrow') : ui.t('closed'))), open && el('button', { type: 'button', cls: e ? 'soft' : 'main', 'data-mem': m.id, on: () => { ui.close(); this.remember(m.id); } }, ui.t(e ? 'reopen' : 'open'))); })), s.end && !s.letter && null);
  }
  voices() { const ui = this.app.ui, s = this.s, now = this.waiting, list = [...(now ? [now] : []), ...[...s.beats].reverse()]; return [el('h3', {}, `${ui.t('beats')}: ${s.beats.length}/${L.BEATS.length}`), list.length ? el('div', { cls: 'list' }, list.map((id) => el('div', {}, el('div', { cls: 'grow' }, id === now ? L.BEATS.find((b) => b.id === id).who.map((w) => ui.t(NAME[w])).join(', ') : ui.t(BEAT[id]), id === now && el('small', {}, ui.t('beat_now'))), el('button', { type: 'button', cls: id === now ? 'main' : 'soft', 'data-beat': id, on: () => { ui.close(); this.beat(id); } }, ui.t(id === now ? 'beat_go' : 'reopen'))))) : el('p', { cls: 'dim' }, ui.t('beat_none'))]; }
  notebook() { const ui = this.app.ui, s = this.s, got = QUOTES.filter((q) => s.quotes.includes(q.id)); ui.sheet('book', ...this.voices(), el('h3', {}, `${ui.t('quotes')}: ${got.length}/${QUOTES.length}`), got.length ? got.map((q) => el('div', { cls: 'quote' }, el('p', { cls: 'fr', lang: 'fr' }, `« ${q.fr} »`), el('p', { cls: 'tr' }, [q.it, q.en][ui.lang]), el('p', { cls: 'src' }, ui.source(q)))) : el('p', {}, ui.t('q_none')), el('h3', {}, ui.t('notes')), NOTES.map((n) => el('p', {}, ui.t(n))), el('p', { cls: 'dim' }, 'fr.wikisource.org · Garnier 1877-79 · t. XXI')); }

  /* ---------- a memory, and how it is read ---------- */
  remember(id) { return this.busy ? null : this.alone(() => this.remember_(id)); }
  async remember_(id) {
    this.busy = true; const s = this.s, first = !s.mem[id]; const out = await playMemory(this.app, id).catch((e) => { console.error(e); this.app.ui.toast('broken'); return null; }); this.busy = false; if (!out) { this.sync(); return; }
    let read = null; const m = L.MEM.find((x) => x.id === id); if (m.seed) { const { READ } = await bring(new URL('../data/readings.js', import.meta.url).href); await this.talk(async () => { read = await this.reading(READ[id], out.seen, m, s); }); } const had = [...s.seeds]; if (out.cloth && first) s.cloth = out.cloth; const seed = L.remember(s, id, { read, gesture: out.gesture, seen: out.seen }); this.app.save(); this.sync(); for (const k in this.people) if (first) this.stand(k);
    if (seed && !had.includes(seed)) { await this.talk(() => this.plant(seed)); if (first && id === 'vestfalia') { this.app.ui.toast(['Per cambiare pianta, tocca un’aiuola già curata.', 'To change a plant, tap a bed that needs nothing.'], 4200); } }
    if (first) { const { AFTER } = await bring(new URL('../data/readings.js', import.meta.url).href); await wait(this.app.fast ? 1 : 900); await this.talk(async () => { await this.lines(AFTER[id]); }); this.sync(); }
  }
  /** A new plant goes where the player's finger says. */
  async plant(p) {
    const ui = this.app.ui, s = this.s, n = PLANT[p]; this.close = this.app.portrait ? [0, .3, 1.1, 5, 4.2] : [0, .3, 1.1, 6, 4.6]; this.frame(); this.setLens('candide'); this.tags = BEDS.map(([x, z]) => { const e = el('i', { cls: 'ring' }); $('#spots').append(e); return { e, p: [x, .3, z] }; });
    const i = await new Promise((ok) => { this.placing = ok; ui.task([`Dove? Tocca un’aiuola: ci va ${n[0]}. Quello che c’è lascia il posto.`, `Where? Tap a bed for the ${n[1]}. Whatever is there will make room.`], () => ok(L.spare(s, p)), el('p', { cls: 'line mute' }, ui.t(L.kind(p)))); }); this.placing = null; this.tags.forEach((t) => t.e.remove()); this.tags = [];
    L.settle(s, i, p); this.app.save(); this.view.setBed(i, s.beds[i]); this.view.bounce(i); this.app.audio?.play('plant'); this.app.audio?.play('seed'); this.people.candide.walk(BEDS[i][0], Math.min(4.15, BEDS[i][1] + .95), () => this.people.candide.face_(Math.PI), 4.2); await wait(this.app.fast ? 1 : 900);
  }
  /** Three acts, not three opinions. A reading is offered only if that lens was used. */
  async reading(R, seen, m, s) {
    const C = this.people.candide; this.focus(C); const got = s.mem[m.id]?.seeds || []; const list = [['candide', R.candide], ...['pangloss', 'martin'].filter((l) => seen.includes(l)).map((l) => [l, R[l]])].map(([k, t]) => ({ k, t, s: ((p) => [`${got.includes(k) ? 'già piantato' : 'seme'}: ${PLANT[p][0]}`, `${got.includes(k) ? 'already yours' : 'seed'}: ${PLANT[p][1]}`])(m.seed[k]) }));
    return this.app.ui.choose(list, R.ask);
  }

  /* ---------- supper, night, morning ---------- */
  supper() {
    const ui = this.app.ui, s = this.s, name = (k) => k === 'f' ? ui.t('anyf') : k === 'h' ? ui.t('anyh') : k === 'p' ? ui.t('anyp') : k === 'p3' ? ui.t('p3') : k === 'honey' ? ui.t('honey') : ui.t(PLANT[k]); const all = Object.keys(L.DISH).filter((d) => L.known(s, d)).sort((a, b) => L.canCook(s, b) - L.canCook(s, a));
    ui.sheet('supper', el('p', { cls: 'dim' }, ui.t(['Dopo cena si dorme, e l’orto cresce.', 'After supper comes sleep, and the garden grows.'])), el('div', { cls: 'list' }, all.map((d) => { const miss = L.missing(s, d); return el('div', {}, ui.pic(L.DISH[d].model || 'bread', 1), el('div', { cls: 'grow' }, ui.t(DISHN[d]), el('small', {}, miss.length ? `${ui.t('need')}: ${miss.map(([k, n]) => `${name(k)} ×${n}`).join(', ')}` : Object.entries(L.DISH[d].need).map(([k, n]) => `${name(k)} ×${n}`).join(', ') || ui.t('bread'), !s.dishes.includes(d) && ` · ${ui.t('new_')}`)), el('button', { type: 'button', cls: d === 'canditi' ? 'main' : 'soft', 'data-dish': d, disabled: miss.length > 0, on: () => { ui.close(); this.eat(d); } }, ui.t('cook'))); })));
  }
  seat() { const ids = ['candide', 'cunegonde', 'pangloss', 'martin', 'cacambo', 'vieille', 'paquette', 'giroflee'].filter((i) => this.people[i]); ids.forEach((id, i) => { const p = this.people[id]; p.path = p.turnTo = null; p.at(...SEATS[i]).pose('sit', id === 'martin' ? 'sour' : 'happy'); p.look([3.2, .8, -3.05]); }); this.close = this.app.portrait ? [3.2, 1.12, -3.0, 3.7, 3.4] : [3.2, .95, -3.0, 5, 3.4]; this.fixed = true; this.frame(); }
  plate(model) { const V = this.view, y = this.tableY; V.add('t_dish', model, 3.2, -3.05, 0, y, 1.25); V.add('t_bread', 'bread', 3.85, -3.0, .4, y, .8); V.add('t_jug', 'jug', 2.5, -3.1, 0, y, .8); [2.1, 2.85, 3.55, 4.3].forEach((x, i) => { V.add('t_c' + i, 'cup', x, -3.32, 0, y); V.add('t_p' + i, 'plate', x + .02, -2.78, 0, y); }); }
  clear() { for (const n in this.view.extra) if (n.startsWith('t_')) this.view.drop(n); this.fixed = false; this.close = null; for (const id in this.people) { this.people[id].look(null); this.stand(id); } }
  /** Between supper and morning, or between a memory and what follows it, nothing else can be started. */
  async alone(fn) { if (this.lock) return; this.lock = true; document.body.classList.add('alone'); try { return await fn(); } finally { this.lock = false; document.body.classList.remove('alone'); } }
  eat(d) { return this.alone(() => this.eat_(d)); }
  async eat_(d) {
    const s = this.s, r = L.cook(s, d); if (!r) return; if (d === 'canditi' && !s.end) return this.finale('cena'); this.setLens('candide');
    await this.app.ui.veil('', async () => { this.hour = 'sera'; this.view.hour('sera', true); this.seat(); this.plate(L.DISH[d].model || 'bread'); this.frame(true); });
    const talk = r.first ? SUPPER[d] : AGAIN[(s.again = (s.again ?? -1) + 1) % AGAIN.length]; await this.talk(async () => { this.fixed = true; this.seat(); await this.lines(talk.length ? talk : AGAIN[0]); this.fixed = false; }); await this.sleep();
  }
  async sleep() {
    const s = this.s; let n; this.view.hour('notte'); this.app.audio?.mood('notte'); await wait(this.app.fast ? 1 : 900); n = L.night(s); this.app.save(); const bits = (i) => [n.grown && [`${n.grown} aiuole cresciute`, `${n.grown} beds have grown`][i], n.honey && [`miele: +${n.honey}`, `honey: +${n.honey}`][i], n.martin && [`Martin ha strappato le erbacce, brontolando`, `Martin pulled the weeds, grumbling`][i]].filter(Boolean).join(' · ');
    await this.app.ui.veil([`Giorno ${s.day}`, `Day ${s.day}`], () => { this.hour = 'mattina'; this.clear(); this.view.hour('mattina', true); this.sync(); this.frame(true); $('#where').textContent = this.when(); }, 1100, [bits(0), bits(1)]); this.app.audio?.mood('orto'); if (s.end && !s.letter && s.day > s.end.day + 1) await this.finale('lettera');
    if (L.finaleStep(s) === 'turco') this.visitor();
  }
  /** The game was closed between the dervish and the old Turk: the walk home goes on. */
  visitor() { if (!this.busy) return this.alone(() => this.finale('turco')); }
  async finale(k) { const { finale } = await bring(new URL('../scenes/finale.js', import.meta.url).href); await finale(this, k); }

  update(dt) {
    this.view.update(dt); for (const id in this.people) this.people[id].update(dt); for (const id in this.guest || {}) this.guest[id].update(dt); const t = this.view.t;
    if (this.light && !this.app.calm) this.box.scale.setScalar(1 + .025 * Math.sin(t * 3)); else this.box.scale.setScalar(1); this.box.position.y = this.light && !this.app.calm ? Math.abs(Math.sin(t * 1.5)) * .03 : 0;
    this.flying = this.flying.filter((f) => { f.t -= dt; const k = Math.max(0, f.t / f.T); if (f.jig) { f.o.scale.setScalar(f.jig * (1 + .1 * Math.sin((1 - k) * Math.PI * 3) * k)); if (f.t <= 0) { f.o.scale.setScalar(f.jig); f.o.userData.jig = 0; } return f.t > 0; } if (f.fall) { f.o.position.y -= f.fall * dt; } else if (!f.still) { f.o.position.y += dt * 2.6; f.o.rotation.y += dt * 5; f.o.scale.setScalar(f.s * k + .001); } if (f.t <= 0) f.o.removeFromParent(); return f.t > 0; });
    for (const g of this.tags || []) { const s = this.app.stage.screen(g.p); g.e.style.left = s.x + 'px'; g.e.style.top = s.y + 'px'; }
    this.tick?.(dt); this.hover();
    // bees go from ripe flowers to their neighbours
    if (this.on && !this.app.calm) { const F = this.s.beds.map((b, i) => [b, i]).filter(([b]) => b.plant && L.kind(b.plant) === 'f' && b.stage > 1); this.bees ||= []; while (this.bees.length < Math.min(4, F.length)) { const o = this.cose.make('bee'); o.castShadow = false; this.view.root.add(o); this.bees.push({ o, k: this.bees.length }); } while (this.bees.length > Math.min(4, F.length)) this.view.root.remove(this.bees.pop().o); this.bees.forEach((b, k) => { const i = F[k % F.length][1], N = L.near(i), j = N[Math.floor(t / 7 + k) % N.length], u = .5 - .5 * Math.cos(((t / 3.5 + k) % 2) * Math.PI), x = BEDS[i][0] + (BEDS[j][0] - BEDS[i][0]) * u, z = BEDS[i][1] + (BEDS[j][1] - BEDS[i][1]) * u, px = b.o.position.x; b.o.position.set(x + Math.sin(t * 5 + k * 2) * .14, .85 + Math.sin(t * 7 + k) * .1, z + Math.cos(t * 4 + k) * .14); b.o.rotation.y = b.o.position.x > px ? 0 : Math.PI; }); }
  }
}
