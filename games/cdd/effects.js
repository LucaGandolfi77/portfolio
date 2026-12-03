/* Cena della Ditta 2026 — particles, floating text, flash and shake */

const particles = [];
const texts = [];
let flashColor = null;
let flashAlpha = 0;
let shakePower = 0;

export const FX = {
  burst(x, y, color = '#ffd166', count = 18, speed = 180) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.9);
      particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.25,
        life: 0.55 + Math.random() * 0.5, max: 1,
        r: 2 + Math.random() * 5, color, gravity: 420
      });
    }
  },
  floatText(x, y, text, color = '#ffd166', size = 18) {
    texts.push({ x, y, text, color, size, life: 1.1, max: 1.1 });
  },
  flash(color = '#ffd166', alpha = 0.22) {
    flashColor = color;
    flashAlpha = Math.max(flashAlpha, alpha);
  },
  shake(power = 0.5) { shakePower = Math.max(shakePower, power); },
  clear() {
    particles.length = 0;
    texts.length = 0;
    flashAlpha = 0;
    shakePower = 0;
  },
  update(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.985;
    }
    for (let i = texts.length - 1; i >= 0; i--) {
      const t = texts[i];
      t.life -= dt;
      if (t.life <= 0) { texts.splice(i, 1); continue; }
      t.y -= 34 * dt;
    }
    flashAlpha = Math.max(0, flashAlpha - dt * 0.9);
    shakePower = Math.max(0, shakePower - dt * 1.8);
  },
  draw(ctx) {
    for (const p of particles) {
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (0.4 + a), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const t of texts) {
      const a = Math.max(0, Math.min(1, t.life / 0.35));
      ctx.globalAlpha = a;
      ctx.fillStyle = t.color;
      ctx.font = `700 ${t.size}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  },
  drawFlash(ctx, w, h) {
    if (flashAlpha <= 0 || !flashColor) return;
    ctx.globalAlpha = flashAlpha;
    ctx.fillStyle = flashColor;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  },
  shakeOffset() {
    if (shakePower <= 0) return { x: 0, y: 0 };
    const p = shakePower * 7;
    return { x: (Math.random() - 0.5) * p, y: (Math.random() - 0.5) * p };
  }
};
