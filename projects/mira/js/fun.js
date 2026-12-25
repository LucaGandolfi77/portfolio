/**
 * fun.js — MIRA's newer face and scene effects (all original).
 *
 * Expression effects react to the face: Smile Bloom (smile), Bubble Pop
 * (mouth open), Wink Hearts (one eye closed), Brainstorm (raised brows) and
 * Snow Cap (snow settles on your head, shake to clear). Comic distortions
 * reshape the face pixels: Bobblehead, Long Nose and Jelly Face. Scene
 * effects use the selfie mask: Space Trip, Comic Pop and Ghost Echo.
 *
 * The pure helpers at the top are covered by tests/fun.test.mjs.
 */

import { lmToScreen, faceFrame, EYE_L, EYE_R } from './metrics.js';

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Upper face-oval landmarks, left to right in image space (234 → 10 → 454). */
export const HEAD_TOP = [234, 127, 162, 21, 54, 103, 67, 109, 10, 338, 297, 332, 284, 251, 389, 356, 454];
export const FACE_OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152,
  148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];

/** Which eye winks: compares the two eye aspect ratios. */
export function winkSide(earL, earR) {
  const hi = Math.max(earL || 0, earR || 0);
  const lo = Math.min(earL || 0, earR || 0);
  if (hi < 0.18 || lo / hi > 0.55) return null;
  return earL < earR ? 'L' : 'R';
}

/** Bubble radius update: grows while the mouth is open, pops at the limit. */
export function stepBubble(radius, jawOpen, dt, maxRadius) {
  let r = radius;
  if (jawOpen > 0.22) r += dt * maxRadius * (0.45 + jawOpen * 0.6);
  else r -= dt * maxRadius * 1.4;
  r = Math.max(0, r);
  if (r >= maxRadius) return { radius: 0, popped: true };
  return { radius: r, popped: false };
}

/** Spring towards a target angle (bobblehead wobble). */
export function stepSpring(state, target, dt, stiffness = 60, damping = 7) {
  const accel = (target - state.x) * stiffness - state.v * damping;
  state.v += accel * dt;
  state.x += state.v * dt;
  return state;
}

/** Height map of settled snow; bins are evenly spaced along the head-top arc. */
export function addSnow(cap, bin, amount, limit) {
  if (bin < 0 || bin >= cap.length) return cap;
  cap[bin] = Math.min(limit, cap[bin] + amount);
  // let it slump into the neighbours so the cap stays smooth
  if (bin > 0) cap[bin - 1] = Math.min(limit, Math.max(cap[bin - 1], cap[bin] * 0.7));
  if (bin < cap.length - 1) cap[bin + 1] = Math.min(limit, Math.max(cap[bin + 1], cap[bin] * 0.7));
  return cap;
}

/* ── drawing helpers ─────────────────────────────────────────────────── */

function heart(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 20, size / 20);
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.bezierCurveTo(-12, -4, -10, -15, 0, -9);
  ctx.bezierCurveTo(10, -15, 12, -4, 0, 6);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -14, 0, 8);
  g.addColorStop(0, '#ff9ec7');
  g.addColorStop(1, color);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.beginPath(); ctx.ellipse(-5, -8, 2.6, 1.6, -0.6, 0, TAU); ctx.fill();
  ctx.restore();
}

