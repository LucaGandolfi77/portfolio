/* Cena della Ditta 2026 — shared canvas renderer (Red Curtain palette) */

export const THEME = {
  ink: '#140608',
  cream: '#fff3dc',
  yellow: '#ffdc3d',
  yellowHot: '#fff27a',
  gold: '#f4cf7a',
  goldDeep: '#d9a441',
  red: '#e0263a',
  redDeep: '#8e1020',
  green: '#39a96b',
  ticket: 'rgba(24, 8, 13, 0.94)',
  ticketStroke: 'rgba(244, 207, 122, 0.55)',
  dim: 'rgba(255, 243, 220, 0.72)'
};

export const Renderer = {
  theme: THEME,
  canvas: null,
  ctx: null,
  w: 0,
  h: 0,
  dpr: 1,
  init(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());
  },
  resize() {
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.canvas.style.width = this.w + 'px';
    this.canvas.style.height = this.h + 'px';
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  },
  cover(img, zoom = 1, ox = 0, oy = 0) {
    if (!img) return;
    const { ctx, w, h } = this;
    const scale = Math.max(w / img.width, h / img.height) * zoom;
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, (w - dw) / 2 + ox, (h - dh) / 2 + oy, dw, dh);
  },
  vignette(top = 0.3, bottom = 0.45) {
    const { ctx, w, h } = this;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, `rgba(8, 2, 5, ${top})`);
    g.addColorStop(0.42, 'rgba(8, 2, 5, 0.05)');
    g.addColorStop(1, `rgba(8, 2, 5, ${bottom})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  },
  sprite(img, x, y, w, h, alpha = 1, flip = false) {
    if (!img) return;
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = alpha;
    if (flip) {
      ctx.translate(x, y);
      ctx.scale(-1, 1);
      ctx.drawImage(img, -w / 2, 0, w, h);
    } else {
      ctx.drawImage(img, x - w / 2, y, w, h);
    }
    ctx.restore();
  },
  spriteFit(img, cx, cy, maxW, maxH, alpha = 1, anchorY = 0.5, flip = false) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return { w: 0, h: 0 };
    const ratio = img.naturalWidth / img.naturalHeight;
    let dw = maxW;
    let dh = dw / ratio;
    if (dh > maxH) {
      dh = maxH;
      dw = dh * ratio;
    }
    this.sprite(img, cx, cy - dh * anchorY, dw, dh, alpha, flip);
    return { w: dw, h: dh };
  },
  shadow(x, y, w, h, alpha = 0.35) {
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#080204';
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(1, w / 2), Math.max(1, h / 2), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },
  roundRect(x, y, w, h, r) {
    const { ctx } = this;
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  },
  panel(x, y, w, h, fill = THEME.ticket, stroke = THEME.ticketStroke) {
    const { ctx } = this;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = fill;
    this.roundRect(x, y, w, h, Math.min(22, w * 0.06, h * 0.28));
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 2;
    ctx.strokeStyle = stroke;
    this.roundRect(x, y, w, h, Math.min(22, w * 0.06, h * 0.28));
    ctx.stroke();
    ctx.restore();
  },
  text(text, x, y, size, color = THEME.cream, align = 'center', weight = 700, font = 'Georgia, serif') {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
    ctx.restore();
  },
  outlinedText(text, x, y, size, color = THEME.cream, stroke = 'rgba(8, 2, 4, 0.92)', align = 'center', weight = 800) {
    const { ctx } = this;
    ctx.save();
    ctx.font = `${weight} ${size}px Georgia, serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(3, size * 0.18);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  },
  wrapText(text, x, y, maxWidth, lineHeight, size, color = THEME.cream, align = 'center', font = 'Georgia, serif', weight = 600) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    const words = String(text).split(' ');
    let line = '';
    let yy = y;
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, yy);
        line = word;
        yy += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, yy);
    ctx.restore();
    return yy + lineHeight;
  },
  progress(x, y, w, pct, color = THEME.yellow, back = 'rgba(255, 243, 220, 0.22)', h = 8) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = back;
    this.roundRect(x, y, w, h, h / 2);
    ctx.fill();
    const fillW = Math.max(0, w * Math.min(1, Math.max(0, pct)));
    if (fillW > 0.5) {
      ctx.fillStyle = color;
      this.roundRect(x, y, fillW, h, h / 2);
      ctx.fill();
    }
    ctx.restore();
  }
};
