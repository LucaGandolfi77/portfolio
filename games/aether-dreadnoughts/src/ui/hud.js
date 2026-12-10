/* Brass-and-parchment HUD drawn on one 2D canvas: boiler gauge, rudder dial, altitude indicator, throttle telegraph,
 * ship silhouette, 3D-aware minimap, spyglass reticle with lead ticks. Ribbons and the kill feed are DOM (see ribbons.js). */
import { CLASSES, KN, TIER_ALT, TIER_NAMES, THROTTLE, REDLINE, CLOUD_TOP } from '../sim/data.js';
import { gunRange } from '../sim/combat.js';
import { solveAim } from '../sim/ballistics.js';

const BRASS = '#c9a24a', BRASS_D = '#7d5f22', PARCH = '#e8d9b0', PARCH_D = '#c9b57f', INK = '#2a1d10', RED = '#a3262a', BLUE = '#2d7fa6', GREEN = '#3f9b88', AMBER = '#e08a1e';
const TEAM = ['#2d8fd0', '#c0392b'];

export class Hud {
  constructor(canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.msgs = []; this.pr = 1; this.w = 0; this.h = 0;
    this.lead = { x: 0, y: 0, ok: false };
    this.resize();
  }
  resize() {
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    this.pr = pr; this.w = window.innerWidth; this.h = window.innerHeight;
    this.cv.width = Math.round(this.w * pr); this.cv.height = Math.round(this.h * pr);
    this.cv.style.width = this.w + 'px'; this.cv.style.height = this.h + 'px';
  }
  message(text, color = PARCH, dur = 2.6) { this.msgs.push({ text, color, t: dur, max: dur }); if (this.msgs.length > 4) this.msgs.shift(); }