function flower(ctx, x, y, size, rot, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  for (let i = 0; i < 5; i += 1) {
    ctx.rotate(TAU / 5);
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.55, size * 0.32, size * 0.5, 0, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(0, 0, size * 0.26, 0, TAU); ctx.fill();
  ctx.restore();
}

function cloud(ctx, x, y, w, dark) {
  const g = ctx.createLinearGradient(0, y - w * 0.35, 0, y + w * 0.2);
  g.addColorStop(0, dark > 0.5 ? '#8a93a8' : '#ffffff');
  g.addColorStop(1, dark > 0.5 ? '#4c5368' : '#dfe6f3');
  ctx.fillStyle = g;
  ctx.beginPath();
  const bumps = [[-0.34, 0.02, 0.2], [-0.14, -0.12, 0.26], [0.12, -0.14, 0.24], [0.33, 0.0, 0.2], [0, 0.06, 0.26]];
  for (const [bx, by, br] of bumps) {
    ctx.moveTo(x + bx * w + br * w, y + by * w);
    ctx.arc(x + bx * w, y + by * w, br * w, 0, TAU);
  }
  ctx.fill();
}

function bolt(ctx, x, y, h, seed) {
  ctx.save();
  ctx.strokeStyle = '#fff6a8';
  ctx.shadowColor = '#ffe14d';
  ctx.shadowBlur = 18;
  ctx.lineWidth = Math.max(3, h * 0.05);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  let px = x;
  for (let i = 1; i <= 5; i += 1) {
    px += Math.sin(seed * 9.1 + i * 2.3) * h * 0.14;
    ctx.lineTo(px, y + (h * i) / 5);
  }
  ctx.stroke();
  ctx.restore();
}

function burstShape(ctx, x, y, r, spikes = 12) {
  ctx.beginPath();
  for (let i = 0; i <= spikes * 2; i += 1) {
    const a = (i / (spikes * 2)) * TAU - Math.PI / 2;
    const rr = i % 2 ? r * 0.62 : r;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
}

const PETALS = ['#ffb3d1', '#ffd6e7', '#c9b6ff', '#a8f0d8', '#ffe39a', '#ff8fb8'];
const ECHO_TINTS = ['rgba(62,230,255,.55)', 'rgba(255,95,158,.5)', 'rgba(178,141,255,.5)', 'rgba(82,255,158,.45)'];
const COMIC_WORDS = ['WOW!', 'ZAP!', 'BAM!', 'YES!'];

/* ── effect engine ───────────────────────────────────────────────────── */

export class FunFX {
  constructor() {
    this.temp = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    this.temp2 = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    this.reset();
  }

  reset() {
    this.particles = [];
    this.bubble = 0;
    this.pop = 0;
    this.winkCool = 0;
    this.blush = 0;
    this.storm = 0;
    this.flash = 0;
    this.boltSeed = 0;
    this.boltTimer = 0;
    this.flakes = [];
    this.cap = new Array(24).fill(0);
    this.lastRoll = null;
    this.lastNose = null;
    this.shake = 0;
    this.spring = { x: 0, v: 0 };
    this.jelly = 0;
    this.echo = [];
    this.echoAt = 0;
    this.stars = null;
  }

  /** Face effects: called each frame with screen-space helpers. */
  drawFace(ctx, id, { lm, layout, metrics, orig, dt, time, reduced }) {
    const F = faceFrame(lm, layout);
    if (!F) return;
    const P = F.P;
    const W = F.W;
    const ctxArgs = { ctx, lm, layout, metrics, orig, dt, time, P, W, F, reduced };
    // head motion (used by several effects), measured on screen
    const roll = F.angle;
    let dRoll = this.lastRoll == null ? 0 : roll - this.lastRoll;
    if (dRoll > Math.PI) dRoll -= Math.PI * 2;
    if (dRoll < -Math.PI) dRoll += Math.PI * 2;
    const rollSpeed = dRoll / Math.max(dt, 1 / 120);
    this.lastRoll = roll;
    const nose = P(1);
    const noseSpeed = this.lastNose ? Math.hypot(nose.x - this.lastNose.x, nose.y - this.lastNose.y) / Math.max(dt, 1 / 120) / W : 0;
    this.lastNose = nose;
    ctxArgs.rollSpeed = rollSpeed;
    ctxArgs.noseSpeed = noseSpeed;
    switch (id) {
      case 'bloom': this.bloom(ctxArgs); break;
      case 'bubble': this.bubbleGum(ctxArgs); break;
      case 'wink': this.winkHearts(ctxArgs); break;
      case 'storm': this.brainstorm(ctxArgs); break;
      case 'snow': this.snowCap(ctxArgs); break;
      case 'bobble': this.bobblehead(ctxArgs); break;
      case 'nose': this.longNose(ctxArgs); break;
      case 'jelly': this.jellyFace(ctxArgs); break;
      default: break;
    }
    this.drawParticles(ctx, dt);
  }

  /** Particles keep flying for a moment after the face is lost. */
  drawParticles(ctx, dt) {
    const k = dt * 60;
    for (const p of this.particles) {
      p.life += dt;
      p.vy += (p.g || 0) * k;
      p.x += p.vx * k;
      p.y += p.vy * k;
      p.rot += (p.spin || 0) * k;
    }
    this.particles = this.particles.filter((p) => p.life < p.max);
    for (const p of this.particles) {
      const t = p.life / p.max;
      ctx.globalAlpha = Math.max(0, 1 - t * t);
      if (p.kind === 'flower') flower(ctx, p.x, p.y, p.size, p.rot, p.color);
      else if (p.kind === 'heart') heart(ctx, p.x, p.y, p.size * (t < 0.15 ? t / 0.15 : 1), p.color);
      else if (p.kind === 'drop') {
        ctx.strokeStyle = 'rgba(190,220,255,.8)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 2, p.y - p.vy * 2); ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    if (this.particles.length > 260) this.particles.splice(0, this.particles.length - 260);
  }

  bloom({ ctx, metrics, dt, P, W, reduced }) {
    const smile = metrics.smile || 0;
    const center = P(1);
    if (smile > 0.3) {
      const glow = ctx.createRadialGradient(center.x, center.y, W * 0.2, center.x, center.y, W * 1.05);
      glow.addColorStop(0, 'rgba(255,182,213,0)');
      glow.addColorStop(0.7, `rgba(255,182,213,${(smile - 0.3) * 0.35})`);
      glow.addColorStop(1, 'rgba(255,182,213,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(center.x - W * 1.1, center.y - W * 1.1, W * 2.2, W * 2.2);
      const rate = (smile - 0.3) * (reduced ? 14 : 40);
      let count = rate * dt + (Math.random() < (rate * dt) % 1 ? 1 : 0);
      while (count >= 1) {
        count -= 1;
        const at = P(FACE_OVAL[Math.floor(Math.random() * FACE_OVAL.length)]);
        const angle = Math.atan2(at.y - center.y, at.x - center.x);
        this.particles.push({
          kind: 'flower', x: at.x, y: at.y,
          vx: Math.cos(angle) * rand(0.8, 2.2), vy: Math.sin(angle) * rand(0.8, 2.2) - 0.6, g: 0.03,
          size: W * rand(0.05, 0.1), rot: rand(0, TAU), spin: rand(-0.05, 0.05),
          color: PETALS[Math.floor(Math.random() * PETALS.length)], life: 0, max: rand(1.2, 2.2)
        });
      }
    }
  }

  bubbleGum({ ctx, metrics, dt, P, W, F }) {
    const top = P(13), bottom = P(14);
    const mouth = { x: (top.x + bottom.x) / 2, y: (top.y + bottom.y) / 2 };
    const step = stepBubble(this.bubble, metrics.jawOpen || 0, dt, W * 0.62);
    this.bubble = step.radius;
    if (step.popped) {
      this.pop = 0.45;
      for (let i = 0; i < 26; i += 1) {
        const a = rand(0, TAU), v = rand(2, 7);
        this.particles.push({ kind: 'dot', x: mouth.x, y: mouth.y + W * 0.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0.12,
          size: W * rand(0.012, 0.03), color: i % 3 ? '#ff7ab6' : '#ffd1e6', life: 0, max: rand(0.5, 1) });
      }
    }
    if (this.bubble > 2) {
      const r = this.bubble;
      const cx = mouth.x + F.vx * r * 0.55, cy = mouth.y + F.vy * r * 0.55;
      const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
      g.addColorStop(0, 'rgba(255,214,234,.95)');
      g.addColorStop(0.6, 'rgba(255,128,186,.82)');
      g.addColorStop(1, 'rgba(226,70,140,.9)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * (1 + Math.sin(performance.now() / 120) * 0.015), r, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(160,30,90,.5)';
      ctx.lineWidth = Math.max(1.5, r * 0.03);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.beginPath(); ctx.ellipse(cx - r * 0.42, cy - r * 0.45, r * 0.16, r * 0.09, -0.7, 0, TAU); ctx.fill();
    }
    if (this.pop > 0) {
      this.pop -= dt;
      const scale = 1 + (0.45 - this.pop) * 1.2;
      ctx.save();
      ctx.translate(mouth.x - F.vx * W * 0.1, mouth.y - F.vy * W * 0.1);
      ctx.rotate(F.angle);
      ctx.scale(scale, scale);
      ctx.fillStyle = '#ffe14d';
      ctx.strokeStyle = '#1a1a2e';
      ctx.lineWidth = 3;
      burstShape(ctx, 0, 0, W * 0.24, 10);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff3f8e';
      ctx.font = `900 ${Math.round(W * 0.14)}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('POP!', 0, 2);
      ctx.restore();
    }
  }

  winkHearts({ ctx, metrics, dt, P, W, layout, lm }) {
    this.winkCool = Math.max(0, this.winkCool - dt);
    this.blush = Math.max(0, this.blush - dt);
    const side = winkSide(metrics.earL, metrics.earR);
    if (side && this.winkCool === 0) {
      this.winkCool = 0.7;
      this.blush = 1.2;
      const eye = side === 'L' ? EYE_L : EYE_R;
      const a = lmToScreen(lm, eye[0], layout), b = lmToScreen(lm, eye[1], layout);
      const ex = (a.x + b.x) / 2, ey = (a.y + b.y) / 2;
      const dir = ex < P(168).x ? -1 : 1;
      this.particles.push({ kind: 'heart', x: ex, y: ey, vx: dir * 2.2, vy: -2.6, g: 0.01, size: W * 0.38, rot: 0,
        color: '#ff2d77', life: 0, max: 1.6 });
      for (let i = 0; i < 7; i += 1) {
        this.particles.push({ kind: 'heart', x: ex, y: ey, vx: dir * rand(0.5, 3.5), vy: rand(-4, -1), g: 0.02, size: W * rand(0.07, 0.14),
          rot: 0, color: i % 2 ? '#ff6fa5' : '#ff2d77', life: 0, max: rand(0.9, 1.5) });
      }
    }
    if (this.blush > 0) {
      ctx.globalAlpha = Math.min(1, this.blush) * 0.55;
      for (const i of [205, 425]) {
        const c = P(i);
        const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, W * 0.14);
        g.addColorStop(0, 'rgba(255,90,140,.9)');
        g.addColorStop(1, 'rgba(255,90,140,0)');
        ctx.fillStyle = g;
        ctx.fillRect(c.x - W * 0.15, c.y - W * 0.15, W * 0.3, W * 0.3);
      }
      ctx.globalAlpha = 1;
    }
  }

  brainstorm({ ctx, metrics, dt, P, W, F, reduced }) {
    const brow = metrics.brow || 0;
    if (brow > 0.45) this.storm = Math.min(1, this.storm + dt * 3);
    else this.storm = Math.max(0, this.storm - dt * 0.8);
    const top = P(10);
    const cx = top.x - F.vx * W * 0.55, cy = top.y - F.vy * W * 0.55;
    const w = W * (0.9 + this.storm * 0.35);
    if (this.storm > 0.2) {
      // rain onto the head
      const rate = this.storm * 60;
      for (let i = 0; i < rate * dt; i += 1) {
        this.particles.push({ kind: 'drop', x: cx + rand(-w * 0.4, w * 0.4), y: cy + w * 0.08, vx: -0.3, vy: rand(5, 8), g: 0, size: 2,
          rot: 0, color: '#bfe0ff', life: 0, max: 0.35 });
      }
    }
    if (this.storm > 0.6 && !reduced) {
      this.boltTimer -= dt;
      if (this.boltTimer <= 0) {
        this.boltTimer = rand(0.25, 0.6);
        this.boltSeed = Math.random() * 100;
        this.flash = 0.12;
      }
    }
    if (this.flash > 0) {
      this.flash -= dt;
      bolt(ctx, cx + Math.sin(this.boltSeed) * w * 0.2, cy + w * 0.1, W * 0.5, this.boltSeed);
      ctx.fillStyle = 'rgba(255,250,210,.12)';
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    }
    const bob = Math.sin(performance.now() / 600) * W * 0.02;
    ctx.save();
    ctx.translate(cx, cy + bob);
    ctx.rotate(F.angle * 0.6);
    cloud(ctx, 0, 0, w, this.storm);
    ctx.restore();
  }

  snowCap({ ctx, dt, P, W, layout, rollSpeed, reduced }) {
    const width = layout.w, height = layout.h;
    const target = reduced ? 40 : 110;
    while (this.flakes.length < target) {
      this.flakes.push({ x: rand(0, width), y: rand(-height, 0), r: rand(1.4, 3.6), v: rand(0.6, 1.6), phase: rand(0, TAU) });
    }
    const arc = HEAD_TOP.map(P);
    const minX = Math.min(arc[0].x, arc[arc.length - 1].x);
    const maxX = Math.max(arc[0].x, arc[arc.length - 1].x);
    const bins = this.cap.length;
    const arcY = (x) => {
      // y of the head-top curve at screen x (linear between arc points)
      const pts = arc[0].x < arc[arc.length - 1].x ? arc : arc.slice().reverse();
      for (let i = 1; i < pts.length; i += 1) {
        if (x <= pts[i].x) {
          const a = pts[i - 1], b = pts[i];
          const t = (x - a.x) / Math.max(1e-3, b.x - a.x);
          return a.y + (b.y - a.y) * t;
        }
      }
      return pts[pts.length - 1].y;
    };
    const binOf = (x) => Math.floor(((x - minX) / Math.max(1, maxX - minX)) * bins);
    // shake to clear
    this.shake = this.shake * 0.85 + Math.abs(rollSpeed) * 0.15;
    if (this.shake > 2.2 && this.cap.some((v) => v > 0.02)) {
      for (let i = 0; i < bins; i += 1) {
        if (this.cap[i] < 0.02) continue;
        const x = minX + ((i + 0.5) / bins) * (maxX - minX);
        for (let k = 0; k < 3; k += 1) {
          this.particles.push({ kind: 'dot', x, y: arcY(x) - this.cap[i] * W * 0.5, vx: rand(-3, 3), vy: rand(-3, 0), g: 0.25,
            size: W * rand(0.01, 0.025), color: '#ffffff', life: 0, max: rand(0.6, 1.1) });
        }
      }
      this.cap.fill(0);
      this.shake = 0;
    }
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    for (const f of this.flakes) {
      f.y += f.v * dt * 60;
      f.x += Math.sin(f.phase + f.y * 0.01) * 0.4;
      if (f.x > minX && f.x < maxX) {
        const bin = binOf(f.x);
        const surface = arcY(f.x) - this.cap[clamp(bin, 0, bins - 1)] * W * 0.5;
        if (f.y >= surface && f.y < surface + W * 0.25) {
          addSnow(this.cap, bin, f.r / W * 0.9, 0.42);
          f.y = rand(-40, -4); f.x = rand(0, width);
          continue;
        }
      }
      if (f.y > height + 10) { f.y = rand(-40, -4); f.x = rand(0, width); }
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.fill();
    }
    // the cap: a soft white mound along the head-top arc
    if (this.cap.some((v) => v > 0.01)) {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(150,190,255,.6)';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(minX, arcY(minX));
      for (let i = 0; i <= bins; i += 1) {
        const x = minX + (i / bins) * (maxX - minX);
        const v = this.cap[Math.min(bins - 1, i)];
        ctx.lineTo(x, arcY(x) - v * W * 0.5);
      }
      for (let i = bins; i >= 0; i -= 1) {
        const x = minX + (i / bins) * (maxX - minX);
        ctx.lineTo(x, arcY(x) + W * 0.02);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  /**
   * Copy an upright, feathered oval of the face from `orig` into this.temp,
   * in the face's own frame (so a tilted head is cut out straight).
   * Returns { canvas, w, h, cx, cy } with w, h in CSS pixels and (cx, cy) the
   * screen centre of the cut.
   */
  faceCutout(orig, F, feather = 0.72) {
    const t = this.temp;
    const top = F.P(10), chin = F.P(152);
    const cx = (top.x + chin.x) / 2, cy = (top.y + chin.y) / 2;
    const w = F.W * 1.25;
    const h = Math.max(F.H * 1.35, w * 1.1);
    const pw = Math.max(8, Math.round(Math.min(w, 420)));
    const ph = Math.max(8, Math.round(pw * h / w));
    if (t.width !== pw || t.height !== ph) { t.width = pw; t.height = ph; }
    const c = t.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, pw, ph);
    c.setTransform(pw / w, 0, 0, ph / h, pw / 2, ph / 2);
    c.rotate(-F.angle);
    c.translate(-cx, -cy);
    c.drawImage(orig, 0, 0);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'destination-in';
    c.save();
    c.translate(pw / 2, ph / 2);
    c.scale(1, ph / pw);
    const g = c.createRadialGradient(0, 0, (pw / 2) * feather, 0, 0, pw / 2);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(-pw / 2, -pw / 2, pw, pw);
    c.restore();
    c.globalCompositeOperation = 'source-over';
    return { canvas: t, w, h, cx, cy };
  }

  bobblehead({ ctx, orig, dt, P, F, rollSpeed }) {
    const chin = P(152);
    stepSpring(this.spring, clamp(-rollSpeed * 0.05, -0.5, 0.5), dt);
    const cut = this.faceCutout(orig, F);
    // pivot at the chin, in the face frame
    const lx = (cut.cx - chin.x) * F.ux + (cut.cy - chin.y) * F.uy;
    const ly = (cut.cx - chin.x) * F.vx + (cut.cy - chin.y) * F.vy;
    ctx.save();
    ctx.translate(chin.x, chin.y);
    ctx.rotate(F.angle + this.spring.x + Math.sin(performance.now() / 380) * 0.035);
    ctx.scale(1.38, 1.38);
    ctx.drawImage(cut.canvas, lx - cut.w / 2, ly - cut.h / 2, cut.w, cut.h);
    ctx.restore();
  }

  longNose({ ctx, metrics, orig, P, W, time }) {
    const bridge = P(6), tip = P(1), base = P(2);
    const wing = Math.hypot(P(98).x - P(327).x, P(98).y - P(327).y) * 1.5;
    const height = Math.max(8, Math.hypot(base.x - bridge.x, base.y - bridge.y) * 1.25);
    const angle = Math.atan2(base.y - bridge.y, base.x - bridge.x) - Math.PI / 2;
    const stretch = 2.1 + (metrics.jawOpen || 0) * 1.2 + Math.sin(time * 6) * 0.06;
    // cut an upright nose strip around the bridge→base axis
    const t = this.temp2;
    const w = Math.max(8, Math.round(wing)), h = Math.max(8, Math.round(height));
    if (t.width !== w || t.height !== h) { t.width = w; t.height = h; }
    const c = t.getContext('2d');
    c.clearRect(0, 0, w, h);
    c.save();
    c.translate(w / 2, 0);
    c.rotate(-angle);
    c.drawImage(orig, -bridge.x, -bridge.y);
    c.restore();
    c.globalCompositeOperation = 'destination-in';
    const g = c.createRadialGradient(w / 2, h * 0.55, w * 0.12, w / 2, h * 0.55, w * 0.55);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.translate(bridge.x, bridge.y);
    ctx.rotate(angle);
    ctx.shadowColor = 'rgba(0,0,0,.3)';
    ctx.shadowBlur = W * 0.04;
    ctx.shadowOffsetY = W * 0.02;
    ctx.drawImage(t, -w / 2, 0, w, h * stretch);
    ctx.restore();
    void tip;
  }

  jellyFace({ ctx, orig, F, noseSpeed, time }) {
    this.jelly = this.jelly * 0.92 + clamp(noseSpeed, 0, 4) * 0.08;
    const cut = this.faceCutout(orig, F, 0.8);
    const amp = cut.w * (0.015 + clamp(this.jelly, 0, 2.5) * 0.045);
    const slices = 36;
    const sh = cut.h / slices;
    const ph = cut.canvas.height / slices;
    ctx.save();
    ctx.translate(cut.cx, cut.cy);
    ctx.rotate(F.angle);
    for (let i = 0; i < slices; i += 1) {
      const offset = Math.sin(i * 0.5 + time * 9) * amp;
      ctx.drawImage(cut.canvas, 0, i * ph, cut.canvas.width, ph + 1,
        -cut.w / 2 + offset, -cut.h / 2 + i * sh, cut.w, sh + 1);
    }
    ctx.restore();
  }

  /* ── scenes (selfie mask) ──────────────────────────────────────────── */

  /**
   * Paint a scene background into `p` (w×h). The caller cuts the person out
   * with the mask afterwards.
   */
  drawScene(p, mode, w, h, time) {
    if (mode === 'space') this.space(p, w, h, time);
    else if (mode === 'comic') this.comic(p, w, h, time);
  }

  space(p, w, h, time) {
    const g = p.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#050318');
    g.addColorStop(0.5, '#120a35');
    g.addColorStop(1, '#03111f');
    p.fillStyle = g;
    p.fillRect(0, 0, w, h);
    if (!this.stars) {
      this.stars = Array.from({ length: 160 }, () => ({ x: Math.random(), y: Math.random(), r: rand(0.4, 1.8), d: rand(0.2, 1), tw: rand(0, TAU) }));
    }
    p.save();
    p.globalCompositeOperation = 'lighter';
    for (const [x, y, r, color] of [[0.2, 0.3, 0.45, 'rgba(160,80,255,.22)'], [0.8, 0.65, 0.5, 'rgba(0,180,255,.16)'], [0.55, 0.15, 0.3, 'rgba(255,80,170,.14)']]) {
      const n = p.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * Math.max(w, h));
      n.addColorStop(0, color);
      n.addColorStop(1, 'rgba(0,0,0,0)');
      p.fillStyle = n;
      p.fillRect(0, 0, w, h);
    }
    for (const s of this.stars) {
      const x = ((s.x + time * 0.006 * s.d) % 1) * w;
      p.globalAlpha = 0.55 + 0.45 * Math.sin(time * 2 + s.tw);
      p.fillStyle = '#ffffff';
      p.beginPath(); p.arc(x, s.y * h, s.r, 0, TAU); p.fill();
    }
    p.restore();
    // ringed planet
    const px = w * 0.26, py = h * 0.24, pr = Math.min(w, h) * 0.13;
    const pg = p.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr);
    pg.addColorStop(0, '#ffd29a');
    pg.addColorStop(0.6, '#e2725b');
    pg.addColorStop(1, '#5a2340');
    p.save();
    p.translate(px, py);
    p.rotate(-0.35);
    p.strokeStyle = 'rgba(255,220,180,.55)';
    p.lineWidth = pr * 0.12;
    p.beginPath(); p.ellipse(0, 0, pr * 1.8, pr * 0.42, 0, Math.PI, TAU); p.stroke();
    p.fillStyle = pg;
    p.beginPath(); p.arc(0, 0, pr, 0, TAU); p.fill();
    p.beginPath(); p.ellipse(0, 0, pr * 1.8, pr * 0.42, 0, 0, Math.PI); p.stroke();
    p.restore();
  }

  comic(p, w, h, time) {
    p.fillStyle = '#ffd43b';
    p.fillRect(0, 0, w, h);
    const cx = w * 0.5, cy = h * 0.42;
    p.save();
    p.translate(cx, cy);
    p.rotate(time * 0.05);
    p.fillStyle = '#ff9f1c';
    const rays = 18;
    for (let i = 0; i < rays; i += 1) {
      p.beginPath();
      p.moveTo(0, 0);
      p.arc(0, 0, Math.hypot(w, h), (i / rays) * TAU, ((i + 0.5) / rays) * TAU);
      p.closePath();
      p.fill();
    }
    p.restore();
    // halftone dots, bigger towards the edges
    p.fillStyle = 'rgba(255,61,127,.55)';
    const step = Math.max(14, Math.round(Math.min(w, h) / 34));
    for (let y = step / 2; y < h; y += step) {
      for (let x = (y / step) % 2 ? step / 2 : 0; x < w; x += step) {
        const d = Math.hypot(x - cx, y - cy) / Math.hypot(w, h);
        const r = step * 0.45 * clamp(d * 1.6, 0.05, 1);
        p.beginPath(); p.arc(x, y, r, 0, TAU); p.fill();
      }
    }
    const word = COMIC_WORDS[Math.floor(time / 2.4) % COMIC_WORDS.length];
    const bx = w * 0.22, by = h * 0.17, br = Math.min(w, h) * 0.15;
    const pulse = 1 + Math.sin(time * 6) * 0.04;
    p.save();
    p.translate(bx, by);
    p.scale(pulse, pulse);
    p.fillStyle = '#ffffff';
    p.strokeStyle = '#151325';
    p.lineWidth = Math.max(3, br * 0.06);
    burstShape(p, 0, 0, br, 14);
    p.fill(); p.stroke();
    p.rotate(-0.12);
    p.fillStyle = '#e8175d';
    p.font = `900 ${Math.round(br * 0.5)}px system-ui, sans-serif`;
    p.textAlign = 'center';
    p.textBaseline = 'middle';
    p.fillText(word, 0, 2);
    p.restore();
  }

  /**
   * Ghost Echo: keep a short ring of person cut-outs and paint them tinted
   * behind where the person is now.
   */
  pushEcho(personCanvas, now) {
    if (now - this.echoAt < 110) return;
    this.echoAt = now;
    let frame = this.echo.length >= 7 ? this.echo.shift() : document.createElement('canvas');
    frame.width = personCanvas.width;
    frame.height = personCanvas.height;
    const c = frame.getContext('2d');
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, frame.width, frame.height);
    c.drawImage(personCanvas, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    this.tint = ((this.tint || 0) + 1) % ECHO_TINTS.length;
    c.fillStyle = ECHO_TINTS[this.tint];
    c.fillRect(0, 0, frame.width, frame.height);
    c.globalCompositeOperation = 'source-over';
    this.echo.push(frame);
  }

  drawEcho(p, w, h) {
    this.echo.forEach((frame, index) => {
      p.globalAlpha = 0.18 + (index / Math.max(1, this.echo.length)) * 0.4;
      p.drawImage(frame, 0, 0, w, h);
    });
    p.globalAlpha = 1;
  }
}
