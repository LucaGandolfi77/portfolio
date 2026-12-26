// Plain 2D drawing for browsers without WebGL 2. Same calls as the painter.
import { MAX_QUADS } from './gl.js';
const css = (c, a = 1) => `rgba(${c.map((v) => Math.round(Math.min(1, v) * 255)).join(',')},${a})`;
export class FlatPainter {
  constructor(canvas) { this.canvas = canvas; this.c = canvas.getContext('2d'); this.q = []; this.state = { light: [0, 0], wall: [0, 0], board: [0, 0, 40, 0], pal: null }; this.flat = true; }
  upload() {} setBg() {}
  resize(w, h) { this.canvas.width = w; this.canvas.height = h; this.w = w; this.h = h; }
  begin() { this.q.length = 0; } glass() {}
  quad(...a) { if (this.q.length < MAX_QUADS) this.q.push(a); }
  end() {
    const { c, state: s } = this, [bx, by, z, on] = s.board; c.fillStyle = '#0f1a24'; c.fillRect(0, 0, this.w, this.h);
    if (on) { c.fillStyle = '#050a10'; c.fillRect(bx, by, z * 7, z * 13); c.strokeStyle = '#8fa3b3'; c.lineWidth = z * 0.12; c.strokeRect(bx - z * 0.1, by - z * 0.1, z * 7.2, z * 13.2); }
    const pal = []; for (let i = 0; i < 9; i++) pal.push([s.pal[i * 3], s.pal[i * 3 + 1], s.pal[i * 3 + 2]]);
    for (const [x, y, size, turn, kind, mask, , , heat, glow, alpha, style] of this.q) {
      if (style === 3) continue; const g = size * 0.05, h = size / 2; c.save(); c.translate(x, y); c.rotate(turn); c.globalAlpha = alpha;
      const l = mask & 8 ? -h : -h + g, r = mask & 2 ? h : h - g, t = mask & 1 ? -h : -h + g, b = mask & 4 ? h : h - g, col = pal[kind];
      if (style === 1) { c.strokeStyle = css(col); c.lineWidth = g; c.strokeRect(l + g, t + g, r - l - 2 * g, b - t - 2 * g); }
      else { const m = Math.max(heat * 0.7, glow * 0.8), hot = heat > glow ? [1, 0.6, 0.2] : [1, 1, 1]; c.fillStyle = css(col.map((v, i) => v * (1 - m) + hot[i] * m)); c.fillRect(l, t, r - l, b - t); if (style === 0) mark(c, kind, size); }
      c.restore();
    }
  }
}
function mark(c, k, z) {
  c.fillStyle = c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = z * 0.07; c.beginPath();
  if (k === 1) for (const [x, y, r] of [[-0.13, 0.1, 0.11], [0.13, 0.06, 0.08], [0, -0.16, 0.07]]) { c.moveTo((x + r) * z, y * z); c.arc(x * z, y * z, r * z, 0, 7); }
  if (k === 2) for (const d of [-0.15, 0, 0.15]) { c.moveTo((d - 0.13) * z, (d * -1 - 0.13) * z); c.lineTo((d + 0.13) * z, (d * -1 + 0.13) * z); }
  if (k === 3) c.arc(0, 0, z * 0.18, 0, 7);
  if (k === 4) { c.moveTo(0, -z * 0.24); c.lineTo(z * 0.24, 0); c.lineTo(0, z * 0.24); c.lineTo(-z * 0.24, 0); c.closePath(); }
  if (k === 7) for (let i = 0; i < 9; i++) c.rect(((i % 3) * 0.22 - 0.24) * z, (((i / 3) | 0) * 0.22 - 0.24) * z, z * 0.05, z * 0.05);
  if (k === 2 || k === 3) c.stroke(); else c.fill();
}
