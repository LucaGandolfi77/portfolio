/* Pulse — local canvas confetti (no CDN) */

function reducedMotion() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
}

export function createConfetti(canvas) {
  const ctx = canvas?.getContext ? canvas.getContext('2d') : null;
  let raf = 0;
  let parts = [];
  let last = 0;
  let elapsed = 0;
  let running = false;

  function resize() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    running = false;
    parts = [];
    if (ctx && canvas) ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }

  function burst(colors = ['#22d3ee', '#a78bfa', '#e879f9', '#fbbf24', '#34d399', '#f472b6']) {
    if (!ctx || reducedMotion()) return;
    resize();
    const w = window.innerWidth, h = window.innerHeight;
    const count = 120;
    parts = Array.from({ length: count }, (_, i) => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.8;
      const speed = 180 + Math.random() * 420;
      return {
        x: w / 2 + (Math.random() - 0.5) * 120,
        y: h * 0.38 + (Math.random() - 0.5) * 40,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        w: 5 + Math.random() * 6,
        h: 8 + Math.random() * 8,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 10,
        color: colors[i % colors.length],
        life: 1.15 + Math.random() * 0.7
      };
    });
    elapsed = 0;
    last = performance.now();
    if (!running) {
      running = true;
      raf = requestAnimationFrame(loop);
    }
  }

  function loop(now) {
    raf = 0;
    if (!ctx || !canvas) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    elapsed += dt;
    const w = window.innerWidth, h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);
    parts.forEach((p) => {
      p.vy += 720 * dt;
      p.vx *= 0.992;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.life -= dt;
      if (p.life <= 0) return;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.8));
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    });
    parts = parts.filter((p) => p.life > 0 && p.y < h + 40);
    if (parts.length && elapsed < 2.6) {
      raf = requestAnimationFrame(loop);
    } else {
      stop();
    }
  }

  if (canvas) window.addEventListener('resize', resize);
  return { burst, stop, resize };
}
