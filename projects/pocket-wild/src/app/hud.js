// Everything drawn over the world while playing: bars, buttons, floating marks and the drawing page.
import { L, T } from './i18n.js';
import { G, IC } from './icons.js';
import { SP, ELEMENTS } from '../data/species.js';
import { ITEMS, BUILDINGS } from '../data/items.js';
import { QUESTS } from '../data/quests.js';
import { REGIONS } from '../data/regions.js';
import { OUTLINES } from '../data/outlines.js';
import { xpNext } from '../sim/sim.js';
import { HOME } from '../sim/world.js';
import { clamp } from '../sim/rng.js';

const $ = (s, r = document) => r.querySelector(s);
const ACT = { draw: 'book', feed: 'heart', ride: 'saddle', dismount: 'down', pet: 'heart', page: 'book', chest: 'lock', bag: 'bag', lume: 'flame', travel: 'map', talk: 'talk', door: 'door', station: 'hammer', lamp: 'flame', harvest: 'hand', collect: 'hand' };

export class Hud {
  constructor(app) {
    this.app = app;
    this.el = $('#hud');
    this.el.innerHTML = `
      <div id="tl"><div id="face"><b id="lvl"></b></div><div id="bars"><div class="bar hp"><i></i><span></span></div><div class="bar fd"><i></i></div><div class="bar st"><i></i></div><div class="bar xp"><i></i></div></div></div>
      <button id="ally" data-do="crew"></button>
      <div id="goal"><span id="arrow">${G('up')}</span><span id="gt"></span><span id="gd"></span></div>
      <div id="tr"><button data-do="build" id="bbuild">${G('hammer')}</button><button data-do="bag">${G('bag')}</button><button data-do="menu">${G('book')}</button><button data-do="pause">${G('pause')}</button></div>
      <div id="boss"><b></b><div class="bar"><i></i></div></div>
      <div id="raid"></div>
      <div id="toasts" role="status" aria-live="polite"></div><div id="gains"></div>
      <div id="title2"></div><div id="tip"></div>
      <div id="btns"><button id="b-act"><span class="gi"></span><em></em></button>
        <button id="b-attack" aria-label="attack">${G('brush')}</button><button id="b-dodge" aria-label="dodge">${G('dodge')}</button><button id="b-jump" aria-label="jump">${G('jump')}</button><button id="b-skill" aria-label="skill"><span class="gi"></span><s></s></button><button id="b-throw" aria-label="throw">${G('jar')}<u></u></button></div>
      <div id="marks"></div><div id="hurtv"></div>`;
    this.q = Object.fromEntries(['lvl', 'ally', 'goal', 'arrow', 'gt', 'gd', 'boss', 'raid', 'toasts', 'gains', 'title2', 'tip', 'btns', 'marks', 'hurtv', 'bbuild', 'b-act', 'b-attack', 'b-dodge', 'b-jump', 'b-skill', 'b-throw'].map((i) => [i, $('#' + i)]));
    this.bars = Object.fromEntries(['hp', 'fd', 'st', 'xp'].map((k) => [k, $(`.bar.${k} i`)]));
    this.hpt = $('.bar.hp span');
    for (const k of ['attack', 'dodge', 'jump', 'skill', 'throw', 'act']) {
      const b = this.q['b-' + k];
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* synthetic */ } b.classList.add('dn'); app.input.press(k, true); });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { b.classList.remove('dn'); app.input.press(k, false); });
      b.addEventListener('click', (e) => { if (e.detail === 0) app.input.tap[k] = true; }); // keyboard and assistive tech
    }
    this.pool = []; this.live = []; this.memo = {}; this.gain = new Map(); this.tipQ = []; this.f = 0;
    this.drawUI();
  }

  set(k, v, fn) { if (this.memo[k] !== v) { this.memo[k] = v; fn(v); } }
  bar(k, v) { v = Math.round(clamp(v, 0, 1) * 200) / 200; this.set('b' + k, v, () => { this.bars[k].style.transform = `scaleX(${v})`; }); }

  // ------------------------------------------------------------ every frame
  frame(sim, view, dt) {
    this.marks(sim, view, dt);
    if (sim.draw || this.wasDraw) this.drawFrame(sim, view, dt);
    if (this.f++ % 5) return;
    const P = sim.P, S = sim.S, q = this.q, a = sim.ally;
    this.set('lv', P.lvl, (v) => { q.lvl.textContent = v; });
    this.bar('hp', P.hp / sim.maxHp); this.bar('fd', P.food / 100); this.bar('st', P.stam / 100); this.bar('xp', P.xp / xpNext(P.lvl));
    this.set('hpt', Math.max(0, Math.ceil(P.hp)), (v) => { this.hpt.textContent = v; });
    this.set('low', P.hp < sim.maxHp * 0.3 || sim.cold > 0, (v) => q.hurtv.classList.toggle('low', v));
    this.set('stv', P.stam < 99, (v) => this.bars.st.parentElement.classList.toggle('on', v));
    this.set('hungry', P.food < 20, (v) => this.bars.fd.parentElement.classList.toggle('warn', v));
    this.set('ally', a ? a.sp + a.lvl : S.crew.length ? 'none' : '', (v) => { q.ally.hidden = !v; q.ally.innerHTML = a ? `${IC(a.sp)}<div class="bar"><i></i></div><b>${a.lvl}</b>` : G('paw'); this.ab = $('.bar i', q.ally); });
    if (a && this.ab) this.set('ahp', Math.round(a.hp / a.max * 50), (v) => { this.ab.style.transform = `scaleX(${v / 50})`; });
    // goal and compass
    const g = QUESTS[S.quest];
    if (g) {
      const n = g.n?.(sim), txt = L(g.text) + (n ? `  ${n[0]}/${n[1]}` : '');
      this.set('gt', txt, (v) => { q.gt.textContent = v; });
      const to = g.at?.(sim);
      if (to) {
        const dx = to.x - P.x, dz = to.z - P.z, d = Math.hypot(dx, dz), rel = view.camYaw - Math.atan2(dx, dz);
        this.set('gd', d < 6 ? '' : Math.round(d) + ' m', (v) => { q.gd.textContent = v; });
        this.set('ga', d < 6 ? 'x' : Math.round(rel * 20), (v) => { q.arrow.style.visibility = v === 'x' ? 'hidden' : ''; q.arrow.style.transform = `rotate(${v / 20}rad)`; });
      } else { this.set('gd', '', () => { q.gd.textContent = ''; }); this.set('ga', 'x', () => { q.arrow.style.visibility = 'hidden'; }); }
    }
    // buttons
    const c = this.ctx = sim.context(), key = c ? c.kind + (c.b?.id || '') + (c.m?.sp || '') + (c.need || '') + (S.base.lamp ? 1 : 0) + (sim.S.lang || '') : '';
    this.set('act', key, () => {
      q['b-act'].classList.toggle('on', !!c);
      if (!c) return;
      $('.gi', q['b-act']).innerHTML = G(c.kind === 'chest' && !c.need ? 'bag' : ACT[c.kind] || 'hand');
      $('em', q['b-act']).textContent = c.kind === 'feed' ? T('act_feed', L(ITEMS[c.m.d.diet].name).toLowerCase()) : c.kind === 'station' ? T('act_station', L(BUILDINGS[c.b.type].name)) : c.kind === 'lamp' && !S.base.lamp ? T('act_light') : T('act_' + c.kind);
    });
    const foe = sim.nearestFoe(P.x, P.z, 3.6), nd = foe ? null : sim.nodeNear();
    this.set('atk', foe || !nd ? 'brush' : { tree: 'axe', rock: 'pick', bush: 'hand' }[nodeKind(nd)], (v) => { q['b-attack'].innerHTML = G(v); });
    const fly = P.mount?.d.ride.type === 'fly';
    this.set('mnt', P.mount ? (fly ? 'fly' : 'ride') : '', (v) => { q.btns.dataset.mount = v; q['b-dodge'].innerHTML = G(v === 'fly' ? 'down' : 'dodge'); });
    this.set('skl', a ? a.sp : '', (v) => { q['b-skill'].hidden = !v; if (v) $('.gi', q['b-skill']).innerHTML = IC(v); q['b-skill'].style.setProperty('--el', v ? ELEMENTS[a.el].color : '#fff'); });
    if (a) this.set('skc', Math.ceil(clamp(a.skillCd / a.d.skill.cd, 0, 1) * 24), (v) => { q['b-skill'].style.setProperty('--cd', v / 24); q['b-skill'].classList.toggle('ready', !v); });
    this.set('jars', S.inv.barattolo || 0, (v) => { q['b-throw'].hidden = !v; $('u', q['b-throw']).textContent = v; });
    this.set('bb', S.base.lamp > 0 && Math.hypot(P.x - HOME.x, P.z - HOME.z) < 34 && !P.mount, (v) => { q.bbuild.hidden = !v; });
    // boss and raid
    const b = sim.boss;
    this.set('bossn', b ? b.id : 0, () => { q.boss.classList.toggle('on', !!b); if (b) $('b', q.boss).textContent = L(b.d.name); });
    if (b) this.set('bosshp', Math.round(b.hp / b.max * 200), (v) => { $('.bar i', q.boss).style.transform = `scaleX(${v / 200})`; });
    const r = sim.raid;
    this.set('raid', r ? (r.t < 0 ? Math.ceil(-r.t) : `${r.wave}/${r.waves} · ${sim.mobs.filter((m) => m.side === 'raid').length}`) + '|' + Math.round(S.base.hp / sim.base.lampHp * 100) : '', (v) => { q.raid.classList.toggle('on', !!v); if (v) { const [x, h] = v.split('|'); q.raid.innerHTML = `${G('flame')}<b>${x}</b><div class="bar"><i style="transform:scaleX(${h / 100})"></i></div>`; } });
  }

  // ------------------------------------------------------------ messages
  toast(txt, cls = '', ms = 2600) {
    const t = this.q.toasts;
    for (const o of t.children) if (o.textContent === txt) return;
    while (t.children.length > 2) t.firstChild.remove();
    const e = document.createElement('div');
    e.className = 'toast ' + cls; e.innerHTML = txt;
    t.append(e);
    setTimeout(() => { e.classList.add('bye'); setTimeout(() => e.remove(), 350); }, ms);
  }
  item(id, n) {
    const now = this.gain.get(id);
    if (now) { now.n += n; now.e.lastChild.textContent = '+' + now.n; clearTimeout(now.t); now.t = setTimeout(now.end, 1800); return; }
    const e = document.createElement('div');
    e.className = 'gain'; e.innerHTML = `${IC(id)}<span>${L(ITEMS[id].name)}</span><b>+${n}</b>`;
    this.q.gains.append(e);
    const o = { n, e, end: () => { e.classList.add('bye'); this.gain.delete(id); setTimeout(() => e.remove(), 300); } };
    o.t = setTimeout(o.end, 1800);
    this.gain.set(id, o);
  }
  big(a, b, ms = 3200) { const e = this.q.title2; e.innerHTML = `<h2>${a}</h2><p>${b || ''}</p>`; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); clearTimeout(this.bt); this.bt = setTimeout(() => e.classList.remove('on'), ms); }
  tip(k, ms = 7000) {
    const s = this.app.sim.S; s.tips ||= {};
    if (s.tips[k]) return;
    s.tips[k] = 1;
    this.tipQ.push([T(k), ms]);
    if (!this.tipOn) this.nextTip();
  }
  nextTip() { const n = this.tipQ.shift(); this.tipOn = !!n; this.q.tip.classList.toggle('on', !!n); if (n) { this.q.tip.textContent = n[0]; setTimeout(() => { this.q.tip.classList.remove('on'); setTimeout(() => this.nextTip(), 500); }, n[1]); } }

  // ------------------------------------------------------------ marks in the world
  mark(html, x, y, z, cls, life = 0.9, rise = 1) {
    if (this.live.length > 26) return;
    const e = this.pool.pop() || document.createElement('span');
    e.className = 'mk ' + cls; e.innerHTML = html;
    if (!e.parentNode) this.q.marks.append(e);
    this.live.push({ e, x: x + (Math.random() - 0.5) * 0.5, y, z, t: 0, life, rise });
  }
  marks(sim, view, dt) {
    let n = 0;
    for (const m of this.live) {
      m.t += dt;
      const p = m.t < m.life && view.project(m.x, m.y + m.rise * m.t / m.life, m.z);
      if (!p) { m.e.className = 'mk off'; m.e.style.transform = 'translate(-999px,0)'; this.pool.push(m.e); continue; }
      const k = m.t / m.life;
      m.e.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-50%) scale(${(k < 0.15 ? 0.6 + k * 4 : 1.2 - 0.2 * k).toFixed(2)})`;
      m.e.style.opacity = p.on ? (k > 0.7 ? (1 - k) / 0.3 : 1) : 0;
      this.live[n++] = m;
    }
    this.live.length = n;
    // tags over nearby creatures
    this.tags ||= [];
    let i = 0;
    if (!sim.draw && !this.app.panelOpen) for (const m of sim.mobs) {
      if (m.boss || m.ridden) continue;
      const d = Math.hypot(m.x - sim.P.x, m.z - sim.P.z), foe = m.side === 'wild' || m.side === 'raid';
      let html = '', cls = '';
      if (foe && d < 15) {
        if (m.st === 'dazed') { cls = 'dz'; html = '★'; } else if (m.stained && (m.target || m.hp < m.max)) { cls = 'foe'; html = 'hp'; } else if (!m.blot && !m.stained && d < 7) { cls = m.calm > 0 ? 'calm' : 'wildn'; html = m.calm > 0 ? '♥'.repeat(Math.ceil(m.calm * 3)) : `${L(m.d.name)} ${m.lvl}`; }
      } else if (m.side === 'crew' && d < 16 && m.emo) { cls = 'emo'; html = EMO[m.emo] || ''; } else if (m.side === 'npc' && d < 12) { cls = 'emo'; html = G('talk'); }
      if (!html || i >= 12) continue;
      const p = view.project(m.x, m.y + (m.d.h || 1) * (m.scale || 1) + (m.hover || 0) + 0.45, m.z);
      if (!p.on) continue;
      let t = this.tags[i];
      if (!t) { t = this.tags[i] = document.createElement('span'); this.q.marks.append(t); }
      if (html === 'hp') { if (t.h !== 'hp') { t.innerHTML = '<b></b><i><u></u></i>'; t.h = 'hp'; } const lv = String(m.lvl); if (t.lv !== lv) { t.firstChild.textContent = lv; t.lv = lv; } t.lastChild.firstChild.style.transform = `scaleX(${clamp(m.hp / m.max, 0, 1).toFixed(2)})`; t.style.setProperty('--el', m.el ? ELEMENTS[m.el].color : '#7b5bb5'); } else if (t.h !== html) { t.innerHTML = html; t.h = html; t.lv = null; }
      if (t.className !== 'tag ' + cls) t.className = 'tag ' + cls;
      t.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`;
      i++;
    }
    for (; i < this.tags.length; i++) if (this.tags[i].className !== 'tag off') this.tags[i].className = 'tag off';
  }

  // ------------------------------------------------------------ the page
  drawUI() {
    const d = (this.dw = $('#draw'));
    d.innerHTML = `<canvas></canvas><div id="dhint"></div><div id="dtime"><i></i></div><div id="dsp"></div><button id="dquit">${G('x')}<span></span></button>`;
    this.cv = $('canvas', d); this.g = this.cv.getContext('2d');
    this.pen = [];
    let on = null;
    const pos = (e) => [(e.clientX - this.box.x) / this.box.s, (e.clientY - this.box.y) / this.box.s];
    this.cv.addEventListener('pointerdown', (e) => { on = e.pointerId; try { this.cv.setPointerCapture(on); } catch { /* synthetic */ } this.pen.push(pos(e)); e.preventDefault(); });
    this.cv.addEventListener('pointermove', (e) => { if (e.pointerId !== on) return; for (const q of e.getCoalescedEvents?.() || [e]) this.pen.push(pos(q.clientX === undefined ? e : q)); });
    for (const k of ['pointerup', 'pointercancel']) this.cv.addEventListener(k, (e) => { if (e.pointerId === on) { on = null; this.pen.push(null); } });
    $('#dquit').addEventListener('click', () => { this.cancel = true; });
  }
  layoutDraw(view) {
    const W = innerWidth, H = innerHeight, land = W > H, s = Math.min(W * (land ? 0.62 : 0.92), H * (land ? 0.84 : 0.56)), dpr = Math.min(2, devicePixelRatio || 1);
    this.box = { s, x: (W - s) / 2, y: land ? (H - s) / 2 + H * 0.02 : H * 0.42 - s / 2 };
    this.cv.width = W * dpr; this.cv.height = H * dpr; this.dpr = dpr;
    view.page = { h: s / H, y: (this.box.y + s / 2) / H };
  }
  takePen() { const p = this.pen; this.pen = []; const c = this.cancel; this.cancel = false; return { pen: p.length ? p : null, cancel: c }; }

  drawFrame(sim, view, dt) {
    const d = sim.draw;
    if (!!d !== !!this.wasDraw) {
      this.wasDraw = !!d; this.dw.classList.toggle('on', !!d); document.body.classList.toggle('drawing', !!d);
      if (d) { this.pen = []; this.cancel = false; this.layoutDraw(view); this.dt = 0; $('#dsp').innerHTML = `<b>${L(d.m.d.name)}</b> ${T('lvl', d.m.lvl)}`; $('#dquit span').textContent = T('quit'); }
    }
    if (!d) return;
    this.dt += dt;
    const g = this.g, { x, y, s } = this.box, k = Math.min(1, this.dt * 3.2), ease = 1 - Math.pow(1 - k, 3);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, innerWidth, innerHeight);
    g.save();
    const hold = d.phase === 'hold', beat = hold ? Math.exp(-d.beatT * 5) : 0;
    g.translate(x + s / 2, y + s / 2 + (1 - ease) * innerHeight * 0.4); g.rotate((1 - ease) * -0.3); g.scale(1 + beat * 0.035, 1 + beat * 0.035); g.translate(-s / 2, -s / 2);
    // paper, transparent enough to see the living creature through it
    g.globalAlpha = 0.34 * ease; g.fillStyle = ['#fffdf5', '#fffdf5', '#fff3dd', '#ffe9a6'][d.page] || '#fffdf5'; g.shadowColor = 'rgba(40,30,60,.5)'; g.shadowBlur = 24; rough(g, s); g.fill(); g.shadowBlur = 0;
    g.globalAlpha = 0.9 * ease; g.strokeStyle = '#5b4a63'; g.lineWidth = 2.5; g.stroke();
    g.globalAlpha = 0.25; g.lineWidth = 1; g.strokeStyle = '#6b86c4';
    for (let i = 1; i < 9; i++) { g.beginPath(); g.moveTo(s * 0.03, s * i / 9); g.lineTo(s * 0.97, s * i / 9); g.stroke(); }
    // guide still to trace, then the inked part
    g.globalAlpha = 1; g.lineCap = g.lineJoin = 'round';
    const n = d.n, line = (a, b) => { g.beginPath(); for (let i = a; i <= b; i++) { const p = d.at(i); if (i === a) g.moveTo(p[0] * s, p[1] * s); else g.lineTo(p[0] * s, p[1] * s); } };
    if (!hold) {
      line(d.done, n); g.setLineDash([2, s * 0.024]); g.lineWidth = s * 0.017; g.strokeStyle = 'rgba(255,255,255,.95)'; g.stroke(); g.lineWidth = s * 0.0105; g.strokeStyle = 'rgba(70,45,90,.95)'; g.stroke(); g.setLineDash([]);
    }
    if (d.done > 0 || hold) { line(0, hold ? n : d.done); g.lineWidth = s * 0.024; g.strokeStyle = '#fff'; g.stroke(); g.lineWidth = s * 0.014; g.strokeStyle = hold ? '#e8842c' : '#33264a'; g.stroke(); }
    if (!hold && d.line.length > 1) { g.beginPath(); d.line.slice(-26).forEach((p, i) => (i ? g.lineTo(p[0] * s, p[1] * s) : g.moveTo(p[0] * s, p[1] * s))); g.lineWidth = s * 0.008; g.strokeStyle = 'rgba(240,120,60,.7)'; g.stroke(); }
    if (!hold) { // where to put the finger, and which way to go
      const p = d.at(d.done), q = d.at(d.done + 3), pl = 1 + 0.25 * Math.sin(this.dt * 7), r = s * 0.027 * (d.pen ? 0.8 : pl);
      g.beginPath(); g.arc(p[0] * s, p[1] * s, r, 0, 7); g.fillStyle = '#ff8a3d'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke();
      if (!d.pen) { const f = (this.dt * 0.9) % 1, z = d.at(Math.floor(d.done + 1 + f * 7)); void q; g.globalAlpha = 1 - f; g.beginPath(); g.arc(z[0] * s, z[1] * s, s * 0.018, 0, 7); g.fillStyle = '#ff8a3d'; g.fill(); g.globalAlpha = 1; }
    } else for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(s * (0.42 + i * 0.08), s * 0.945, s * 0.018, 0, 7); g.fillStyle = i < d.beat ? '#ff8a3d' : 'rgba(80,60,90,.25)'; g.fill(); }
    g.restore();
    const left = clamp(d.left / d.limit, 0, 1);
    $('#dtime i').style.transform = `scaleX(${hold ? 1 : left})`; $('#dtime').classList.toggle('hot', !hold && left < 0.35); $('#dtime').style.opacity = hold ? 0 : 1;
    this.set('dh', hold ? T('hold') : left < 0.35 ? T('tracefast') : T('trace'), (v) => { $('#dhint').textContent = v; });
    $('#dquit').hidden = hold;
  }
  clearMemo() { this.memo = {}; for (const t of this.tags || []) t.h = null; }
}

const EMO = { zzz: 'z z z', hungry: '…🍒?', yum: '♥', love: '♥♥', sad: '☁', scared: '!!' };
const rough = (g, s) => { g.beginPath(); g.moveTo(6, 3); g.lineTo(s * 0.4, 0); g.lineTo(s - 4, 5); g.lineTo(s + 1, s * 0.5); g.lineTo(s - 5, s - 3); g.lineTo(s * 0.55, s + 1); g.lineTo(3, s - 5); g.lineTo(0, s * 0.45); g.closePath(); };
import { NODES } from '../data/items.js';
const nodeKind = (n) => NODES[n.type].kind;
export { OUTLINES, REGIONS, SP };
