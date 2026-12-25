/* Monitor, instrument tray, breath button, crew lines. DOM only. */
import { t, L } from './i18n.js';
import { ART, CREW } from '../data/crew.js';
import { FACES } from '../data/story.js';
import { clamp } from '../sim/geom.js';

const $ = (s) => document.querySelector(s);
export class Hud {
  constructor(on) { this.on = on; this.el = $('#hud'); this.ecg = $('#ecg'); this.eg = this.ecg.getContext('2d'); this.trace = new Float32Array(120); this.ti = 0; this.q = []; this.lineT = 0; this.last = {};
    $('#hold').addEventListener('pointerdown', (e) => { e.preventDefault(); on.hold(); }); $('#pause').addEventListener('click', () => on.pause());
    $('#hold').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); on.hold(); } });
    $('#bed').addEventListener('click', () => on.bed());
    $('#line').addEventListener('click', () => { this.lineT = 0; }); }
  open(op, { left, keep }) {
    this.op = op; this.el.hidden = false; document.body.classList.toggle('left', left); document.body.classList.add('playing'); if (!keep) { this.q = []; this.lineT = 0; $('#line').hidden = true; } $('#bed').hidden = true; $('#choice').hidden = true; $('#crisis').hidden = true; this.last = {};
    const tr = $('#tray'); tr.innerHTML = ''; this.btn = {};
    for (const id of op.def.tools) { const b = document.createElement('button'); b.type = 'button'; b.className = 'tool'; b.dataset.tool = id; b.setAttribute('aria-label', t(id)); b.innerHTML = `<img src="${ART}tool_${id}.webp" alt="" draggable="false"><span>${t(id)}</span>`; b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.on.tool(id); }); b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.on.tool(id); } }); tr.append(b); this.btn[id] = b; }
    tr.style.setProperty('--n', op.def.tools.length); $('#hold').hidden = !op.breath.canHold && !op.def.song; $('#hold').classList.toggle('mute', !op.breath.canHold); this.tool(op.tool);
  }
  close() { this.el.hidden = true; document.body.classList.remove('playing'); }
  tool(id) { for (const [k, b] of Object.entries(this.btn)) { b.classList.toggle('on', k === id); b.setAttribute('aria-pressed', k === id); } }
  phase(p) { $('#goalbox').hidden = p.type === 'choice'; $('#goal').textContent = L(p.goal || p.ask); $('#goal').classList.remove('in'); void $('#goal').offsetWidth; $('#goal').classList.add('in'); for (const [k, b] of Object.entries(this.btn)) b.classList.toggle('want', this.op.lv.hint > 0 && k === p.tool); if (p.say) this.say(p.say[0], [p.say[1], p.say[2]]); }
  say(who, text) { this.q = [{ who, text }]; this.lineT = Math.min(this.lineT, this.lineS > 2.4 ? .01 : 1.5); }
  nextLine() { const n = this.q.shift(), e = $('#line'); if (!n) { e.hidden = true; return; } const c = CREW[n.who], s = L(n.text); e.hidden = false; e.className = ''; void e.offsetWidth; e.className = 'in'; $('#lineface').src = `${ART}face_${c?.face || n.who}.webp`; $('#linename').textContent = L(c?.short || FACES[n.who]); $('#linetext').textContent = s; this.lineT = 2.2 + s.length * .052; this.lineS = 0; }
  toast(text, bad) { const e = $('#toast'); e.textContent = text; e.className = bad ? 'bad in' : 'in'; clearTimeout(this.tt); this.tt = setTimeout(() => { e.className = ''; }, 2300); }
  choice(c, pick) {
    const e = $('#choice'); e.hidden = false; $('#choiceask').textContent = L(c.ask); $('#choiceface').src = `${ART}face_${CREW[c.who]?.face || c.who}.webp`; const o = $('#choiceopts'); o.innerHTML = '';
    c.options.forEach((q, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'opt'; b.innerHTML = '<b></b><small></small>'; b.firstChild.textContent = L(q.label); b.lastChild.textContent = L(q.detail); b.addEventListener('click', () => { e.hidden = true; pick(i); }); o.append(b); });
  }
  update(op, dt, duo) {
    if (duo) { const o = duo.other, e = $('#bed'); if (this.last.bed !== o) { this.last.bed = o; $('#bedface').src = `${ART}face_${o.def.patient.face}.webp`; e.setAttribute('aria-label', `${t('goBed')} ${o.def.patient.name}`); } e.hidden = !!o.over; $('#bedlife').style.transform = `scaleX(${clamp(o.st / 100)})`; e.classList.toggle('low', o.st < 45); }
    if (this.lineT > 0) { this.lineT -= dt; this.lineS += dt; if (this.lineT <= 0) this.nextLine(); } else if (this.q.length) this.nextLine();
    const b = op.breath, put = (k, v, f) => { if (this.last[k] !== v) { this.last[k] = v; f(v); } };
    put('hr', Math.round(op.hr), (v) => { $('#hr').textContent = v || '--'; }); put('o2', Math.round(b.o2), (v) => { $('#o2').textContent = v; $('#mon').classList.toggle('lowo2', v < 90); $('#hold').classList.toggle('low', v < 89); });
    put('st', Math.round(op.st), (v) => { $('#life').style.transform = `scaleX(${clamp(v / 100)})`; $('#life').className = v > 60 ? '' : v > 32 ? 'mid' : 'low'; $('#cap').style.left = `${clamp(op.cap, 0, 100)}%`; });
    put('held', b.held, (v) => { $('#hold').classList.toggle('on', v); $('#holdlabel').textContent = t(v ? 'breathe' : 'hold'); $('#hold').setAttribute('aria-pressed', v); });
    put('cool', b.cool > 0 && !b.held, (v) => $('#hold').classList.toggle('cool', v));
    $('#lung').style.transform = `scale(${(.52 + Math.min(1.3, b.v) * .4).toFixed(3)})`; $('#o2ring').style.strokeDashoffset = (276.5 * (1 - clamp((b.o2 - 80) / 18))).toFixed(1); put('quiet', b.still, (v) => $('#hold').classList.toggle('quiet', v));
    put('prog', Math.round(op.progress() * 50), (v) => { $('#prog').style.transform = `scaleX(${v / 50})`; });
    // trace
    const n = this.trace.length; this.acc = (this.acc || 0) + dt * 52; while (this.acc > 1) { this.acc--; const p = op.beatPh; let v = 0; if (!op.heartOff && !op.crisis) v = p < .06 ? p / .06 * .22 : p < .10 ? -.18 : p < .145 ? 1 : p < .19 ? -.34 : p > .34 && p < .52 ? .26 * Math.sin((p - .34) / .18 * Math.PI) : 0; else v = Math.sin(op.t * 30) * .03; this.trace[this.ti = (this.ti + 1) % n] = v; }
    const g = this.eg, W = this.ecg.width, H = this.ecg.height; g.clearRect(0, 0, W, H); g.lineWidth = 2.6; g.strokeStyle = op.st > 40 ? '#8df0b4' : '#ff8a72'; g.beginPath(); for (let i = 1; i < n; i++) { const v = this.trace[(this.ti + 1 + i) % n], x = i / (n - 1) * W, y = H * .66 - v * H * .5; i > 1 ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    if (op.crisis) { const c = op.crisis, ph = (c.t / c.beat) % 1; $('#crisisring').style.transform = `scale(${(1.9 - ph * .9).toFixed(3)})`; put('cok', c.ok, (v) => { $('#crisisdots').textContent = '●'.repeat(v) + '○'.repeat(Math.max(0, c.need - v)); }); }
  }
  crisis(on, text) { $('#crisis').hidden = !on; if (on) { $('#crisistext').textContent = text; this.last.cok = -1; } }
}