  // ---------- primitives ----------
  panel(x, y, w, h, r = 10) {
    const c = this.ctx;
    const g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, PARCH); g.addColorStop(1, PARCH_D);
    c.fillStyle = g; c.strokeStyle = BRASS; c.lineWidth = 3;
    c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); c.stroke();
    c.strokeStyle = BRASS_D; c.lineWidth = 1; c.beginPath(); c.roundRect(x + 3, y + 3, w - 6, h - 6, r - 2); c.stroke();
    c.fillStyle = BRASS_D;
    for (const [rx, ry] of [[x + 7, y + 7], [x + w - 7, y + 7], [x + 7, y + h - 7], [x + w - 7, y + h - 7]]) { c.beginPath(); c.arc(rx, ry, 1.8, 0, 6.3); c.fill(); }
  }
  bezel(cx, cy, r) {
    const c = this.ctx;
    const g = c.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.2, cx, cy, r * 1.05);
    g.addColorStop(0, '#f2d27a'); g.addColorStop(0.6, BRASS); g.addColorStop(1, BRASS_D);
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, r * 1.08, 0, 6.3); c.fill();
    c.fillStyle = PARCH; c.beginPath(); c.arc(cx, cy, r * 0.92, 0, 6.3); c.fill();
    const f = c.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 0.92); f.addColorStop(0, 'rgba(255,255,255,.25)'); f.addColorStop(1, 'rgba(120,90,40,.28)');
    c.fillStyle = f; c.beginPath(); c.arc(cx, cy, r * 0.92, 0, 6.3); c.fill();
  }
  label(t, x, y, size, color = INK, align = 'center', weight = 'bold', maxW) {
    const c = this.ctx; c.font = `${weight} ${size}px Georgia, 'Palatino Linotype', serif`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle'; maxW ? c.fillText(t, x, y, maxW) : c.fillText(t, x, y);
  }
  needle(cx, cy, ang, len, color = '#6b1b14') {
    const c = this.ctx; c.save(); c.translate(cx, cy); c.rotate(ang); c.fillStyle = color;
    c.beginPath(); c.moveTo(-len * 0.15, -2.4); c.lineTo(len, -0.6); c.lineTo(len, 0.6); c.lineTo(-len * 0.15, 2.4); c.closePath(); c.fill();
    c.fillStyle = BRASS_D; c.beginPath(); c.arc(0, 0, 4, 0, 6.3); c.fill(); c.restore();
  }
  bar(x, y, w, h, f, color, back = 'rgba(40,28,12,.5)') {
    const c = this.ctx; c.fillStyle = back; c.fillRect(x, y, w, h); c.fillStyle = color; c.fillRect(x, y, w * Math.max(0, Math.min(1, f)), h);
    c.strokeStyle = BRASS_D; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }

  // ---------- instruments ----------
  boiler(cx, cy, r, s, t) {
    const c = this.ctx; this.bezel(cx, cy, r);
    const a0 = Math.PI * 0.8, a1 = Math.PI * 2.2, span = a1 - a0;
    c.lineWidth = r * 0.12; c.lineCap = 'butt';
    c.strokeStyle = GREEN; c.beginPath(); c.arc(cx, cy, r * 0.74, a0, a0 + span * 0.8); c.stroke();
    c.strokeStyle = s.redline ? '#ff4a1c' : RED; c.beginPath(); c.arc(cx, cy, r * 0.74, a0 + span * 0.8, a1); c.stroke();
    c.strokeStyle = INK; c.lineWidth = 1.2;
    for (let i = 0; i <= 10; i++) { const a = a0 + span * i / 10, r1 = r * 0.62, r2 = r * (i % 5 ? 0.67 : 0.7); c.beginPath(); c.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); c.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); c.stroke(); }
    this.label('BOILER', cx, cy - r * 0.32, r * 0.17); this.label(Math.round(s.pressure) + '', cx, cy + r * 0.5, r * 0.26, s.redline ? '#c4310d' : INK);
    this.needle(cx, cy, a0 + span * Math.min(1, s.pressure / 100), r * 0.76);
    if (s.redline && ((t * 6) & 1)) { c.fillStyle = 'rgba(255,90,20,.35)'; c.beginPath(); c.arc(cx, cy, r * 0.92, 0, 6.3); c.fill(); }
    if (s.stall > 0) this.label('VALVE BLOWOUT', cx, cy + r * 1.35, r * 0.2, '#ff6a4a');
    else if (s.redline) this.label('REDLINE +20%', cx, cy + r * 1.35, r * 0.2, '#ffb347');
  }
  rudder(cx, cy, r, s) {
    const c = this.ctx; this.bezel(cx, cy, r);
    const a0 = Math.PI * 1.15, span = Math.PI * 0.7;
    c.strokeStyle = INK; c.lineWidth = 1.2;
    for (let i = 0; i <= 10; i++) { const a = a0 + span * i / 10, r1 = r * 0.64, r2 = r * 0.74; c.beginPath(); c.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); c.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); c.stroke(); }
    // command ghost
    const ga = a0 + span * (0.5 + 0.5 * s.rudderCmd);
    c.fillStyle = BLUE; c.beginPath(); c.arc(cx + Math.cos(ga) * r * 0.8, cy + Math.sin(ga) * r * 0.8, 3.2, 0, 6.3); c.fill();
    const off = s.rudderOff > 0 || s.rudderJam > 0;
    this.needle(cx, cy, a0 + span * (0.5 + 0.5 * s.rudder), r * 0.72, off ? '#999' : '#6b1b14');
    this.label('P', cx - r * 0.62, cy - r * 0.05, r * 0.2, RED); this.label('S', cx + r * 0.62, cy - r * 0.05, r * 0.2, GREEN);
    this.label(off ? 'RUDDER JAMMED' : 'RUDDER', cx, cy + r * 0.36, r * 0.16, off ? RED : INK);
    // heel
    c.save(); c.translate(cx, cy + r * 0.62); c.rotate(-s.roll); c.strokeStyle = BRASS_D; c.lineWidth = 2; c.beginPath(); c.moveTo(-r * 0.4, 0); c.lineTo(r * 0.4, 0); c.stroke(); c.restore();
  }
  /* Naval Command: a rotating compass card with a lubber line and the heading in degrees (turning right raises it). */
  compass(cx, cy, r, s) {
    const c = this.ctx; this.bezel(cx, cy, r);
    const hdg = (((-s.h * 180 / Math.PI) % 360) + 360) % 360;
    c.save(); c.beginPath(); c.arc(cx, cy, r * 0.86, 0, 6.3); c.clip(); c.translate(cx, cy); c.rotate(-hdg * Math.PI / 180);
    c.strokeStyle = INK; c.lineWidth = 1.2;
    for (let d = 0; d < 360; d += 10) { const a = d * Math.PI / 180 - Math.PI / 2, r1 = r * (d % 30 ? 0.7 : 0.62), r2 = r * 0.8; c.beginPath(); c.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); c.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); c.stroke(); }
    [['N', 0, RED], ['E', 90, INK], ['S', 180, INK], ['W', 270, INK]].forEach(([n, d, col]) => { const a = d * Math.PI / 180 - Math.PI / 2; this.label(n, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.2, col); });
    c.restore();
    c.fillStyle = RED; c.beginPath(); c.moveTo(cx, cy - r * 0.9); c.lineTo(cx - r * 0.07, cy - r * 0.76); c.lineTo(cx + r * 0.07, cy - r * 0.76); c.closePath(); c.fill();
    this.label(String(Math.round(hdg) % 360).padStart(3, '0') + '°', cx, cy + r * 0.1, r * 0.3);
    this.label('HEADING', cx, cy + r * 0.38, r * 0.15);
  }
  /* Naval Command replaces the altitude gauge: sea state, visibility, flooding. */
  seaPanel(x, y, w, h, s, world) {
    const c = this.ctx; this.panel(x, y, w, h);
    const th = world.theater, cx = x + w / 2, sea = Math.round(1 + (th.swell ?? 0.4) * 5);
    this.label('SEA', cx, y + 14, 11, RED);
    this.label(th.short || th.name, cx, y + 30, 11);
    this.label(`State ${sea}`, cx, y + 50, 11);
    this.label(`Sight ${Math.round(th.detect * 100)}%`, cx, y + 66, 10);
    const fl = s.leak > 0, fire = s.fireT[0] > 0 || s.fireT[1] > 0;
    this.label(fl ? 'FLOODING' : 'HULL SOUND', cx, y + h - 34, 10, fl ? RED : '#3d6f4a');
    this.label(fire ? 'FIRE ABOARD' : 'NO FIRES', cx, y + h - 18, 10, fire ? '#d8561c' : '#3d6f4a');
  }
  altitude(x, y, w, h, s) {
    const c = this.ctx; this.panel(x, y, w, h);
    const top = y + 18, bot = y + h - 30, span = bot - top;
    const yy = a => bot - (a / 1100) * span;
    c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(x + w * 0.5, top); c.lineTo(x + w * 0.5, bot); c.stroke();
    const names = ['LOW', 'MID', 'HIGH'];
    for (let i = 0; i < 3; i++) { const ty = yy(TIER_ALT[i]); c.beginPath(); c.moveTo(x + w * 0.3, ty); c.lineTo(x + w * 0.7, ty); c.stroke(); this.label(names[i], x + w * 0.5, ty - 8, 9, s.tierCmd === i ? RED : INK); }
    const cloudY = yy(CLOUD_TOP); c.fillStyle = 'rgba(160,120,90,.55)'; c.fillRect(x + 5, cloudY, w - 10, bot - cloudY + 4);
    const my = yy(s.y);
    c.fillStyle = s.leak > 0 ? RED : BRASS_D; c.beginPath(); c.moveTo(x + w * 0.2, my); c.lineTo(x + w * 0.42, my - 6); c.lineTo(x + w * 0.42, my + 6); c.closePath(); c.fill();
    this.label(Math.round(s.y) + ' m', x + w * 0.5, y + h - 14, 11);
    if (s.leak > 0) this.label('LEAK', x + w * 0.5, y + 10, 11, RED);
  }
  telegraph(x, y, w, h, s) {
    const c = this.ctx; this.panel(x, y, w, h);
    const n = THROTTLE.length, step = (h - 36) / n;
    for (let i = n - 1; i >= 0; i--) {
      const yy = y + 16 + (n - 1 - i) * step + step / 2, on = s.throttleIdx === i;
      if (on) { c.fillStyle = BRASS; c.fillRect(x + 6, yy - step / 2 + 2, w - 12, step - 4); }
      this.label(THROTTLE[i].name, x + w / 2, yy, w > 90 ? 11 : 9, on ? '#2a1400' : INK);
    }
    this.label(Math.round(s.speed / KN) + ' kn', x + w / 2, y + h - 12, 12, s.stall > 0 ? RED : INK);
  }
  silhouette(x, y, w, h, s, t) {
    const c = this.ctx; this.panel(x, y, w, h);
    const k = CLASSES[s.cls], cx = x + w / 2, cy = y + h / 2 + 6, L = h * 0.7, W = L * k.W / k.L * 2.2;
    c.save(); c.translate(cx, cy);
    c.fillStyle = 'rgba(60,40,20,.5)'; c.strokeStyle = INK; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(0, -L / 2); c.quadraticCurveTo(W * 0.62, -L * 0.2, W * 0.5, L * 0.1); c.lineTo(W * 0.4, L / 2); c.lineTo(-W * 0.4, L / 2); c.lineTo(-W * 0.5, L * 0.1); c.quadraticCurveTo(-W * 0.62, -L * 0.2, 0, -L / 2); c.closePath(); c.fill(); c.stroke();
    k.turrets.forEach((tu, i) => {
      const ty = -tu.z / k.L * L, off = s.turretOff[i] > 0;
      c.fillStyle = off ? 'rgba(163,38,42,.35)' : 'rgba(63,155,136,.28)'; c.beginPath(); c.moveTo(0 + 0, ty);
      const a = (tu.dir - 90) * Math.PI / 180, half = tu.arc * Math.PI / 360; c.arc(0, ty, W * 0.62, a - half, a + half); c.closePath(); c.fill();
      c.fillStyle = off ? RED : BRASS; c.beginPath(); c.arc(0, ty, 4.5, 0, 6.3); c.fill(); c.strokeStyle = INK; c.stroke();
    });
    for (let i = 0; i < 2; i++) if (s.fireT[i] > 0) { c.fillStyle = (t * 8 + i) % 2 > 1 ? '#ffb347' : '#ff5a1c'; c.beginPath(); c.arc(i ? -W * 0.15 : W * 0.15, i ? L * 0.2 : -L * 0.15, 6 + 2 * Math.sin(t * 12 + i), 0, 6.3); c.fill(); }
    if (s.leak > 0) { c.fillStyle = '#4aa3d8'; c.beginPath(); c.arc(0, L * 0.05, 5, 0, 6.3); c.fill(); }
    c.fillStyle = s.rudderOff > 0 ? RED : INK; c.fillRect(-4, L / 2 - 2, 8, 6);
    if (s.stall > 0) this.label('STALLED', 0, 0, 11, RED);
    c.restore();
    this.bar(x + 10, y + 10, w - 20, 8, s.hp / s.maxHp, s.hp / s.maxHp > 0.35 ? GREEN : RED);
    this.label(`${Math.ceil(s.hp)}`, cx, y + 28, 10, INK, 'center', 'bold', w - 12);
  }
  ordnance(x, y, w, s, sel, h = 52) {
    const c = this.ctx, k = CLASSES[s.cls];
    const slots = [
      { key: '1', name: k.guns.he, f: k.reload ? 1 - Math.max(0, s.reload[0]) / (s.st.reload * (s.redline ? 0.8 : 1)) : 1, on: sel === 1 },
      { key: '2', name: k.guns.ap, f: 1 - Math.max(0, s.reload[1]) / (s.st.reload * (s.redline ? 0.8 : 1)), on: sel === 2 }
    ];
    if (k.special) slots.push({ key: '3', name: k.special.name, f: 1 - Math.max(0, s.reload[2]) / k.special.cd, on: sel === 3 });
    const sw = (w - (slots.length - 1) * 6) / slots.length;
    slots.forEach((sl, i) => {
      const bx = x + i * (sw + 6); this.panel(bx, y, sw, h, 6);
      if (sl.on) { c.strokeStyle = '#ff9e2c'; c.lineWidth = 3; c.beginPath(); c.roundRect(bx + 1, y + 1, sw - 2, h - 2, 6); c.stroke(); }
      this.label(sl.key, bx + 11, y + 14, 15, RED); this.label(sl.name, bx + sw / 2 + 8, y + 14, 11, INK, 'center', 'bold', sw - 30);
      this.bar(bx + 8, y + h - 18, sw - 16, 8, sl.f, sl.f >= 1 ? GREEN : AMBER);
      this.label(sl.f >= 1 ? 'READY' : '', bx + sw / 2, y + h - 30, 9, GREEN);
    });
  }
  utilities(x, y, s, size = 44) {
    const c = this.ctx, k = CLASSES[s.cls];
    const items = [{ key: 'C', name: 'CREW', f: 1 - Math.max(0, s.dcCd) / 28 }, ...(CLASSES[s.cls].naval ? [] : [{ key: 'V', name: 'VENT', f: 1 - Math.max(0, s.ventCd) / 4 }])];
    if (k.utility[0]) items.push({ key: 'G', name: k.utility[0].name.split(' ').pop().toUpperCase(), f: 1 - Math.max(0, s.utilCd) / k.utility[0].cd });
    if (k.utility[1]) items.push({ key: 'B', name: 'BOOST', f: 1 - Math.max(0, s.odCdT) / k.utility[1].cd });
    items.forEach((it, i) => {
      const bx = x + i * (size + 6); this.panel(bx, y, size, size, 6);
      c.fillStyle = it.f >= 1 ? 'rgba(63,155,136,.35)' : 'rgba(224,138,30,.35)'; c.fillRect(bx + 4, y + size - 4 - (size - 8) * it.f, size - 8, (size - 8) * it.f);
      this.label(it.key, bx + size / 2, y + size * 0.38, 16, RED); this.label(it.name, bx + size / 2, y + size * 0.74, 8.5);
    });
  }

  // ---------- minimap ----------
  minimap(cx, cy, R, w, p, t) {
    const c = this.ctx, scale = R / 3000, sn = Math.sin(p.h), cs = Math.cos(p.h);
    const px = (x, z) => cx + ((z - p.z) * sn - (x - p.x) * cs) * scale;
    const py = (x, z) => cy - ((x - p.x) * sn + (z - p.z) * cs) * scale;
    this.bezel(cx, cy, R);
    c.save(); c.beginPath(); c.arc(cx, cy, R * 0.9, 0, 6.3); c.clip();
    c.fillStyle = 'rgba(255,230,170,.35)'; c.fillRect(cx - R, cy - R, R * 2, R * 2);
    c.lineWidth = 1;
    // range rings: detection (dashed blue) and gun range (brass)
    const det = w.detectRange(p) * scale, gr = gunRange(p) * scale;
    c.strokeStyle = BLUE; c.setLineDash([4, 4]); c.beginPath(); c.arc(cx, cy, det, 0, 6.3); c.stroke(); c.setLineDash([]);
    c.strokeStyle = BRASS_D; c.lineWidth = 1.5; c.beginPath(); c.arc(cx, cy, gr, 0, 6.3); c.stroke();
    c.strokeStyle = 'rgba(90,60,20,.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(cx, cy - R); c.lineTo(cx, cy + R); c.moveTo(cx - R, cy); c.lineTo(cx + R, cy); c.stroke();
    // islands: shaded by whether they block the player's current altitude
    for (const o of w.islands) {
      const blocks = !(p.y + p.H * 0.6 < o.bottom - 50 || p.y - p.H * 0.5 > o.top + 50);
      c.fillStyle = blocks ? 'rgba(105,78,52,.85)' : 'rgba(105,78,52,.3)'; c.strokeStyle = 'rgba(60,40,20,.8)';
      c.beginPath(); c.arc(px(o.x, o.z), py(o.x, o.z), Math.max(2, o.r * 0.85 * scale), 0, 6.3); c.fill(); c.stroke();
    }
    if (w.vortex) {                                                    // the whirlpool: rim ring and calm eye
      const vx = px(w.vortex.x, w.vortex.z), vy = py(w.vortex.x, w.vortex.z);
      c.strokeStyle = 'rgba(150,60,170,.55)'; c.setLineDash([6, 5]); c.lineWidth = 2; c.beginPath(); c.arc(vx, vy, w.vortex.R * 0.55 * scale, 0, 6.3); c.stroke(); c.setLineDash([]);
      c.fillStyle = 'rgba(255,200,90,.35)'; c.beginPath(); c.arc(vx, vy, w.vortex.eye * scale, 0, 6.3); c.fill();
    }
    for (const h of w.hazards) {                                       // pending lightning / meteor strikes
      const hx = px(h.x, h.z), hy = py(h.x, h.z), k = h.t / h.T, hot = h.k === 'meteor' ? '255,120,50' : '120,150,255';
      c.fillStyle = `rgba(${hot},${0.18 + 0.3 * k})`; c.strokeStyle = `rgba(${hot},.95)`; c.lineWidth = 1.5;
      c.beginPath(); c.arc(hx, hy, Math.max(4, h.r * scale), 0, 6.3); c.fill(); c.stroke();
    }
    for (const sm of w.smokes) if (sm.life > 0) { c.fillStyle = 'rgba(120,120,120,.4)'; c.beginPath(); c.arc(px(sm.x, sm.z), py(sm.x, sm.z), sm.r * scale, 0, 6.3); c.fill(); }
    for (const b of w.beacons) {
      const bx = px(b.x, b.z), by = py(b.x, b.z);
      c.strokeStyle = b.owner >= 0 ? TEAM[b.owner] : BRASS_D; c.lineWidth = 2; c.beginPath(); c.arc(bx, by, b.r * scale, 0, 6.3); c.stroke();
      c.fillStyle = b.owner >= 0 ? TEAM[b.owner] : '#b59a55'; c.beginPath(); c.arc(bx, by, 7, 0, 6.3); c.fill(); this.label(b.name, bx, by, 9, '#fff');
    }
    if (w.cargo && w.cargo.alive) { const cx2 = px(w.cargo.x, w.cargo.z), cy2 = py(w.cargo.x, w.cargo.z); c.fillStyle = '#ffd24a'; c.strokeStyle = INK; c.beginPath(); c.rect(cx2 - 5, cy2 - 5, 10, 10); c.fill(); c.stroke(); }
    for (const s of w.ships) {
      if (s === p || !s.alive || s.cls === 'zeppelin') continue;
      const friend = s.team === p.team; if (!friend && !w.isSpotted(p.team, s)) continue;
      const sx = px(s.x, s.z), sy = py(s.x, s.z);
      c.save(); c.translate(sx, sy); c.rotate(p.h - s.h);
      c.fillStyle = TEAM[s.team]; c.strokeStyle = INK; c.lineWidth = 1; const sz = 4 + s.L / 60;
      c.beginPath(); c.moveTo(0, -sz); c.lineTo(sz * 0.7, sz * 0.8); c.lineTo(-sz * 0.7, sz * 0.8); c.closePath(); c.fill(); c.stroke(); c.restore();
      const dy = s.y - p.y;
      if (Math.abs(dy) > 120) this.label(dy > 0 ? '▲' : '▼', sx + 9, sy, 8, TEAM[s.team]);
    }
    c.restore();
    // player arrow (always up)
    c.fillStyle = '#ffd24a'; c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx, cy - 9); c.lineTo(cx + 6, cy + 7); c.lineTo(cx, cy + 3); c.lineTo(cx - 6, cy + 7); c.closePath(); c.fill(); c.stroke();
    this.label('N↑ heading-up', cx, cy + R * 1.2, 9, PARCH);
  }

  // ---------- spyglass ----------
  spyglass(W, H, p, w, rig, proj, aimInfo) {
    const c = this.ctx, cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.46;
    c.save(); c.fillStyle = 'rgba(10,6,2,.94)'; c.beginPath(); c.rect(0, 0, W, H); c.arc(cx, cy, R, 0, 6.3, true); c.fill('evenodd');
    c.strokeStyle = BRASS; c.lineWidth = 10; c.beginPath(); c.arc(cx, cy, R, 0, 6.3); c.stroke();
    c.strokeStyle = BRASS_D; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, R - 8, 0, 6.3); c.stroke();
    c.strokeStyle = 'rgba(20,12,4,.9)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(cx - R * 0.95, cy); c.lineTo(cx - 14, cy); c.moveTo(cx + 14, cy); c.lineTo(cx + R * 0.95, cy); c.moveTo(cx, cy - R * 0.95); c.lineTo(cx, cy - 14); c.moveTo(cx, cy + 14); c.lineTo(cx, cy + R * 0.95); c.stroke();
    for (let i = 1; i <= 8; i++) { const d = i * R * 0.1, s = i % 5 ? 4 : 8; c.beginPath(); c.moveTo(cx + d, cy - s); c.lineTo(cx + d, cy + s); c.moveTo(cx - d, cy - s); c.lineTo(cx - d, cy + s); c.moveTo(cx - s, cy + d); c.lineTo(cx + s, cy + d); c.moveTo(cx - s, cy - d); c.lineTo(cx + s, cy - d); c.stroke(); }
    c.strokeStyle = '#ff5a3a'; c.lineWidth = 1.5; c.beginPath(); c.arc(cx, cy, 5, 0, 6.3); c.stroke();
    c.restore();
    const e = aimInfo.target;
    if (e) {
      // lead solution: where the target will be when the shell lands
      const k = CLASSES[p.cls], ss = k.shellSpeed;
      let t = aimInfo.dist / (ss * 0.85), lx = e.x, ly = e.y, lz = e.z;
      const vx = Math.sin(e.h) * e.speed, vz = Math.cos(e.h) * e.speed;
      for (let i = 0; i < 3; i++) { lx = e.x + vx * t; lz = e.z + vz * t; ly = e.y + e.vy * t * 0.5; t = solveAim(p.x, p.y + p.H * 0.3, p.z, lx, ly, lz, ss, w.gravity).t; }
      const a = proj(e.x, e.y, e.z); const ax = a.x, ay = a.y, aok = a.ok;
      const b = proj(lx, ly, lz);
      if (aok && b.ok) {
        c.strokeStyle = '#ffd24a'; c.fillStyle = '#ffd24a'; c.lineWidth = 1.5;
        for (let i = 1; i <= 4; i++) { const f = i / 4, tx = ax + (b.x - ax) * f, ty = ay + (b.y - ay) * f; c.beginPath(); c.moveTo(tx, ty - 6); c.lineTo(tx, ty + 6); c.stroke(); }
        c.beginPath(); c.moveTo(b.x, b.y - 9); c.lineTo(b.x + 7, b.y); c.lineTo(b.x, b.y + 9); c.lineTo(b.x - 7, b.y); c.closePath(); c.stroke();
        c.strokeStyle = 'rgba(255,255,255,.5)'; c.strokeRect(ax - 14, ay - 9, 28, 18);
      }
      const dAlt = Math.round(e.y - p.y), nav = !!CLASSES[p.cls].naval;
      this.label(`FLIGHT ${t.toFixed(1)} s`, cx, cy + R + 22, 15, '#ffd24a');
      this.label(`RANGE ${Math.round(aimInfo.dist)} m`, nav ? cx + R * 0.55 : cx - R * 0.55, cy + R + 22, 13, PARCH);
      if (!nav) this.label(`ΔALT ${dAlt >= 0 ? '+' : ''}${dAlt} m ${dAlt > 60 ? '▲' : dAlt < -60 ? '▼' : '='}`, cx + R * 0.55, cy + R + 22, 13, Math.abs(dAlt) > 60 ? '#ff9e6a' : PARCH);
      // vertical altitude-delta ruler at the right edge of the lens
      if (!nav) { const rx = cx + R * 0.86, rh = R * 0.6; c.strokeStyle = PARCH; c.lineWidth = 1.5; c.beginPath(); c.moveTo(rx, cy - rh); c.lineTo(rx, cy + rh); c.stroke();
      const my = cy - Math.max(-1, Math.min(1, dAlt / 400)) * rh; c.fillStyle = '#ffd24a'; c.beginPath(); c.moveTo(rx - 10, my); c.lineTo(rx, my - 5); c.lineTo(rx, my + 5); c.closePath(); c.fill(); }
    } else this.label(`${Math.round(aimInfo.dist)} m`, cx, cy + R + 22, 14, PARCH);
  }

  // ---------- frame ----------
  draw(st) {
    const c = this.ctx, pr = this.pr, W = this.w, H = this.h, t = st.t;
    c.setTransform(pr, 0, 0, pr, 0, 0); c.clearRect(0, 0, W, H);
    const w = st.world, p = w && w.player;
    if (!p) return;
    const u = Math.max(0.62, Math.min(1.25, Math.min(W / 1280, H / 720)));
    const touch = st.touch, nav = !!CLASSES[p.cls].naval;
    // minimap
    const R = (touch ? 58 : 96) * u;
    this.minimap(R + 18, R + 18 + 4, R, w, p, t);
    // score / objective
    this.scoreBar(W, u, st, w);
    if (st.spy) this.spyglass(W, H, p, w, st.rig, st.proj, st.aim);
    else this.crosshair(W, H, st.aim);
    if (st.aim && st.aim.target && !st.spy) this.targetPanel(W, H, u, st.aim, p);
    // bottom cluster
    const cw = 560 * u, ch = 150 * u, cx0 = W / 2 - cw / 2, cy0 = H - ch - 10;
    if (!touch) {
      this.telegraph(cx0, cy0 - 6 * u, 98 * u, ch + 6 * u, p);
      this.rudder(cx0 + 98 * u + 70 * u, cy0 + ch * 0.5, 58 * u, p);
      if (nav) { this.compass(cx0 + 98 * u + 70 * u * 3 + 6 * u, cy0 + ch * 0.5, 68 * u, p); this.seaPanel(cx0 + cw - 86 * u, cy0 - 6 * u, 86 * u, ch + 6 * u, p, w); }
      else {
        this.boiler(cx0 + 98 * u + 70 * u * 3 + 6 * u, cy0 + ch * 0.5, 68 * u, p, t);
        this.altitude(cx0 + cw - 86 * u, cy0 - 6 * u, 86 * u, ch + 6 * u, p);
      }
      this.silhouette(18, H - 190 * u - 10, 140 * u, 190 * u, p, t);
      this.ordnance(W - 290 * u - 14, H - 60 * u - 70 * u, 290 * u, p, st.sel, 56 * u);
      this.utilities(W - 290 * u - 14, H - 56 * u - 10, p, 50 * u);
    } else {
      // compact touch layout: the thumbs own the bottom of the screen
      if (nav) this.compass(W / 2 - 46, 118, 36, p); else this.boiler(W / 2 - 46, 118, 36, p, t);
      this.rudder(W / 2 + 34, 114, 30, p);
      this.silhouette(10, 2 * R + 34, 64, 92, p, t); if (!nav) this.altitude(W - 160, 70, 52, 132, p);
    }
    // ephemeral messages
    for (let i = this.msgs.length - 1; i >= 0; i--) {
      const m = this.msgs[i]; m.t -= st.dt; if (m.t <= 0) { this.msgs.splice(i, 1); continue; }
    }
    this.msgs.forEach((m, i) => { c.globalAlpha = Math.min(1, m.t * 2, (m.max - m.t) * 8 + 0.2); this.label(m.text, W / 2, H * 0.24 + i * 28 * u, 22 * u, m.color); });
    c.globalAlpha = 1;
    if (p.outT > 0) this.label(`LEAVING THE BATTLEFIELD  ${Math.max(0, 8 - p.outT).toFixed(0)}`, W / 2, H * 0.34, 20 * u, '#ff6a4a');
    if (!p.alive) this.label('SHIP DOWNED', W / 2, H * 0.4, 34 * u, '#ff6a4a');
  }

  crosshair(W, H, aim) {
    const c = this.ctx, cx = W / 2, cy = H / 2;
    c.strokeStyle = aim && aim.target ? '#ffd24a' : 'rgba(255,235,190,.85)'; c.lineWidth = 2;
    c.beginPath(); c.arc(cx, cy, 14, 0, 6.3); c.moveTo(cx - 24, cy); c.lineTo(cx - 8, cy); c.moveTo(cx + 8, cy); c.lineTo(cx + 24, cy); c.moveTo(cx, cy - 24); c.lineTo(cx, cy - 8); c.moveTo(cx, cy + 8); c.lineTo(cx, cy + 24); c.stroke();
    if (aim) this.label(`${Math.round(aim.dist)} m`, cx, cy + 36, 12, 'rgba(255,235,190,.9)');
  }

  targetPanel(W, H, u, aim, p) {
    const e = aim.target, x = W / 2 - 110 * u, y = 62 * u, w = 220 * u, h = 52 * u;
    this.panel(x, y, w, h, 6);
    this.label(`${e.name}  •  ${e.brain && e.brain.P && !e.brain.drone && CLASSES[e.cls].role !== 'Boss' ? e.brain.P.name : CLASSES[e.cls].klass}`, W / 2, y + 14 * u, 11 * u);
    this.bar(x + 10, y + 26 * u, w - 20, 8 * u, e.hp / e.maxHp, e.team === p.team ? GREEN : RED);
    const dAlt = Math.round(e.y - p.y), fl = (aim.dist / CLASSES[p.cls].shellSpeed * 1.1).toFixed(1);
    this.label(CLASSES[p.cls].naval ? `${Math.round(aim.dist)} m   bearing ${String(Math.round(((Math.atan2(e.x - p.x, e.z - p.z) * -180 / Math.PI) % 360 + 360) % 360)).padStart(3, '0')}°   ${fl} s`
      : `${Math.round(aim.dist)} m   ${dAlt >= 0 ? '+' : ''}${dAlt} m ${dAlt > 60 ? '▲' : dAlt < -60 ? '▼' : '='}   ${fl} s`, W / 2, y + 43 * u, 10.5 * u);
  }

  scoreBar(W, u, st, w) {
    const c = this.ctx, mw = 360 * u, x = W / 2 - mw / 2, y = 8, h = 44 * u;
    this.panel(x, y, mw, h, 8);
    const mode = w.mode.id;
    if (mode === 'domination') {
      const s0 = w.score[0], s1 = w.score[1];
      this.bar(x + 14, y + 8, mw / 2 - 40, 10 * u, s0 / 1000, TEAM[0]); this.bar(x + mw / 2 + 26, y + 8, mw / 2 - 40, 10 * u, s1 / 1000, TEAM[1]);
      this.label(`${Math.floor(s0)}`, x + 22, y + 28 * u, 13 * u, TEAM[0], 'left'); this.label(`${Math.floor(s1)}`, x + mw - 22, y + 28 * u, 13 * u, TEAM[1], 'right');
      w.beacons.forEach((b, i) => { const bx = x + mw / 2 + (i - 1) * 26; c.fillStyle = b.owner >= 0 ? TEAM[b.owner] : '#b59a55'; c.beginPath(); c.arc(bx, y + 17 * u, 10 * u, 0, 6.3); c.fill(); this.label(b.name, bx, y + 17 * u, 11 * u, '#fff'); if (b.owner < 0 && b.progress) { c.strokeStyle = TEAM[b.progress > 0 ? 0 : 1]; c.lineWidth = 3; c.beginPath(); c.arc(bx, y + 17 * u, 12 * u, -1.57, -1.57 + 6.28 * Math.abs(b.progress)); c.stroke(); } });
      this.label(`${p5(w.teamAlive(0))} v ${p5(w.teamAlive(1))}`, x + mw / 2, y + 36 * u, 10 * u);
    } else if (mode === 'carrier') {
      const b = w.boss, f = Math.max(0, b.hp / b.maxHp), drones = Math.max(0, w.teamAlive(1) - 1);
      this.label('SIEGE THE HALCYON MATRIARCH', x + mw / 2, y + 11 * u, 11 * u);
      this.bar(x + 14, y + 20 * u, mw - 28, 9 * u, f, b.aegis > 0 ? '#5aa9d8' : '#d8503c');
      this.label(b.alive ? (b.aegis > 0 ? `AEGIS UP: ${drones} drones (sink ${Math.max(1, drones - 2)} to drop it)  ·  hull ${Math.round(f * 100)}%` : `AEGIS DOWN: strike the hull!  ·  ${Math.round(f * 100)}%`) : 'THE MATRIARCH IS DOWN', x + mw / 2, y + 38 * u, 10 * u, b.alive ? (b.aegis > 0 ? '#2d6f99' : '#a3262a') : '#3d8f4f');
    } else if (mode === 'training') {
      this.label('TRAINING FLIGHT', x + mw / 2, y + 16 * u, 12 * u);
      this.label(w.target.alive ? 'Follow the coach: sink the Target Skiff' : 'TARGET SUNK', x + mw / 2, y + 34 * u, 10 * u, w.target.alive ? INK : '#3d8f4f');
    } else if (mode === 'colossus') {
      const b = w.boss, f = Math.max(0, b.hp / b.maxHp);
      this.label('SLAY THE BRASS LEVIATHAN', x + mw / 2, y + 11 * u, 11 * u);
      this.bar(x + 14, y + 20 * u, mw - 28, 9 * u, f, '#d8503c');
      [0.66, 0.33].forEach(t => { c.fillStyle = INK; c.fillRect(x + 14 + (mw - 28) * t - 1, y + 19 * u, 2, 11 * u); });
      this.label(b.alive ? `Hull ${Math.round(f * 100)}%  ·  allies ${w.teamAlive(0)}  ·  drones ${Math.max(0, w.teamAlive(1) - 1)}` : 'THE LEVIATHAN IS DOWN', x + mw / 2, y + 38 * u, 10 * u, b.alive ? INK : '#3d8f4f');
    } else {
      const cg = w.cargo, f = Math.max(0, Math.min(1, (cg.z + 3000) / 6050));
      this.label(mode === 'escort' ? 'ESCORT THE BULLION ZEPPELIN' : 'INTERCEPT THE BULLION ZEPPELIN', x + mw / 2, y + 11 * u, 11 * u);
      this.bar(x + 14, y + 20 * u, mw - 28, 8 * u, f, '#ffd24a'); this.label(cg.alive ? `Cargo hull ${Math.round(cg.hp / cg.maxHp * 100)}%` : 'CARGO LOST', x + mw / 2, y + 36 * u, 10 * u, cg.alive ? INK : RED);
    }
    const mins = Math.floor(w.time / 60), secs = Math.floor(w.time % 60);
    this.label(`${mins}:${secs < 10 ? '0' : ''}${secs}`, x + mw + 26, y + 14, 12, PARCH);
  }
}
function p5(n) { return n; }
