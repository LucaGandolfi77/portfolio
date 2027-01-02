/** The little round map: a piece of the folded one, turned the way you are going. The town is drawn once, then only moved. */
import { REGION as R } from '../data/region.js';
import { store } from './save.js';
const INK = '#2b2a26', PAPER = '#f1e9d6', HOT = '#d98324';
export class Mini {
  constructor(canvas, map) { this.c = canvas; this.map = map; this.z = 0.6; }
  /** The whole town at one pixel per metre: about 10 MB, kept only while the little map is wanted. */
  #town() { const c = this.base = document.createElement('canvas'); c.width = R.x1 - R.x0; c.height = R.z1 - R.z0; const g = c.getContext('2d'); g.fillStyle = PAPER; g.fillRect(0, 0, c.width, c.height); g.translate(-R.x0, -R.z0); g.lineJoin = g.lineCap = 'round'; this.map.ground(g, 1, 3); }
  show(on) { this.c.hidden = !on; if (!on) { this.base = null; this.S = 0; } else if (!this.base) this.#town(); }
  draw(b, job, dt, units = []) {
    if (this.c.hidden) return; const c = this.c, d = Math.min(devicePixelRatio || 1, 2); if (!this.S || this.W !== innerWidth || this.H !== innerHeight || this.d !== d) { this.S = c.clientWidth; this.W = innerWidth; this.H = innerHeight; this.d = d; if (!this.S) return; c.width = c.height = Math.round(this.S * d); }
    const S = this.S, r = S / 2, cy = r * 1.28, g = c.getContext('2d'), h = store.calm ? 0 : b.h, v = Math.hypot(b.v, b.slip || 0); this.z += ((b.alt > 3 || v > 9 ? 0.4 : 0.62) - this.z) * Math.min(1, dt * 1.5); const z = this.z, co = Math.cos(h), si = Math.sin(h);
    const at = (x, y) => { const u = (x - b.x) * z, w = (y - b.z) * z; return [r + u * co + w * si, cy - u * si + w * co]; };
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = PAPER; g.fillRect(0, 0, S, S); g.save(); g.translate(r, cy); g.rotate(-h); g.scale(z, z); g.translate(-b.x, -b.z); g.drawImage(this.base, R.x0, R.z0);
    if (job?.goal && job.path && !(b.alt > 6)) { const t = job.path; g.strokeStyle = HOT; g.lineWidth = 4 / z; g.lineJoin = g.lineCap = 'round'; g.beginPath(); g.moveTo(b.x, b.z); for (let i = 0; i < t.s.length; i++) if (t.s[i] > job.s) g.lineTo(t.p[i * 2], t.p[i * 2 + 1]); g.stroke(); } g.restore();
    const dot = (x, y, q, c = HOT) => { g.beginPath(); g.arc(x, y, q, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 2; g.strokeStyle = PAPER; g.stroke(); };
    if (job?.goal) { let [x, y] = at(job.goal.x, job.goal.z); const l = Math.hypot(x - r, y - r), m = r - 9; if (l > m) { x = r + (x - r) / l * m; y = r + (y - r) / l * m; } dot(x, y, 6); }
    for (const u of units) if (!u.away) { let [x, y] = at(u.x, u.z); const l = Math.hypot(x - r, y - r), m = r - 8; if (l > m) { x = r + (x - r) / l * m; y = r + (y - r) / l * m; } dot(x, y, 5, performance.now() % 500 < 250 ? '#2f6fd0' : '#16305f'); }
    g.save(); g.translate(r, cy); g.rotate(b.h - h); g.beginPath(); g.moveTo(0, -9); g.lineTo(6.5, 7); g.lineTo(0, 3.5); g.lineTo(-6.5, 7); g.closePath(); g.fillStyle = '#b4452c'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = PAPER; g.stroke(); g.restore();
    g.font = '600 11px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = PAPER; g.fillStyle = INK; const nx = r - si * (r - 9), ny = r - co * (r - 9); g.strokeText('N', nx, ny); g.fillText('N', nx, ny);
  }
}
