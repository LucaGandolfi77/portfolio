// Turns the state of a match into quads for the painter, with all the motion:
// falling, fusing, pouring, light, cracks and shards. It never changes the match.
import { W, H, TICKS, fallInterval } from '../core/game.js';
import { ROT, cellColours } from '../core/pieces.js';
import { FROST, LEAD } from '../core/board.js';

export const PALETTES = {
  //        amber               sea                violet              coral               (spare)          clear            frost           lead
  glass: [[1, .66, .16], [.10, .70, .66], [.46, .27, .95], [.98, .27, .40], [.9, .9, .3], [.82, .93, 1], [.8, .86, .95], [.3, .32, .38]],
  clear: [[1.25, 1.12, .34], [.17, .60, 1.08], [.80, .22, .06], [.98, .58, .78], [.9, .9, .3], [.86, .95, 1], [.8, .86, .95], [.3, .32, .38]],
};
const N = W * H, ease = (t) => 1 - (1 - t) ** 3;
const DIRS = [[0, -1, 1], [1, 0, 2], [0, 1, 4], [-1, 0, 8], [1, -1, 16], [1, 1, 32], [-1, 1, 64], [-1, -1, 128]];
const maskOf = (cells, col) => cells.map(([x, y], i) => DIRS.reduce((m, [dx, dy, b]) => { const j = cells.findIndex(([a, c]) => a === x + dx && c === y + dy); return j >= 0 && col[j] === col[i] ? m | b : m; }, 0));

export class View {
  constructor(painter) {
    this.p = painter; this.calm = false; this.cell = 40; this.ox = 0; this.oy = 0; this.cellCss = 40; this.dpr = 1; this.slots = [];
    this.dy = new Float32Array(N); this.vy = new Float32Array(N); this.mask = new Uint8Array(N); this.old = new Uint8Array(N); this.mix = new Float32Array(N); this.heat = new Float32Array(N); this.flash = new Float32Array(N); this.lit = new Float32Array(N); this.reset();
    this.parts = []; this.wall = [0.25, 0.25]; this.glow = [0.7, 0.9, 1]; this.time = 0; this.px = 0; this.turn = 0; this.seed = 1; this.onFuse = null;
  }
  reset() { for (const a of [this.dy, this.vy, this.old, this.mix, this.heat, this.flash]) a.fill(0); this.mask.fill(255); this.lit.fill(-1); this.parts = []; this.fresh = true; this.pieceKey = null; }
  layout(board, dpr) { // board: css rect { x, y, cell }
    this.dpr = dpr; this.cellCss = board.cell; this.cell = board.cell * dpr; this.ox = board.x * dpr; this.oy = board.y * dpr;
  }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  on(e, g) {
    const { dy, heat, flash, lit, vy } = this;
    switch (e.type) {
      case 'spawn': this.pieceKey = null; break;
      case 'rotate': this.turn = this.calm ? 0 : -e.dir; break;
      case 'land': for (const i of e.cells) { heat[i] = 1; dy[i] = 0; vy[i] = 0; } if (!this.calm && e.rows > 1) this.dust(e.cells, g, e.rows); break;
      case 'hot': for (const i of e.cells) heat[i] = 1; break;
      case 'pour': case 'fall': {
        const mv = e.moves.map(([a, b]) => [b, dy[a] - ((b - a) / W), heat[a], vy[a], flash[a]]);
        for (const [a] of e.moves) { dy[a] = heat[a] = flash[a] = vy[a] = 0; }
        for (const [b, d, h, v, f] of mv) { dy[b] = this.calm && e.type === 'pour' ? 0 : d; heat[b] = h; vy[b] = v; flash[b] = f; }
        this.sticky = e.type === 'pour'; break;
      }
      case 'light': {
        lit.fill(-1); const at = (i, d) => { const t = this.time + d * 2 / TICKS; if (lit[i] < 0 || t < lit[i]) lit[i] = t; };
        e.panes.forEach((p) => p.cells.forEach((i, k) => at(i, p.dist[k]))); e.extra.forEach((x) => at(x.i, x.dist));
        this.glow = this.pal[e.panes[0].colour - 1].map((v) => v * 0.6 + 0.4); this.wall[0] = 2.2; this.exit = this.time + Math.max(...e.panes[0].dist) * 2 / TICKS; break;
      }
      case 'shatter': lit.fill(-1); this.exit = 0; e.cells.forEach((i, k) => { this.shards(i, e.kinds[k]); heat[i] = 0; flash[i] = 0; dy[i] = 0; }); for (const i of e.polished) flash[i] = 1; break;
      case 'drain': e.cells.forEach((k, x) => k && this.shards((H - 2) * W + x, k)); for (let i = 2 * W; i < N; i++) dy[i] = this.calm ? 0 : -2; break;
      case 'undo': this.reset(); break;
      default:
    }
  }
  shards(i, kind) {
    const x = this.ox + (i % W + 0.5) * this.cell, y = this.oy + (((i / W) | 0) + 0.5) * this.cell, c = this.cell; if (this.parts.length > 190) return;
    if (this.calm) { this.parts.push({ s: 0, x, y, vx: 0, vy: 0, w: 0, a: 0, z: c, k: kind, t: 0, l: 0.45, g: 0 }); return; }
    for (let n = 0; n < 2; n++) { const a = this.rnd() * 6.28, v = (1.5 + this.rnd() * 4) * c; this.parts.push({ s: 2, x: x + (this.rnd() - 0.5) * c * 0.5, y: y + (this.rnd() - 0.5) * c * 0.5, vx: Math.cos(a) * v + 1.6 * c, vy: Math.sin(a) * v - 3 * c, w: (this.rnd() - 0.5) * 9, a, z: c * (0.45 + this.rnd() * 0.5), k: kind, t: 0, l: 0.55 + this.rnd() * 0.4, g: 22 * c, q: (this.rnd() * 8) | 0 }); }
    this.parts.push({ s: 3, x, y, vx: 2.5 * c, vy: -0.6 * c, w: 0, a: 0, z: c * 2.3, k: kind, t: 0, l: 0.55, g: 0 });
  }
  dust(cells, g, rows) {
    for (const i of cells) { if (cells.includes(i + W)) continue; const x = this.ox + (i % W + 0.5) * this.cell, y = this.oy + (((i / W) | 0) + 1) * this.cell; for (let n = 0; n < 2; n++) this.parts.push({ s: 3, x: x + (this.rnd() - 0.5) * this.cell, y, vx: (this.rnd() - 0.5) * 5 * this.cell, vy: -this.rnd() * (1 + rows * 0.25) * this.cell, w: 0, a: 0, z: this.cell * 0.22, k: 1, t: 0, l: 0.35, g: 9 * this.cell }); }
  }

