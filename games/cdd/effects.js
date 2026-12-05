/* Cena della Ditta 2026 — particles, confetti, rings, floating text, flash and shake */

const particles = [];
const rings = [];
const texts = [];
let flashColor = null;
let flashAlpha = 0;
let shakePower = 0;

const CONFETTI_COLORS = ['#d9a441', '#a81d2a', '#1e5a38', '#f7ecd8', '#f0c96b'];

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const FX = {
  burst(x, y, color = '#ffd166', count = 18, speed = 180) {
    const n = prefersReducedMotion() ? Math.min(6, count) : count;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.9);
      const max = 0.5 + Math.random() * 0.48;
      particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.25,
        life: max, max,
        r: 2 + Math.random() * 4.8, color, gravity: 420, kind: 'dot'
      });
    }
  },
  confetti(x, y, count = 28) {
    const n = prefersReducedMotion() ? Math.min(8, count) : count;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * 0.5 + (Math.random() - 0.5) * Math.PI * 1.4;
      const v = 140 + Math.random() * 260;
      const max = 0.95 + Math.random() * 0.75;
      particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 60,
        life: max, max,
        w: 5 + Math.random() * 6,
        h: 3 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        gravity: 310,
        kind: 'confetti'
      });
    }
  },
  ring(x, y, color = '#d9a441', maxRadius = 64, lineWidth = 3) {
    rings.push({ x, y, color, r: 8, maxRadius, lineWidth, life: 0.36, max: 0.36 });
  },
  floatText(x, y, text, color = '#ffd166', size = 18) {
    texts.push({ x, y, text: String(text), color, size, life: 1.05, max: 1.05 });
  },
  flash(color = '#ffd166', alpha = 0.22) {
    const mult = prefersReducedMotion() ? 0.35 : 1;
    flashColor = color;
    flashAlpha = Math.max(flashAlpha, alpha * mult);
  },
  shake(power = 0.5) {
    if (prefersReducedMotion()) return;
    shakePower = Math.max(shakePower, power);
  },
  clear() {
    particles.length = 0;
    rings.length = 0;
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
      if (p.kind === 'confetti') p.rot += p.vrot * dt;
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.life -= dt;
      if (r.life <= 0) { rings.splice(i, 1); continue; }
      const p = 1 - r.life / r.max;
      r.r = 8 + (r.maxRadius - 8) * (1 - (1 - p) * (1 - p));
    }
    for (let i = texts.length - 1; i >= 0; i--) {
      const t = texts[i];
      t.life -= dt;
      if (t.life <= 0) { texts.splice(i, 1); continue; }
      t.y -= 38 * dt;
    }
    flashAlpha = Math.max(0, flashAlpha - dt * 0.95);
    shakePower = Math.max(0, shakePower - dt * 2.1);
  },
  draw(ctx) {
    ctx.save();
    for (const r of rings) {
      const a = Math.max(0, r.life / r.max);
      ctx.globalAlpha = a * 0.85;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth * a + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const p of particles) {
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (p.kind === 'confetti') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.4 + a * 0.7), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const t of texts) {
      const a = Math.max(0, Math.min(1, t.life / 0.35));
      const pop = t.life > t.max - 0.12 ? 1 + (t.life - (t.max - 0.12)) * 2.2 : 1;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(t.x, t.y);
      ctx.scale(pop, pop);
      ctx.font = `800 ${t.size}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(3, t.size * 0.18);
      ctx.strokeStyle = 'rgba(22, 13, 9, 0.85)';
      ctx.lineJoin = 'round';
      ctx.strokeText(t.text, 0, 0);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  },
  drawFlash(ctx, w, h) {
    if (flashAlpha <= 0 || !flashColor) return;
    ctx.save();
    ctx.globalAlpha = flashAlpha;
    ctx.fillStyle = flashColor;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  },
  shakeOffset() {
    if (shakePower <= 0) return { x: 0, y: 0 };
    const p = shakePower * 8;
    return { x: (Math.random() - 0.5) * p, y: (Math.random() - 0.5) * p };
  }
};
