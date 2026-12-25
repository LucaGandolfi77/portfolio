/** What is drawn over the city: reticle with the climbing note, voices of the parts, pressure gauges, warnings. */
import { clamp, dist2, smooth, TAU } from '../core/math.js';
import { noteAt, notePhase } from '../sim/player.js';
import { GAUGE } from '../data/rules.js';
import { singing } from '../sim/machine.js';

export const VOICE_COL = ['#ff9a45', '#fff0c2', '#6fc6ff'];
const INK = 'rgba(12,18,20,.78)', CREAM = '#f3e7cd', RED = '#e2513d', BLUE = '#7fc4e8', BRASS = '#d2a45a';

export class Overlay {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.floats = []; this.warn = []; this.hurt = []; this.flash = 0; }
  resize() { const k = Math.min(devicePixelRatio || 1, 2); this.k = k; this.w = innerWidth; this.h = innerHeight; this.c.width = this.w * k; this.c.height = this.h * k; this.u = clamp(Math.min(this.w, this.h) / 390, 0.9, 1.5); }

  project(cam, x, y, z) { const e = cam.matrixWorldInverse.elements, p = cam.projectionMatrix.elements, vx = e[0] * x + e[4] * y + e[8] * z + e[12], vy = e[1] * x + e[5] * y + e[9] * z + e[13], vz = e[2] * x + e[6] * y + e[10] * z + e[14]; if (vz > -0.15) return null; return { x: (vx * p[0] / -vz * 0.5 + 0.5) * this.w, y: (0.5 - vy * p[5] / -vz * 0.5) * this.h, d: -vz, s: p[5] / -vz * this.h * 0.5 }; }

  /** Voices have a colour and a shape: circle low, square middle, triangle high. */
  shape(v, x, y, r) { const g = this.g; g.beginPath(); if (v === 0) g.arc(x, y, r, 0, TAU); else if (v === 1) { g.moveTo(x, y - r * 1.25); g.lineTo(x + r * 1.25, y); g.lineTo(x, y + r * 1.25); g.lineTo(x - r * 1.25, y); g.closePath(); } else { g.moveTo(x, y - r * 1.2); g.lineTo(x + r * 1.15, y + r * 0.85); g.lineTo(x - r * 1.15, y + r * 0.85); g.closePath(); } }

  event(e, sim) {
    if (e.t === 'windup') this.warn.push({ m: sim.machines.find((m) => m.uid === e.m), t: e.t0 = sim.time, dur: e.t2 || sim.machines.find((m) => m.uid === e.m)?.atk?.wind || 0.7 });
    if (e.t === 'hurt' && e.fx !== undefined) this.hurt.push({ x: e.fx, z: e.fz, t: 1 });
    if (e.t === 'hit') this.floats.push({ x: e.x, y: e.y, z: e.z, t: 0, k: e.tuned ? 'tuned' : e.part ? 'part' : 'hull', v: e.voice });
    if (e.t === 'sour') this.floats.push({ x: e.x, y: e.y, z: e.z, t: 0, k: 'sour' });
    if (e.t === 'break') this.floats.push({ x: e.x, y: e.y, z: e.z, t: 0, k: 'break', v: e.voice });
    if (e.t === 'golden') this.flash = 1;
  }

  draw(sim, cam, dt, o) {
    const g = this.g, U = this.u, p = sim.player; g.setTransform(this.k, 0, 0, this.k, 0, 0); g.clearRect(0, 0, this.w, this.h); if (o.hidden) return;
    const held = p.held, note = p.aiming && (p.tool === 'cannetta') ? noteAt(held) : -1, aimed = p.aiming ? sim.assist(p.aimYaw, p.aimPitch, 0.05) : null; this.aimed = aimed; g.lineCap = 'round';
    // machines
    for (const m of sim.machines) {
      if (m.gone || m.asleep || m.state === 'dead') continue; const d = dist2(m, p), known = m.heardT > 0 || d < 13 || m.state === 'fight' || m === aimed?.m; if (m.heardT > 0) m.heardT -= dt;
      if (d > 60 || !known && !(m.aware > 0.05)) continue;
      const top = this.project(cam, m.x, m.y + m.def.height * (m.state === 'stall' ? 0.6 : 1) + 0.45, m.z); if (!top || top.x < -80 || top.x > this.w + 80) continue; const fade = clamp(1.4 - d / 45);
      if (m.tuned) { g.globalAlpha = fade * 0.9; this.shape(1, top.x, top.y, 5 * U); g.fillStyle = '#9be0a8'; g.fill(); g.globalAlpha = 1; continue; }
      // alarm: an ear that fills up, then a red bell
      if (m.state !== 'stall' && m.state !== 'burst') { const a = clamp(m.aware); if (a > 0.04 || m.state === 'fight') { const y = top.y - 21 * U, f = m.state === 'fight' || m.state === 'flee'; g.globalAlpha = fade; g.lineWidth = 3.4 * U; g.strokeStyle = INK; g.beginPath(); g.arc(top.x, y, 7.5 * U, 0, TAU); g.stroke(); g.strokeStyle = f ? RED : a > 0.4 ? '#f6c14a' : CREAM; g.lineWidth = 2.4 * U; g.beginPath(); g.arc(top.x, y, 7.5 * U, -Math.PI / 2, -Math.PI / 2 + TAU * (f ? 1 : a)); g.stroke(); g.fillStyle = f ? RED : CREAM; g.font = `700 ${11 * U}px Georgia,serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(f ? '!' : a > 0.4 ? '?' : '·', top.x, y + 0.5); } }
      if (known && !m.def.boss) this.gauge(m, top.x, top.y, 21 * U * clamp(1.25 - d / 60, 0.7, 1.1), fade, sim);
      // voices
      const show = m.heardT > 0 || p.aiming && d < 34; if (show && m.state !== 'burst') for (const id in m.parts) { const q = m.parts[id]; if (!singing(m, id) || !q.heard && !(sim.know[m.kind] || []).includes(id)) continue; const s = this.project(cam, q.x, q.y, q.z); if (!s) continue; const v = m.def.parts[id].voice, on = aimed && aimed.m === m && aimed.id === id, match = on && note === v, r = clamp(s.s * 0.1, 4, 9) * U * (on ? 1.35 : 1) * (q.on ? 1 : 0.8); g.globalAlpha = fade * (on ? 1 : p.aiming ? 0.75 : 0.9);
        g.lineWidth = (match ? 4 : 2) * U; g.strokeStyle = INK; this.shape(v, s.x, s.y, r + 1.5 * U); g.stroke(); this.shape(v, s.x, s.y, r); if (match) { g.fillStyle = VOICE_COL[v]; g.fill(); } g.strokeStyle = VOICE_COL[v]; g.lineWidth = (on ? 2.6 : 1.7) * U; g.stroke(); if (!q.on) { const up = m.def.parts[id].push > 0 ? -1 : 1, y = s.y + up * r * 1.9; g.lineWidth = 2.4 * U; g.strokeStyle = up < 0 ? RED : BLUE; g.beginPath(); g.moveTo(s.x - r * 0.7, y); g.lineTo(s.x, y + up * r * 0.7); g.lineTo(s.x + r * 0.7, y); g.stroke(); } if (on && q.on) { g.globalAlpha = 0.85; g.lineWidth = 2.5 * U; g.beginPath(); g.arc(s.x, s.y, r * 2, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(q.hp / q.max)); g.stroke(); } if (match) { const k = notePhase(held); g.globalAlpha = 1 - k; g.lineWidth = 2 * U; g.beginPath(); g.arc(s.x, s.y, r * (2 + k * 1.6), 0, TAU); g.stroke(); } }
      g.globalAlpha = 1;
      // a blow is coming
      if (m.atk?.phase === 'wind') { const k = clamp(m.atk.t / m.atk.wind), s = this.project(cam, m.x, m.y + m.def.height * 0.55, m.z); if (s) { g.strokeStyle = RED; g.globalAlpha = 0.5 + 0.5 * k; g.lineWidth = 3 * U; const R = (46 - 30 * k) * U; g.beginPath(); g.arc(s.x, s.y, R, 0, TAU); g.stroke(); g.globalAlpha = 1; } }
    }
    if (p.lineA) { const e = sim.endPos(p.lineA), s = this.project(cam, e.x, e.y, e.z); if (s) { g.strokeStyle = BRASS; g.lineWidth = 2 * U; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(this.w / 2, this.h / 2); g.lineTo(s.x, s.y); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(s.x, s.y, 6 * U, 0, TAU); g.stroke(); } }
    // reticle: three sectors that light up as the note climbs
    if (p.aiming) { const x = this.w / 2, y = this.h / 2, R = 17 * U; g.fillStyle = CREAM; g.globalAlpha = 0.95; g.beginPath(); g.arc(x, y, 1.6 * U, 0, TAU); g.fill();
      if (p.tool === 'cannetta') for (let v = 0; v < 3; v++) { const a0 = -Math.PI / 2 - 1.75 + v * 1.2, on = note === v; g.strokeStyle = INK; g.lineWidth = 6 * U; g.globalAlpha = 0.5; g.beginPath(); g.arc(x, y, R, a0, a0 + 1); g.stroke(); g.globalAlpha = on ? 1 : 0.38; g.strokeStyle = VOICE_COL[v]; g.lineWidth = (on ? 4.6 : 2.2) * U; g.beginPath(); g.arc(x, y, R, a0, a0 + (on ? clamp(notePhase(held) * 1.15) : 1)); g.stroke(); const am = a0 + 0.5; g.fillStyle = VOICE_COL[v]; this.shape(v, x + Math.cos(am) * R * 1.62, y + Math.sin(am) * R * 1.62, (on ? 5 : 2.6) * U); g.fill(); } else { g.strokeStyle = CREAM; g.lineWidth = 1.8 * U; g.globalAlpha = 0.8; g.beginPath(); g.arc(x, y, R * (p.tool === 'mantice' ? 1.7 : 0.8), 0, TAU); g.stroke(); }
      if (p.golden > 0) { g.globalAlpha = 0.8; g.strokeStyle = '#ffd97a'; g.lineWidth = 2 * U; g.beginPath(); g.arc(x, y, R * 2.2, -Math.PI / 2, -Math.PI / 2 + TAU * p.golden / 2.6); g.stroke(); } g.globalAlpha = 1; }
    // small news
    for (const f of this.floats) { f.t += dt; const s = this.project(cam, f.x, f.y, f.z); if (!s) continue; const k = f.t / 0.6; g.globalAlpha = clamp(1 - k); if (f.k === 'break') { g.strokeStyle = VOICE_COL[f.v]; g.lineWidth = 4 * U * (1 - k); g.beginPath(); g.arc(s.x, s.y, 10 + 46 * U * smooth(k), 0, TAU); g.stroke(); for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, r = (16 + 42 * k) * U; g.beginPath(); g.moveTo(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r); g.lineTo(s.x + Math.cos(a) * (r + 9 * U), s.y + Math.sin(a) * (r + 9 * U)); g.stroke(); } } else if (f.k === 'tuned') { g.strokeStyle = VOICE_COL[f.v]; g.lineWidth = 3 * U; g.beginPath(); g.arc(s.x, s.y, (8 + 18 * k) * U, 0, TAU); g.stroke(); } else if (f.k === 'sour') { g.strokeStyle = '#c9b8a4'; g.lineWidth = 2.4 * U; g.beginPath(); for (let i = 0; i <= 6; i++) g.lineTo(s.x + (i - 3) * 5 * U, s.y - 16 * U - 10 * k + (i % 2 ? 3 : -3) * U); g.stroke(); } else { g.strokeStyle = CREAM; g.lineWidth = 2 * U; const r = 5 * U; g.beginPath(); g.moveTo(s.x - r, s.y - r); g.lineTo(s.x + r, s.y + r); g.moveTo(s.x + r, s.y - r); g.lineTo(s.x - r, s.y + r); g.stroke(); } }
    this.floats = this.floats.filter((f) => f.t < 0.6); g.globalAlpha = 1;
    // where it hurts from
    for (const h of this.hurt) { h.t -= dt * 1.1; const a = Math.atan2(h.x - p.x, h.z - p.z) - o.yaw; g.save(); g.translate(this.w / 2, this.h / 2); g.rotate(-a); g.globalAlpha = clamp(h.t); g.fillStyle = RED; g.beginPath(); g.arc(0, 0, 92 * U, -Math.PI / 2 - 0.3, -Math.PI / 2 + 0.3); g.arc(0, 0, 80 * U, -Math.PI / 2 + 0.24, -Math.PI / 2 - 0.24, true); g.fill(); g.restore(); } this.hurt = this.hurt.filter((h) => h.t > 0); g.globalAlpha = 1;
    // threats out of view
    for (const m of sim.machines) if (m.state === 'fight' && !m.tuned && !m.gone) { const s = this.project(cam, m.x, m.y + 1, m.z); if (s && s.x > 0 && s.x < this.w) continue; const a = Math.atan2(m.x - p.x, m.z - p.z) - o.yaw, x = this.w / 2 - Math.sin(a) * Math.min(this.w * 0.36, 300), y = this.h / 2 - Math.cos(a) * this.h * 0.36, hot = m.atk?.phase === 'wind'; g.globalAlpha = hot ? 1 : 0.6; g.fillStyle = RED; g.beginPath(); g.arc(x, y, (hot ? 9 : 5) * U, 0, TAU); g.fill(); g.globalAlpha = 1; }
    if (sim.tune) this.tuning(sim); else if (o.goal && !p.aiming) for (const q of o.goal) this.goal(q, p, cam, o);
  }

  /** Where the story waits: a small tuning peg, with the distance; at the edge of the screen when it is elsewhere. */
  goal(q, p, cam, o) {
    const g = this.g, U = this.u, d = Math.hypot(q.x - p.x, q.z - p.z), s = this.project(cam, q.x, q.y + (q.r ? 3.2 : 2.2), q.z), mx = 74 * U, my = 46 * U; if (d < 2.5) return; let x, y, edge = false;
    if (s && s.x > mx && s.x < this.w - mx && s.y > my && s.y < this.h - my) { x = s.x; y = s.y; } else { edge = true; const a = Math.atan2(q.x - p.x, q.z - p.z) - o.yaw; let dx = -Math.sin(a), dy = -Math.cos(a) * 0.6; const k = Math.min((this.w / 2 - mx) / Math.max(1e-3, Math.abs(dx)), (this.h / 2 - my) / Math.max(1e-3, Math.abs(dy))); x = this.w / 2 + dx * k; y = this.h / 2 + dy * k; }
    g.globalAlpha = d < 6 ? 0.5 : 0.92; g.fillStyle = INK; g.strokeStyle = BRASS; g.lineWidth = 2 * U; g.beginPath(); g.moveTo(x, y + 13 * U); g.lineTo(x - 8 * U, y); g.arc(x, y - 3 * U, 8.5 * U, Math.PI * 0.9, Math.PI * 2.1); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#ffd98c'; g.beginPath(); g.arc(x, y - 3 * U, 3 * U, 0, TAU); g.fill(); g.font = `600 ${12 * U}px "Avenir Next",system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const T = `${Math.round(d)} m${!edge && Math.abs(q.y - p.y) > 3 ? (q.y > p.y ? ' ↑' : ' ↓') : ''}`; g.lineWidth = 3 * U; g.strokeStyle = INK; g.strokeText(T, x, y + 23 * U); g.fillStyle = CREAM; g.fillText(T, x, y + 23 * U); g.globalAlpha = 1;
  }

  /** The gauge: left it runs out of breath, right it bursts. */
  gauge(m, x, y, R, fade, sim) {
    const g = this.g, a0 = Math.PI * 1.08, a1 = Math.PI * 1.92, at = (v) => a0 + (a1 - a0) * v / 100, v = (this.gv ??= new WeakMap()).get(m) ?? m.gauge, n = v + (m.gauge - v) * 0.25; this.gv.set(m, n); g.globalAlpha = fade * 0.92; g.lineCap = 'butt';
    g.fillStyle = INK; g.beginPath(); g.arc(x, y, R * 1.24, Math.PI, 0); g.closePath(); g.fill();
    const seg = (a, b, c, w = 0.2) => { g.strokeStyle = c; g.lineWidth = R * w; g.beginPath(); g.arc(x, y, R, at(a), at(b)); g.stroke(); }; seg(0, GAUGE.slow, BLUE); seg(GAUGE.slow, GAUGE.hot, 'rgba(243,231,205,.55)', 0.1); seg(GAUGE.hot, 100, RED);
    const hot = m.state === 'burst', a = at(hot ? 100 + Math.sin(sim.time * 40) * 2 : n); g.strokeStyle = hot ? RED : n < GAUGE.slow ? BLUE : n > GAUGE.hot ? '#ff8d6b' : CREAM; g.lineWidth = Math.max(2, R * 0.13); g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y - 1); g.lineTo(x + Math.cos(a) * R * 0.93, y + Math.sin(a) * R * 0.93); g.stroke(); g.fillStyle = BRASS; g.beginPath(); g.arc(x, y - 1, R * 0.16, 0, TAU); g.fill();
    if (m.state === 'stall') { g.strokeStyle = BLUE; g.lineWidth = 3; g.beginPath(); g.arc(x, y - R * 0.4, R * 1.5, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(1 - m.t / GAUGE.stallT)); g.stroke(); }
    const marks = []; if (m.oil > 0) marks.push('#b08a4a'); if (m.burn > 0) marks.push('#ff8a3a'); if (m.frost > 0.15) marks.push(m.frost >= 1 ? '#dff6ff' : '#8ec9e6'); if (m.spark > 0.5) marks.push('#cfb6ff'); if (m.wet > 0) marks.push('#5b9ad0'); marks.forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(x + (i - (marks.length - 1) / 2) * R * 0.55, y + R * 0.34, R * 0.17, 0, TAU); g.fill(); }); g.globalAlpha = 1;
  }

  tuning(sim) {
    const g = this.g, T = sim.tune, U = this.u, x = this.w / 2, y = this.h * 0.36, R = 46 * U; g.fillStyle = 'rgba(12,18,20,.72)'; g.beginPath(); g.arc(x, y, R * 1.75, 0, TAU); g.fill(); g.strokeStyle = BRASS; g.lineWidth = 2 * U; g.stroke();
    for (let v = 0; v < 3; v++) { const a = -Math.PI / 2 + (v - 1) * 2.094, on = T.voice === v; g.globalAlpha = on ? 1 : 0.45; this.shape(v, x + Math.cos(a) * R, y + Math.sin(a) * R, (on ? 17 : 11) * U); g.fillStyle = VOICE_COL[v]; g.strokeStyle = VOICE_COL[v]; g.lineWidth = 2.5 * U; if (on) g.fill(); else g.stroke(); } g.globalAlpha = 1;
    T.seq.forEach((v, i) => { const sx = x + (i - (T.seq.length - 1) / 2) * 30 * U, sy = y + R * 2.3; g.fillStyle = 'rgba(12,18,20,.72)'; g.beginPath(); g.arc(sx, sy, 14 * U, 0, TAU); g.fill(); this.shape(v, sx, sy, 7 * U); g.strokeStyle = g.fillStyle = VOICE_COL[v]; g.lineWidth = 2 * U; if (i < T.i) g.fill(); else g.stroke(); if (i === T.i) { g.strokeStyle = CREAM; g.beginPath(); g.arc(sx, sy, 14 * U, 0, TAU); g.stroke(); } });
    for (let i = 0; i < 3; i++) { g.fillStyle = i < 3 - T.miss ? BRASS : 'rgba(210,164,90,.2)'; g.beginPath(); g.arc(x + (i - 1) * 11 * U, y, 3.6 * U, 0, TAU); g.fill(); }
  }
}
