/* 2D layer above the field: targets, gauges and small particles.
   Everything a player must read at the point of work is drawn here. */
import { stitchDot, grip, open } from '../sim/goals.js';
import { slitToField, clamp } from '../sim/geom.js';

const C = { mark: '#fdf3dc', cool: '#7fe0ea', warm: '#ffc26b', bad: '#ff6b57', good: '#9cf0b0' };

export class Overlay {
  constructor(canvas, stage) { this.c = canvas; this.g = canvas.getContext('2d'); this.st = stage; this.parts = []; this.t = 0; this.flash = 0; this.floats = []; this.reduced = false; }
  resize() { const d = Math.min(2, devicePixelRatio || 1); this.c.width = this.st.w * d; this.c.height = this.st.h * d; this.d = d; }
  p(x, y) { const q = this.st.toScreen(x + this.m.x, y + this.m.y, this.z); return q; }
  ring(x, y, r, col, w = 2, dash, a = 1, rot = 0) { const g = this.g; g.save(); g.globalAlpha = a; g.lineWidth = w + 2.4; g.strokeStyle = 'rgba(8,20,26,.42)'; g.setLineDash(dash || []); g.lineDashOffset = rot; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.lineWidth = w; g.strokeStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.restore(); }
  arc(x, y, r, k, col, w = 4) { const g = this.g; g.lineCap = 'round'; g.lineWidth = w + 3; g.strokeStyle = 'rgba(6,18,24,.6)'; g.beginPath(); g.arc(x, y, r, 2.6, 2.6 + 4.2); g.stroke(); if (k > .01) { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); g.arc(x, y, r, 2.6, 2.6 + 4.2 * clamp(k)); g.stroke(); } g.lineCap = 'butt'; }
  tick(x, y, r, k) { const g = this.g, a = 2.6 + 4.2 * k; g.lineWidth = 2; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(x + Math.cos(a) * (r - 6), y + Math.sin(a) * (r - 6)); g.lineTo(x + Math.cos(a) * (r + 6), y + Math.sin(a) * (r + 6)); g.stroke(); }
  arrow(x, y, a, len, col, al = 1) { const g = this.g; g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = al; for (const [w, c] of [[6, 'rgba(8,20,26,.45)'], [2.6, col]]) { g.lineWidth = w; g.strokeStyle = c; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(len, 0); g.moveTo(len - 8, -7); g.lineTo(len, 0); g.lineTo(len - 8, 7); g.stroke(); } g.restore(); }
  puff(x, y, o = {}) { if (this.parts.length > 60) return; this.parts.push({ x, y, vx: (Math.random() - .5) * 14, vy: -26 - Math.random() * 22, r: 4, gr: 16, a: .28, l: 1.1, c: '230,230,225', ...o }); }
  float(x, y, text, col) { this.floats.push({ x, y, text, col, t: 0 }); if (this.floats.length > 3) this.floats.shift(); }

  draw(op, field, dt, ui) {
    const g = this.g; this.t += dt; this.m = op.m; this.fog = op.fog; this.z = field.workZ; g.setTransform(this.d, 0, 0, this.d, 0, 0); g.clearRect(0, 0, this.st.w, this.st.h);
    if (op.mode === 'work' && op.goal && !op.crisis) this.marks(op, ui);
    this.tipGauge(op, ui); this.finger(); this.particles(dt); this.vignette(op, dt);
  }
  marks(op, ui) {
    const G = op.goal, g = this.g, hint = op.lv.hint, pulse = .5 + .5 * Math.sin(this.t * 4), px = 1 / this.st.upp, a = hint ? 1 : .55; const lit = op.dark ? (x, y) => clamp(1.25 - Math.hypot(x + op.m.x - op.tip.x, y + op.m.y - op.tip.y) / .42) : () => 1;
    switch (G.type) {
      case 'cut': { if (!hint || G.touched) break; const p = slitToField(G.s, -G.s.half, 0), q = slitToField(G.s, -G.s.half + .1, 0), A = this.p(p.x, p.y), B = this.p(q.x, q.y); this.ring(A.x, A.y, 9 + pulse * 5, C.mark, 2); this.arrow(A.x + (B.x - A.x) * .6, A.y - 26, Math.atan2(B.y - A.y, B.x - A.x), 28, C.mark, .9); break; }
      case 'retract': { const s = G.s; for (const sd of G.start ? [] : [1, -1]) { const p = slitToField(s, 0, sd * .04), q = slitToField(s, 0, sd * .3), A = this.p(p.x, p.y), B = this.p(q.x, q.y), an = Math.atan2(B.y - A.y, B.x - A.x), k = pulse * 7; this.arrow(A.x + Math.cos(an) * (12 + k), A.y + Math.sin(an) * (12 + k), an, 34, C.mark, a); } break; }
      case 'extract': for (const id of G.ids) { const o = op.objs[id]; if (o.gone || o.hidden || G.o) continue; const q = grip(o), A = this.p(q.x, q.y), B = this.p(q.x + Math.cos(o.ang) * .1, q.y + Math.sin(o.ang) * .1), an = Math.atan2(B.y - A.y, B.x - A.x), l = lit(q.x, q.y); this.ring(A.x, A.y, 11 + pulse * 3, C.mark, 2, null, a * l); if (hint) this.arrow(A.x + Math.cos(an) * 20, A.y + Math.sin(an) * 20, an, 26, C.mark, .85 * l); } if (G.o && !G.o.free) this.axis(op, G); break;
      case 'clamp': for (const id of G.ids) { const c = op.clamps[id]; if (c.set || c.on) continue; const A = this.p(c.x, c.y), l = lit(c.x, c.y); this.ring(A.x, A.y, 13 + pulse * 3, C.mark, 2, null, a * l); if (hint) this.arrow(A.x, A.y + 22, Math.PI / 2, 26, C.mark, .85 * l); } break;
      case 'tie': { const k = op.ties[G.ids[G.i]]; if (!k) break; const A = this.p(k.x, k.y), r = .15 * px; if (!G.looped) { this.ring(A.x, A.y, r, C.mark, 2, [7, 7], a, -this.t * 26); if (G.path?.length > 1 && op.tip.down) { g.lineWidth = 2.6; g.strokeStyle = '#32478a'; g.beginPath(); G.path.forEach((q, i) => { const B = this.p(q.x, q.y); i ? g.lineTo(B.x, B.y) : g.moveTo(B.x, B.y); }); g.stroke(); } else if (hint) { const an = this.t * 2.4; this.arrow(A.x + Math.cos(an) * r, A.y + Math.sin(an) * r, an + Math.PI / 2, 12, C.mark, .9); } } else { const B = this.st.toScreen(op.tip.x, op.tip.y, this.z); g.lineWidth = 2.4; g.strokeStyle = G.ten > .8 ? C.bad : '#32478a'; g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.stroke(); } break; }
      case 'sever': { const A = this.p(G.a.x, G.a.y), B = this.p(G.b.x, G.b.y); g.setLineDash([7, 6]); for (const [w, c] of [[5, 'rgba(8,20,26,.4)'], [2.4, C.mark]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.stroke(); } g.setLineDash([]); this.ring(A.x, A.y, 7 + pulse * 3, C.mark, 2); break; }
      case 'suture': { const nx = G.us.findIndex((u) => !G.s.stitches.some((s) => s.u === u)); G.us.forEach((u, i) => { if (G.s.stitches.some((s) => s.u === u)) return; for (const sd of [-1, 1]) { const q = stitchDot(G.s, u, sd), A = this.p(q.x, q.y), hot = i === nx, target = G.cur && G.cur.i === i && sd === -G.cur.side; g.fillStyle = 'rgba(8,20,26,.5)'; g.beginPath(); g.arc(A.x, A.y, 6, 0, 7); g.fill(); g.fillStyle = target ? C.good : hot ? C.mark : 'rgba(253,243,220,.55)'; g.beginPath(); g.arc(A.x, A.y, hot || target ? 4.4 : 3, 0, 7); g.fill(); if (hot && !G.cur && sd === -1 || target) this.ring(A.x, A.y, 11 + pulse * 3, target ? C.good : C.mark, 1.8, null, a); } }); if (G.cur?.x != null) { const A = this.p(G.cur.q.x, G.cur.q.y), B = this.p(G.cur.x, G.cur.y); g.lineWidth = 2.4; g.strokeStyle = '#32478a'; g.beginPath(); g.moveTo(A.x, A.y); g.quadraticCurveTo((A.x + B.x) / 2 + 9, (A.y + B.y) / 2, B.x, B.y); g.stroke(); } break; }
      case 'seal': if (!op.dark) for (const b of open(op, G)) { const A = this.p(b.x, b.y); this.ring(A.x, A.y, 12 + pulse * 4, C.warm, 2, null, a * .9); } break;
      case 'inject': case 'press': { const A = this.p(G.x, G.y); if (!G.on) this.ring(A.x, A.y, 13 + pulse * 4, C.mark, 2, null, a); if (G.type === 'inject' && hint && !G.on) this.arrow(A.x, A.y + 22, Math.PI / 2, 24, C.mark, .85); break; }
      case 'trace': G.pts.forEach((q, i) => { if (G.got[i] >= .6) return; const A = this.p(q.x, q.y); g.fillStyle = 'rgba(8,20,26,.45)'; g.beginPath(); g.arc(A.x, A.y, 4, 0, 7); g.fill(); g.fillStyle = C.mark; g.beginPath(); g.arc(A.x, A.y, 2.6, 0, 7); g.fill(); }); break;
      case 'scan': if (op.beam) this.beam(op, G); break;
      case 'massage': { const A = this.p(G.x || 0, G.y || 0), ph = ((op.t - G.t0) / G.beat) % 1; this.ring(A.x, A.y, 30, C.mark, 3); this.ring(A.x, A.y, 30 + (1 - ph) * 46, C.cool, 2.5, null, ph); break; }
    }
    for (const q of op.gauzes) if (G.type === 'count') { const A = this.p(q.x, q.y); this.ring(A.x, A.y, 20 + pulse * 5, C.warm, 2.4); }
  }
  /** Ghost fingertip: where to put the finger, and where the instrument will be. */
  finger() {
    const q = this.ghost; if (!q || q.a <= 0) return; const g = this.g; g.save(); g.globalAlpha = q.a * .9; g.strokeStyle = 'rgba(253,243,220,.65)'; g.lineWidth = 2; g.setLineDash([3, 5]); g.beginPath(); g.moveTo(q.fx, q.fy - 20); g.lineTo(q.x, q.y); g.stroke(); g.setLineDash([]);
    g.fillStyle = 'rgba(253,243,220,.9)'; g.beginPath(); g.arc(q.x, q.y, 4, 0, 7); g.fill(); const r = g.createRadialGradient(q.fx - 5, q.fy - 7, 3, q.fx, q.fy, 24); r.addColorStop(0, 'rgba(255,246,232,.92)'); r.addColorStop(1, 'rgba(238,196,168,.62)'); g.fillStyle = r; g.strokeStyle = 'rgba(8,20,26,.45)'; g.lineWidth = 2; g.beginPath(); g.ellipse(q.fx, q.fy, 19, 22, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,250,242,.85)'; g.beginPath(); g.ellipse(q.fx, q.fy - 9, 10, 9, 0, 0, 7); g.fill(); g.restore();
  }
  axis(op, G) { // how far off the axis the pull is drifting
    const o = G.o, tol = (o.tol || .075) * op.lv.tol, A = this.p(G.start.x, G.start.y), q = o.len * 1.05, e = this.p(G.start.x + Math.cos(o.ang) * q, G.start.y + Math.sin(o.ang) * q), an = Math.atan2(e.y - A.y, e.x - A.x), w = tol / this.st.upp, L = Math.hypot(e.x - A.x, e.y - A.y), g = this.g, bad = Math.abs(G.side) > tol;
    g.save(); g.translate(A.x, A.y); g.rotate(an); g.fillStyle = bad ? 'rgba(255,107,87,.20)' : 'rgba(127,224,234,.13)'; g.fillRect(-6, -w, L + 12, w * 2); g.strokeStyle = bad ? C.bad : 'rgba(127,224,234,.7)'; g.lineWidth = 1.5; g.setLineDash([5, 6]); g.beginPath(); g.moveTo(-6, -w); g.lineTo(L, -w); g.moveTo(-6, w); g.lineTo(L, w); g.stroke(); g.restore();
  }
  beam(op, G) {
    const g = this.g, A = this.st.toScreen(op.beam.x + op.m.x, op.beam.y + op.m.y, this.z), R = .34 / this.st.upp; g.save(); g.beginPath(); g.arc(A.x, A.y, R, 0, 7); g.clip(); g.fillStyle = 'rgba(4,14,20,.80)'; g.fillRect(A.x - R, A.y - R, R * 2, R * 2);
    for (let i = 0; i < 70; i++) { const r = Math.sqrt((i * .618) % 1) * R, an = i * 2.4 + Math.floor(this.t * 9) * .7 * ((i % 3) - 1); g.fillStyle = `rgba(150,215,225,${.05 + .10 * ((i * 7 + Math.floor(this.t * 12)) % 5) / 5})`; g.fillRect(A.x + Math.cos(an) * r, A.y + Math.sin(an) * r, 7, 1.6); }
    for (const o of Object.values(op.objs)) { if (o.gone || !o.echo) continue; const Q = this.p(o.x, o.y), an = -o.ang, l = o.len * .5 / this.st.upp; g.strokeStyle = 'rgba(235,252,255,.95)'; g.shadowColor = '#bff'; g.shadowBlur = 9; g.lineWidth = 3.4; g.beginPath(); g.moveTo(Q.x - Math.cos(an) * l, Q.y - Math.sin(an) * l); g.lineTo(Q.x + Math.cos(an) * l, Q.y + Math.sin(an) * l); g.stroke(); g.shadowBlur = 0; }
    g.restore(); this.ring(A.x, A.y, R, C.cool, 2.4); this.arc(A.x, A.y, R + 8, G.k, C.good, 4);
  }
  tipGauge(op) {
    const G = op.goal, tip = op.tip; if (!tip.down || !G || op.mode !== 'work') return; const A = this.st.toScreen(tip.x, tip.y, this.z), R = 26, mine = op.mine();
    if (op.tool === 'cautery') { const b = op.bleeders.find((q) => q.heating); if (b) { this.arc(A.x, A.y, R, b.heat / 1.45, b.heat < .72 ? C.warm : b.heat < 1.15 ? C.good : C.bad); this.tick(A.x, A.y, R, .72 / 1.45); } if (op.hot && Math.random() < .3) this.puff(A.x, A.y); }
    if (!mine) return;
    if (G.type === 'cut' && G.v != null) { const k = clamp(G.v / 1.15); this.arc(A.x, A.y, R, k, k < .16 ? C.bad : k < .68 ? C.good : C.warm); this.tick(A.x, A.y, R, .16); this.tick(A.x, A.y, R, .68); }
    if (G.type === 'retract' || G.type === 'extract') { const k = clamp((G.tension || 0) / (G.type === 'retract' ? .52 : (G.o?.give || .3) / (G.o?.len || .3))); if (G.start && (G.type === 'retract' || (G.o && !G.o.free))) this.arc(A.x, A.y, R, k, k < .55 ? C.good : k < .85 ? C.warm : C.bad); }
    if (G.type === 'tie' && G.looped) { this.arc(A.x, A.y, R, G.ten, G.ten < .42 ? C.warm : G.ten < .8 ? C.good : C.bad); this.tick(A.x, A.y, R, .42); }
    if (G.type === 'inject' && G.on) { const k = G.dose / (G.want * 1.4); this.arc(A.x, A.y, R, k, G.dose < G.want * .9 ? C.cool : G.dose < G.want * 1.12 ? C.good : C.bad); this.tick(A.x, A.y, R, .9 / 1.4); this.tick(A.x, A.y, R, 1.12 / 1.4); }
    if (G.type === 'press' && G.on) this.arc(A.x, A.y, R + 10, G.k, C.good, 5);
    if (G.type === 'clamp' && G.c) { for (let i = 0; i < 5; i++) { const g = this.g; g.fillStyle = i < G.c.clicks ? (i < 3 ? C.good : i < 4 ? C.warm : C.bad) : 'rgba(253,243,220,.35)'; g.strokeStyle = 'rgba(8,20,26,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(A.x - 26 + i * 13, A.y - 30, 5, 0, 7); g.fill(); g.stroke(); } }
  }
  particles(dt) {
    const g = this.g; for (const p of this.parts) { p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.gr * dt; if (p.l > 0 && p.ring) { g.strokeStyle = `rgba(${p.c},${p.a * Math.min(1, p.l * 1.6)})`; g.lineWidth = 1.6; g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); g.stroke(); } else if (p.l > 0) { g.fillStyle = `rgba(${p.c},${p.a * Math.min(1, p.l)})`; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); } } this.parts = this.parts.filter((p) => p.l > 0);
    g.textAlign = 'center'; g.font = '600 14px ui-rounded,system-ui,sans-serif'; for (const f of this.floats) { f.t += dt; const a = clamp(2.2 - f.t * 1.3), y = f.y - 34 - Math.min(1, f.t * 3) * 16, w = g.measureText(f.text).width / 2 + 11, x = clamp(f.x, w + 6, this.st.w - w - 6); g.globalAlpha = a; g.fillStyle = 'rgba(9,24,30,.86)'; g.beginPath(); g.roundRect(x - w, y - 15, w * 2, 26, 13); g.fill(); g.fillStyle = f.col; g.fillText(f.text, x, y + 3); g.globalAlpha = 1; } this.floats = this.floats.filter((f) => f.t < 1.7);
  }
  vignette(op, dt) {
    this.flash = Math.max(0, this.flash - dt * 2.4); const low = clamp((55 - op.st) / 55) * .5 + clamp((90 - op.breath.o2) / 12) * .35, k = this.reduced ? low * .7 : low * (.75 + .25 * Math.exp(-op.beatPh * 4)) + this.flash * .3; const g = this.g, { w, h } = this.st;
    if (k > .01) { const r = g.createRadialGradient(w / 2, h * .45, Math.min(w, h) * .35, w / 2, h * .45, Math.max(w, h) * .62); const c = op.breath.o2 < 88 ? '20,48,92' : '92,14,18'; r.addColorStop(0, `rgba(${c},0)`); r.addColorStop(1, `rgba(${c},${clamp(k, 0, .75)})`); g.fillStyle = r; g.fillRect(0, 0, w, h); }
    if (op.breath.held) { const r = g.createRadialGradient(w / 2, h * .45, Math.min(w, h) * .42, w / 2, h * .45, Math.max(w, h) * .6); r.addColorStop(0, 'rgba(160,226,236,0)'); r.addColorStop(1, 'rgba(160,226,236,.20)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }
  }
}
