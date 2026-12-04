/* Slot Collect — particle, coin cascade, sparkle & feedback system */

export class Particles {
  constructor() {
    this.items = [];
    this.coins = [];
    this.sparkles = [];
    this.floats = [];
    this.rings = [];
    this.shake = 0;
    this.flash = 0;
    this.flashColor = '#fff';
  }

  burst(x, y, color, count = 20, power = 5) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * power;
      this.items.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1,
        life: 30 + Math.random() * 30, max: 60, color, size: 1.5 + Math.random() * 3.5
      });
    }
    if (this.items.length > 500) this.items.splice(0, this.items.length - 500);
  }

  coinCascade(x, y, count = 14, spread = 4.5) {
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const speed = 2.5 + Math.random() * spread;
      this.coins.push({
        x: x + (Math.random() - 0.5) * 26,
        y: y + (Math.random() - 0.5) * 12,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.5,
        spin: Math.random() * Math.PI * 2,
        spinV: 0.14 + Math.random() * 0.22,
        size: 6 + Math.random() * 4,
        life: 65 + Math.random() * 45,
        max: 110
      });
    }
    if (this.coins.length > 180) this.coins.splice(0, this.coins.length - 180);
  }

  sparkle(x, y, color = '#ffd166', count = 6) {
    for (let i = 0; i < count; i++) {
      this.sparkles.push({
        x: x + (Math.random() - 0.5) * 34,
        y: y + (Math.random() - 0.5) * 34,
        vx: (Math.random() - 0.5) * 0.8,
        vy: -0.4 - Math.random() * 1.1,
        size: 4 + Math.random() * 5,
        phase: Math.random() * Math.PI * 2,
        color,
        life: 34 + Math.random() * 24,
        max: 58
      });
    }
    if (this.sparkles.length > 220) this.sparkles.splice(0, this.sparkles.length - 220);
  }

  ring(x, y, color, r = 12) { this.rings.push({ x, y, r, color, life: 28, max: 28 }); }
  float(x, y, text, color = '#ffd166') { this.floats.push({ x, y, text, color, life: 74, max: 74 }); }
  hit(amount = 6, color = '#fff') {
    this.shake = Math.min(22, this.shake + amount);
    this.flash = Math.max(this.flash, 0.5);
    this.flashColor = color;
  }

  update(dt) {
    const k = Math.min(3, dt * 60);
    this.shake *= Math.pow(0.86, k); if (this.shake < 0.2) this.shake = 0;
    this.flash *= Math.pow(0.88, k); if (this.flash < 0.01) this.flash = 0;

    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i]; p.x += p.vx * k; p.y += p.vy * k; p.vy += 0.12 * k; p.life -= k;
      if (p.life <= 0) this.items.splice(i, 1);
    }
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.x += c.vx * k; c.y += c.vy * k; c.vy += 0.22 * k; c.vx *= Math.pow(0.99, k);
      c.spin += c.spinV * k; c.life -= k;
      if (c.life <= 0) this.coins.splice(i, 1);
    }
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const s = this.sparkles[i];
      s.x += s.vx * k; s.y += s.vy * k; s.phase += 0.18 * k; s.life -= k;
      if (s.life <= 0) this.sparkles.splice(i, 1);
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i]; f.y -= 0.65 * k; f.life -= k;
      if (f.life <= 0) this.floats.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]; r.r += 1.5 * k; r.life -= k;
      if (r.life <= 0) this.rings.splice(i, 1);
    }
  }

  offset() {
    return this.shake
      ? { x: (Math.random() - 0.5) * this.shake, y: (Math.random() - 0.5) * this.shake }
      : { x: 0, y: 0 };
  }

  draw(ctx, w, h) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.items) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 6.283); ctx.fill();
    }
    for (const r of this.rings) {
      ctx.globalAlpha = Math.max(0, r.life / r.max) * 0.8;
      ctx.strokeStyle = r.color; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 6.283); ctx.stroke();
    }
    for (const s of this.sparkles) {
      const alpha = Math.max(0, s.life / s.max) * (0.5 + 0.5 * Math.sin(s.phase));
      const sz = s.size * (0.7 + 0.3 * Math.sin(s.phase));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - sz);
      ctx.quadraticCurveTo(s.x, s.y, s.x + sz, s.y);
      ctx.quadraticCurveTo(s.x, s.y, s.x, s.y + sz);
      ctx.quadraticCurveTo(s.x, s.y, s.x - sz, s.y);
      ctx.quadraticCurveTo(s.x, s.y, s.x, s.y - sz);
      ctx.fill();
    }
    ctx.restore();

    // 3D tumbling gold coins
    ctx.save();
    for (const c of this.coins) {
      const alpha = Math.min(1, c.life / (c.max * 0.25));
      const scaleX = Math.max(0.22, Math.abs(Math.cos(c.spin)));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(c.x, c.y);
      ctx.scale(scaleX, 1);
      const grad = ctx.createRadialGradient(-c.size * 0.25, -c.size * 0.25, 1, 0, 0, c.size);
      grad.addColorStop(0, '#fff7c2');
      grad.addColorStop(0.55, '#ffd166');
      grad.addColorStop(1, '#b87400');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, c.size, 0, 6.283); ctx.fill();
      ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(130,72,0,0.65)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, c.size * 0.62, 0, 6.283); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '900 17px Inter,system-ui,sans-serif';
    for (const f of this.floats) {
      ctx.globalAlpha = Math.min(1, f.life / (f.max * 0.5));
      ctx.fillStyle = f.color; ctx.shadowColor = '#000'; ctx.shadowBlur = 8;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();

    if (this.flash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.42, this.flash * 0.38);
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }
}