  drawPiece(p, x, y, size, style, alpha, heat, turn = 0, glow = 0) {
    const R = ROT[p.shape][p.r || 0], col = cellColours(p), masks = maskOf(R.cells, col), n = p.shape === 'duo' || p.shape === 'elbow' ? 1 : 1.5, s = Math.sin(turn), k = Math.cos(turn);
    R.cells.forEach(([cx, cy], i) => { const a = cx + 0.5 - n, b = cy + 0.5 - n; this.p.quad(x + (n + a * k - b * s) * size, y + (n + a * s + b * k) * size, size, turn, col[i], masks[i], 0, 0, heat, glow, alpha, style); });
  }

  frame(g, dt, frozen) {
    const { p, dy, vy, mask, old, mix, heat, flash, lit, cell, ox, oy } = this; if (!frozen) this.time += dt;
    const t = this.time, c = g.board.c;
    // offsets settle first: fused edges appear only once the glass is together
    if (!frozen) for (let i = 0; i < N; i++) {
      if (dy[i] < 0) { if (this.sticky) dy[i] = Math.min(0, dy[i] + dt * (6 + 9 * Math.min(1, -dy[i]))); else { vy[i] = Math.min(24, vy[i] + 70 * dt); dy[i] = Math.min(0, dy[i] + (12 + vy[i]) * dt); } if (!dy[i]) vy[i] = 0; }
      if (heat[i] > 0 && !(g.phase === 'hot' && g.hot.cells.includes(i))) heat[i] = Math.max(0, heat[i] - dt * (g.phase === 'settle' && this.sticky ? 1.1 : 2.6));
      if (flash[i] > 0) flash[i] = Math.max(0, flash[i] - dt * 2.4); if (mix[i] > 0) mix[i] = Math.max(0, mix[i] - dt * 6);
    }
    if (g.phase === 'hot') { const h = 1 - 0.5 * (g.t / g.hotFor); for (const i of g.hot.cells) heat[i] = h; }
    let fused = 0;
    for (let i = 0; i < N; i++) {
      const k = c[i]; if (!k) { mask[i] = 255; mix[i] = 0; continue; }
      let m = 0; const x = i % W, y = (i / W) | 0;
      if (k < FROST) for (const [a, b, bit] of DIRS) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const j = Y * W + X; if (c[j] === k && Math.abs(dy[j] - dy[i]) < 0.03) m |= bit; }
      if (m !== mask[i]) { if (mask[i] !== 255 && !this.fresh) { if ((m & 15) & ~(mask[i] & 15) && dy[i] === 0) { flash[i] = Math.max(flash[i], 0.45); fused++; } old[i] = mask[i]; mix[i] = 1; } mask[i] = m; }
    }
    this.fresh = false; if (fused > 1) this.onFuse?.(fused);
    // landing outline, then where molten glass would run
    if (g.piece && g.phase === 'fall') { const ly = g.landingY(); if (ly > g.piece.y) this.drawPiece(g.piece, ox + g.piece.x * cell, oy + ly * cell, cell, 1, 0.75, 0); }
    if (g.phase === 'hot') g.hot.to.forEach((j) => { if (!g.hot.cells.includes(j)) p.quad(ox + (j % W + 0.5) * cell, oy + (((j / W) | 0) + 0.5) * cell, cell, 0, 1, 0, 0, 0, 0, 0, 0.55 + 0.25 * Math.sin(t * 6) * (this.calm ? 0 : 1), 1); });
    for (let i = 0; i < N; i++) {
      const k = c[i]; if (!k) continue; let gl = flash[i], cr = mix[i];
      if (lit[i] >= 0) { const u = (t - lit[i]) * 5; if (u > 0) { gl = Math.min(1, u) * 0.95; cr = -0.5 - Math.min(1, u * 0.45); } }
      p.quad(ox + (i % W + 0.5) * cell, oy + (((i / W) | 0) + 0.5 + dy[i]) * cell, cell, 0, k, mask[i], old[i], cr, heat[i], gl, 1, 0);
    }
    if (g.piece && !g.done) {
      const q = g.piece, key = g.placed; if (this.pieceKey !== key) { this.pieceKey = key; this.px = q.x; this.turn = 0; this.born = 0; }
      if (!frozen) { this.px += (q.x - this.px) * (this.calm ? 1 : 1 - Math.exp(-dt * 45)); if (Math.abs(q.x - this.px) < 0.01) this.px = q.x; this.turn *= Math.exp(-dt * 32); if (Math.abs(this.turn) < 0.01) this.turn = 0; this.born = Math.min(1, this.born + dt * 7); }
      const every = g.soft ? Math.min(3, fallInterval(g.level)) : fallInterval(g.level), fr = (g.rules.gravity || g.soft) && g.phase === 'fall' && !g.grounded ? Math.min(1, g.t / every) : 0;
      this.drawPiece(q, ox + this.px * cell, oy + (q.y + (this.calm ? 0 : fr)) * cell, cell, 0, ease(this.born), 0.12 + 0.5 * (1 - this.born), this.turn * Math.PI / 2);
    }
    // walls
    if (!frozen) { for (const w of [0, 1]) this.wall[w] += ((this.calm ? 0.3 : 0.27 + 0.05 * Math.sin(t * 1.3 + w)) - this.wall[w]) * (1 - Math.exp(-dt * (g.phase === 'light' ? 1.5 : 4))); if (this.exit && t > this.exit) { this.wall[1] = 2.2; this.exit = 0; } }
    this.particles(frozen ? 0 : dt);
  }
  particles(dt) {
    const out = []; for (const q of this.parts) { q.t += dt; if (q.t >= q.l) continue; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.w * dt; const u = q.t / q.l; this.p.quad(q.x, q.y, q.z * (q.s === 3 ? 1 : 1 - u * 0.3), q.a, q.k, q.q || 0, 0, 0, 0, q.s === 3 ? 0 : 0.35 * (1 - u), q.s === 3 ? (1 - u) * 0.5 : Math.min(1, (1 - u) * 2.2), q.s); out.push(q); } this.parts = out;
  }
  // next pieces, in the panel slots (css rects)
  next(list) {
    list.forEach((q, i) => { const s = this.slots[i]; if (!s) return; const R = ROT[q.shape][0], w = R.x1 - R.x0 + 1, h = R.y1 - R.y0 + 1, z = Math.min(s.w / 3.1, s.h / 3.1, this.cellCss * 0.62) * this.dpr; this.drawPiece(q, (s.x + s.w / 2) * this.dpr - (R.x0 + w / 2) * z, (s.y + s.h / 2) * this.dpr - (R.y0 + h / 2) * z, z, 0, s.a ?? 1, 0); });
  }
}
