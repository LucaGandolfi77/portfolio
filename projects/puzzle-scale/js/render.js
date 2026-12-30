/* Scale Puzzle — canvas prism board: glass tiles, numbered path and preview ribbon */
import { PALETTE } from './config.js';
import { keyOf } from './generator.js';

const TAU = Math.PI * 2;

export class Board {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
    this.w = 560;
    this.h = 560;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    if (typeof ResizeObserver === 'function') {
      this._ro = new ResizeObserver(() => this.resize());
      this._ro.observe(canvas);
    }
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    const cssW = r.width > 2 ? r.width : 560;
    const cssH = r.height > 2 ? r.height : cssW;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = Math.max(220, cssW);
    this.h = Math.max(220, cssH);
    const pw = Math.round(this.w * this.dpr);
    const ph = Math.round(this.h * this.dpr);
    if (this.canvas.width !== pw) this.canvas.width = pw;
    if (this.canvas.height !== ph) this.canvas.height = ph;
  }

  metrics(size) {
    const pad = Math.max(10, Math.min(this.w, this.h) * 0.032);
    const cell = Math.min((this.w - pad * 2) / size, (this.h - pad * 2) / size);
    const ox = (this.w - cell * size) / 2;
    const oy = (this.h - cell * size) / 2;
    const gap = Math.max(3, cell * 0.06);
    return { cell, ox, oy, gap };
  }

  cellRect(r, c, size) {
    const m = this.metrics(size);
    return {
      x: m.ox + c * m.cell + m.gap / 2,
      y: m.oy + r * m.cell + m.gap / 2,
      s: m.cell - m.gap
    };
  }

  center(r, c, size) {
    const q = this.cellRect(r, c, size);
    return { x: q.x + q.s / 2, y: q.y + q.s / 2 };
  }

  hitTest(x, y, size) {
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const q = this.cellRect(r, c, size);
        if (x >= q.x && x <= q.x + q.s && y >= q.y && y <= q.y + q.s) return { r, c };
      }
    }
    return null;
  }

  roundRect(ctx, x, y, w, h, rad) {
    const r = Math.min(rad, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  drawTile(ctx, q, state, t, reduced, highContrast) {
    const radius = Math.max(8, q.s * 0.17);
    const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(t * 5);
    ctx.save();
    if (state.done || state.hint){
      ctx.shadowColor = state.hint ? PALETTE.gold : PALETTE.cyan;
      ctx.shadowBlur = (reduced ? 10 : 16 + pulse * 8);
    }
    const grad = ctx.createLinearGradient(q.x, q.y, q.x + q.s, q.y + q.s);
    if (state.hint){
      grad.addColorStop(0, 'rgba(255, 214, 120, .46)');
      grad.addColorStop(1, 'rgba(255, 150, 92, .24)');
    } else if (state.done){
      grad.addColorStop(0, 'rgba(92, 236, 255, .46)');
      grad.addColorStop(0.55, 'rgba(124, 142, 255, .32)');
      grad.addColorStop(1, 'rgba(176, 130, 255, .24)');
    } else if (highContrast){
      grad.addColorStop(0, '#231f4d');
      grad.addColorStop(1, '#110f2a');
    } else {
      grad.addColorStop(0, 'rgba(132, 150, 255, .19)');
      grad.addColorStop(0.5, 'rgba(74, 66, 150, .17)');
      grad.addColorStop(1, 'rgba(28, 26, 72, .4)');
    }
    ctx.fillStyle = grad;
    this.roundRect(ctx, q.x, q.y, q.s, q.s, radius);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = state.hint ? 'rgba(255, 222, 150, .95)'
      : state.done ? 'rgba(120, 242, 255, .9)'
      : highContrast ? 'rgba(214, 226, 255, .72)' : 'rgba(178, 176, 255, .3)';
    ctx.lineWidth = state.done || state.hint ? Math.max(1.8, q.s * 0.018) : 1.2;
    this.roundRect(ctx, q.x, q.y, q.s, q.s, radius);
    ctx.stroke();

    // glass sheen highlight
    ctx.save();
    this.roundRect(ctx, q.x, q.y, q.s, q.s, radius);
    ctx.clip();
    const sheen = ctx.createLinearGradient(q.x, q.y, q.x + q.s * 0.72, q.y + q.s * 0.5);
    sheen.addColorStop(0, state.hint ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.2)');
    sheen.addColorStop(0.55, 'rgba(255,255,255,.03)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(q.x, q.y, q.s, q.s * 0.58);
    ctx.restore();

    if (state.cursor){
      ctx.strokeStyle = highContrast ? '#ffffff' : PALETTE.gold;
      ctx.lineWidth = Math.max(2, q.s * 0.03);
      ctx.setLineDash([Math.max(4, q.s * 0.12), Math.max(3, q.s * 0.08)]);
      const off = Math.max(4, q.s * 0.07);
      this.roundRect(ctx, q.x - off, q.y - off, q.s + off * 2, q.s + off * 2, radius + off);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  draw(scene, fx) {
    const ctx = this.ctx;
    const size = scene.size || 3;
    const t = scene.time || 0;
    const reduced = !!scene.reducedMotion;
    const highContrast = !!scene.highContrast;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);

    const off = fx.offset();
    ctx.save();
    ctx.translate(off.x, off.y);

    const solution = scene.solution || new Map();
    const preview = scene.status === 'preview' ? (scene.previewProgress || 0) : -1;
    const completed = new Set(scene.completed || []);
    const sequence = scene.sequence || [];

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const q = this.cellRect(r, c, size);
        const key = keyOf({ r, c });
        const idx = solution.get(key);
        const done = completed.has(key);
        const hint = !!(scene.hint && scene.hint.r === r && scene.hint.c === c);
        const cursor = !!(scene.cursor && scene.cursor.r === r && scene.cursor.c === c);
        this.drawTile(ctx, q, { done, hint, cursor }, t, reduced, highContrast);

        let showNumber = false;
        if (idx){
          if (scene.showPattern) showNumber = true;
          else if (preview >= 0 && idx / Math.max(1, sequence.length) <= preview + 0.08) showNumber = true;
          else if (done && highContrast) showNumber = true;
        }
        if (showNumber && idx){
          ctx.save();
          ctx.fillStyle = hint ? '#fff6dc' : done ? '#eaffff' : highContrast ? '#ffffff' : 'rgba(234, 236, 255, .92)';
          ctx.font = `800 ${Math.max(11, q.s * 0.34)}px "Inter Local", Inter, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.shadowColor = 'rgba(4, 6, 20, .75)';
          ctx.shadowBlur = 4;
          ctx.fillText(String(idx), q.x + q.s / 2, q.y + q.s / 2 + 0.5);
          ctx.restore();
        }
        if (done && !showNumber){
          ctx.save();
          ctx.fillStyle = 'rgba(240, 252, 255, .92)';
          ctx.beginPath();
          ctx.arc(q.x + q.s / 2, q.y + q.s / 2, Math.max(2.5, q.s * 0.08), 0, TAU);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    // Animated preview ribbon
    if (preview >= 0 && sequence.length){
      const pts = sequence.map(cell => this.center(cell.r, cell.c, size));
      const upto = Math.min(pts.length - 1, Math.floor(preview * pts.length));
      ctx.save();
      const grad = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[pts.length - 1].x, pts[pts.length - 1].y);
      grad.addColorStop(0, PALETTE.cyan);
      grad.addColorStop(0.55, PALETTE.violet);
      grad.addColorStop(1, PALETTE.gold);
      ctx.strokeStyle = grad;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      if (!reduced){
        ctx.shadowColor = PALETTE.cyan;
        ctx.shadowBlur = 16;
      }
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i <= upto; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i <= upto; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();

      const active = pts[upto];
      if (active){
        const pulse = reduced ? 1 : 1 + Math.sin(t * 8) * 0.18;
        ctx.shadowColor = PALETTE.gold;
        ctx.shadowBlur = reduced ? 8 : 20;
        ctx.fillStyle = PALETTE.gold;
        ctx.beginPath();
        ctx.arc(active.x, active.y, Math.max(5, size * 1.2) * pulse, 0, TAU);
        ctx.fill();
      }
      // start marker
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = PALETTE.cyan;
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, 4, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // Ambient corner brackets around the grid for a glass deck feel
    if (!highContrast){
      const m = this.metrics(size);
      ctx.save();
      ctx.strokeStyle = 'rgba(169, 139, 255, .28)';
      ctx.lineWidth = 1.5;
      const b = 16;
      const x0 = m.ox + 2, y0 = m.oy + 2, x1 = m.ox + m.cell * size - 2, y1 = m.oy + m.cell * size - 2;
      const corners = [[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]];
      for (const [x, y, sx, sy] of corners){
        ctx.beginPath();
        ctx.moveTo(x + sx * b, y);
        ctx.lineTo(x, y);
        ctx.lineTo(x, y + sy * b);
        ctx.stroke();
      }
      ctx.restore();
    }

    fx.draw(ctx, this.w, this.h);
    ctx.restore();
  }
}
