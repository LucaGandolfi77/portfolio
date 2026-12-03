/* Aviator — sky, flight, special effects and the cockpit read-outs */

import { STR, TARGET, CLASSIC_BANK, MILESTONES } from './config.js';
import { world } from './world.js';
import { drawMinimal } from './minimal.js';
import { look } from './look.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, k) => a + (b - a) * k;

/* sky: altitude -> [top, bottom] */
const SKY = [
  [0.00, [64, 160, 255], [205, 238, 255]],
  [0.30, [70, 118, 232], [255, 208, 160]],
  [0.52, [62, 48, 150], [255, 128, 96]],
  [0.78, [12, 18, 60], [92, 46, 120]],
  [1.05, [2, 3, 14], [22, 28, 80]]
];

function skyAt(a) {
  let i = 0;
  while (i < SKY.length - 2 && a > SKY[i + 1][0]) i++;
  const [a0, t0, b0] = SKY[i];
  const [a1, t1, b1] = SKY[i + 1];
  const k = clamp((a - a0) / (a1 - a0), 0, 1);
  const c = (x, y) => `rgb(${x.map((v, j) => Math.round(mix(v, y[j], k))).join(',')})`;
  return [c(t0, t1), c(b0, b1)];
}

const fxs = {
  data: null, last: 0, scroll: 0, alt: 0, smoke: [], fire: [], sparks: [], rings: [], streaks: [],
  banner: null, flash: 0, flashColor: '#fff', roll: 0, jump: null, boomAt: null, shake: 0, trail: [], pose: { x: 0, y: 0, a: 0 }
};

const stars = Array.from({ length: 130 }, (_, i) => ({
  x: (Math.sin(i * 127.1) * 43758.5) % 1, y: (Math.sin(i * 311.7) * 24634.6) % 1, r: 0.5 + (i % 5) * 0.28
}));

function reset(d) {
  Object.assign(fxs, {
    data: d, smoke: [], fire: [], sparks: [], rings: [], streaks: [], trail: [],
    banner: null, flash: 0, jump: null, boomAt: null, shake: 0, alt: 0, roll: 0
  });
}

function firework(x, y, n = 46) {
  const hue = Math.random() * 360;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const s = 60 + Math.random() * 130;
    fxs.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.8 + Math.random() * 0.5, col: `hsl(${hue + (i % 3) * 28},100%,66%)` });
  }
}

function blast(x, y) {
  for (let i = 0; i < 60; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = Math.random() * 230;
    fxs.fire.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 8 + Math.random() * 22, life: 0.35 + Math.random() * 0.7, age: 0 });
  }
  for (let i = 0; i < 24; i++) {
    fxs.smoke.push({ x: x + (Math.random() - 0.5) * 40, y: y + (Math.random() - 0.5) * 40, vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 40, r: 12 + Math.random() * 20, life: 1.6, age: 0, dark: true });
  }
  fxs.rings.push({ x, y, r: 10, life: 0.6 });
  fxs.flash = 0.85;
  fxs.flashColor = '#fff1c4';
  fxs.shake = 18;
}

function takeEvents(d, W, w, h) {
  while (d.events.length) {
    const e = d.events.shift();
    const p = W ? W.project(fxs.pose.x, fxs.pose.y) : { x: w * 0.45, y: h * 0.55 };
    if (e.type === 'milestone') {
      fxs.banner = { text: `×${e.value}!`, life: 1.3 };
      fxs.rings.push({ x: p.x, y: p.y, r: 20, life: 0.7 });
      for (let i = 0; i < Math.min(5, 1 + MILESTONES.indexOf(e.value)); i++) {
        firework(w * (0.15 + Math.random() * 0.7), h * (0.2 + Math.random() * 0.35));
      }
      fxs.roll = 1;
    } else if (e.type === 'cashout') {
      fxs.jump = { x: fxs.pose.x - 0.2, y: fxs.pose.y + 0.8, vx: -3.2, vy: 3.5, t: 0, gain: e.value };
      fxs.flash = 0.3;
      fxs.flashColor = '#6dffb0';
      firework(p.x, p.y, 30);
    } else if (e.type === 'boom') {
      fxs.boomAt = { x: fxs.pose.x, y: fxs.pose.y };
      blast(p.x, p.y);
      if (W) W.explode(W.plane.position.clone());
    } else if (e.type === 'takeoff') {
      for (let i = 0; i < 14; i++) {
        fxs.smoke.push({ x: p.x - 30 - Math.random() * 50, y: p.y + 20 + Math.random() * 14, vx: -80 - Math.random() * 90, vy: -10 - Math.random() * 30, r: 8 + Math.random() * 12, life: 0.9, age: 0 });
      }
    }
  }
}

/* Where the plane is and how it holds itself, for this instant of the round. */
function flightPose(d, W, t) {
  const vw = W ? W.viewW : 14;
  const vh = W ? W.viewH : 24;
  const floor = -vh / 2 + vh * 0.17 + 1.34;          // wheels on the runway
  const cruise = { x: -vw * 0.08, y: -vh * 0.04 };
  if (d.phase === 'ready') {
    const roll = clamp(1 - d.timer / 1.2, 0, 1);     // the take-off run
    return { x: -vw * 0.24 + roll * roll * vw * 0.06, y: floor + Math.sin(t * 40) * 0.025, a: 0, shake: 1 };
  }
  const k = clamp(d.time / 3.2, 0, 1);
  const e = k * k * (3 - 2 * k);
  const wob = Math.sin(t * 2.3) * 0.22 + Math.sin(t * 5.1) * 0.07;
  const climb = clamp(Math.log10(d.multiplier), 0, 1.3);
  return {
    x: mix(-vw * 0.18, cruise.x + climb * vw * 0.16, e),
    y: mix(floor, cruise.y + climb * vh * 0.07, e) + wob * e,
    a: Math.sin(k * Math.PI) * 0.4 + 0.1 * e + climb * 0.16 + Math.cos(t * 2.3) * 0.045 * e,
    shake: 0
  };
}

function updateWorld(W, d, dt, t, pose, speed) {
  const alt = fxs.alt;
  const vw = W.viewW, vh = W.viewH;
  const floor = -vh / 2 + vh * 0.17;
  const gone = d.phase === 'crashed';

  W.plane.visible = !gone;
  W.plane.position.set(pose.x, pose.y, 0);
  W.plane.scale.setScalar(1);
  // a victory roll at each milestone
  if (fxs.roll > 0) fxs.roll = Math.max(0, fxs.roll - dt * 1.15);
  const barrel = fxs.roll > 0 ? (1 - fxs.roll) * Math.PI * 2 : 0;
  const danger = d.phase === 'flying' ? clamp((d.multiplier - 2) / 8, 0, 1) : 0;
  W.plane.rotation.set(0, 0, pose.a);
  W.model.rotation.set(0.14 + Math.sin(t * 1.7) * 0.09 + barrel, -0.38, Math.sin(t * 31) * 0.012 * danger);
  W.prop.rotation.x += dt * (d.phase === 'ready' ? 18 : 55);
  W.blur.material.opacity = d.phase === 'ready' ? 0.07 : 0.18;
  W.pilot.visible = d.phase === 'ready' || d.phase === 'flying';

  const j = fxs.jump;
  W.chute.visible = Boolean(j);
  if (j) {
    j.t += dt;
    const open = clamp((j.t - 0.35) / 0.45, 0, 1);
    j.vy = mix(j.vy - 9 * dt, -1.15, open * 0.12);
    j.vx *= Math.pow(0.35, dt);
    j.x += j.vx * dt;
    j.y += j.vy * dt;
    W.chute.position.set(j.x + Math.sin(j.t * 2) * 0.25 * open, j.y, 1.2);
    W.chute.rotation.set(0, 0.3, Math.sin(j.t * 2) * 0.14);
    W.chute.scale.setScalar(mix(0.7, 1.05, open));
    if (j.y < -vh / 2 - 3) fxs.jump = null;
  }

  const groundY = floor - alt * vh * 1.5;
  for (const g of W.ground) {
    g.position.x -= speed * 0.55 * dt;
    if (g.position.x < -48) g.position.x += 96;
    g.position.y = groundY - 0.15;
    g.visible = groundY > -vh * 1.1;
  }
  // the runway slides away during the take-off
  const run = d.phase === 'ready' ? 0 : d.time * 7;
  W.runway.position.set(1 - run, groundY, 0.2);
  W.runway.visible = run < 40 && !(d.phase === 'crashed' && d.time > 4);

  for (const c of W.clouds) {
    const u = c.userData;
    const depthScale = 1 + Math.max(0, -u.depth) / 30;
    const span = vw * depthScale + 10;
    u.u -= (speed * (u.depth > 0 ? 1.9 : 0.35) * dt) / span;
    if (u.u < 0) { u.u += 1; u.v = Math.random(); }
    const band = vh * 1.5;
    const y = ((u.v * band - alt * 22 + band * 40) % band) - band * 0.4;
    c.position.set(u.u * span - span / 2, y, u.depth);
    c.visible = alt < 0.85 && !(d.phase === 'ready' && y < floor + 5);
  }
  for (const [i, b] of W.balloons.entries()) {
    b.position.x -= speed * (0.28 + i * 0.05) * dt;
    if (b.position.x < -vw) { b.position.x = vw + 8 + Math.random() * 16; b.userData.base = Math.random() * 6 - 1; }
    b.position.y = (b.userData.base ?? 3) + Math.sin(t * 0.8 + i * 3) * 0.3 - alt * 14;
    b.visible = alt < 0.7;
  }
  for (const [i, b] of W.birds.entries()) {
    b.position.x -= (speed * 0.5 + 1.4) * dt;
    if (b.position.x < -vw) b.position.x = vw * 1.6 + i * 0.9;
    b.position.y = vh * 0.12 + (i % 2) * 0.6 + Math.sin(t * 3 + i) * 0.2 - alt * 20;
    b.scale.set(0.8, 0.8 * (0.5 + Math.abs(Math.sin(t * 9 + i))), 0.8);
    b.visible = alt < 0.4;
  }
  W.sun.color.setHSL(0.09, 0.8, mix(0.86, 0.68, clamp(alt * 1.8, 0, 1)));
  W.hemi.intensity = mix(1.5, 0.75, clamp(alt, 0, 1));
  W.stepDebris(dt);
}

function drawSky(ctx, w, h, t) {
  const alt = fxs.alt;
  const [top, bottom] = skyAt(alt);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const night = clamp((alt - 0.5) / 0.35, 0, 1);
  if (night > 0) {
    ctx.fillStyle = '#fff';
    for (const [i, s] of stars.entries()) {
      ctx.globalAlpha = night * (0.55 + 0.45 * Math.sin(t * 3 + i));
      const x = ((Math.abs(s.x) * w - fxs.scroll * (2 + (i % 3) * 3)) % w + w) % w;
      ctx.fillRect(x, Math.abs(s.y) * h * 0.85, s.r, s.r);
    }
    ctx.globalAlpha = 1;
  }
  // the sun sets, a ringed planet rises
  const sunY = h * (0.14 + alt * 0.9);
  if (sunY < h * 0.95) {
    const halo = ctx.createRadialGradient(w * 0.8, sunY, 0, w * 0.8, sunY, 90);
    halo.addColorStop(0, 'rgba(255,250,215,1)');
    halo.addColorStop(0.24, 'rgba(255,226,140,.95)');
    halo.addColorStop(0.27, 'rgba(255,205,120,.35)');
    halo.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(w * 0.8 - 90, sunY - 90, 180, 180);
  }
  const space = clamp((alt - 0.75) / 0.3, 0, 1);
  if (space > 0) {
    ctx.save();
    ctx.globalAlpha = space;
    // aurora
    ctx.globalCompositeOperation = 'lighter';
    for (let band = 0; band < 3; band++) {
      ctx.strokeStyle = ['rgba(60,255,170,.12)', 'rgba(80,180,255,.1)', 'rgba(200,90,255,.1)'][band];
      ctx.lineWidth = 38;
      ctx.beginPath();
      for (let x = -20; x <= w + 20; x += 18) {
        const y = h * (0.3 + band * 0.06) + Math.sin(x * 0.015 + t * (0.7 + band * 0.2) + band) * 34;
        if (x < 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    const px = w * 0.22, py = h * (0.75 - space * 0.45);
    const planet = ctx.createRadialGradient(px - 10, py - 12, 2, px, py, 34);
    planet.addColorStop(0, '#ffd9a8');
    planet.addColorStop(1, '#b0527a');
    ctx.fillStyle = planet;
    ctx.beginPath(); ctx.arc(px, py, 30, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(190,220,255,.8)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(px, py, 52, 13, -0.35, 0, 7); ctx.stroke();
    ctx.restore();
  }
}

function puff(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${color},${alpha})`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/* behind the plane: the ribbon it has flown, speed lines, exhaust smoke */
function drawBehind(ctx, d, w, h, dt, tail, speed) {
  if (dt > 0 && (d.phase === 'flying' || d.phase === 'jumped')) {
    fxs.trail.push({ x: tail.x, y: tail.y });
    if (fxs.trail.length > 70) fxs.trail.shift();
    if (Math.random() < dt * 30) {
      fxs.smoke.push({ x: tail.x, y: tail.y, vx: -110, vy: (Math.random() - 0.5) * 20, r: 5 + Math.random() * 6, life: 0.8, age: 0 });
    }
    if (d.multiplier > 2.5 && Math.random() < dt * Math.min(40, d.multiplier * 4)) {
      fxs.streaks.push({ x: w + 20, y: Math.random() * h * 0.85, len: 40 + Math.random() * 90, v: 700 + Math.random() * 500 });
    }
  }
  for (const p of fxs.trail) p.x -= speed * 22 * dt;
  if (dt > 0 && d.phase === 'crashed') fxs.trail.splice(0, 2);
  if (fxs.trail.length > 2) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < fxs.trail.length; i++) {
      const k = i / fxs.trail.length;
      ctx.strokeStyle = `hsla(${d.multiplier >= 5 ? (i * 9 + fxs.scroll * 30) % 360 : 44},100%,${d.multiplier >= 2 ? 68 : 94}%,${k * 0.75})`;
      ctx.lineWidth = 1 + k * 6;
      ctx.beginPath();
      ctx.moveTo(fxs.trail[i - 1].x, fxs.trail[i - 1].y);
      ctx.lineTo(fxs.trail[i].x, fxs.trail[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(255,255,255,.35)';
  ctx.lineWidth = 2;
  fxs.streaks = fxs.streaks.filter(s => (s.x -= s.v * dt) > -s.len);
  for (const s of fxs.streaks) { ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + s.len, s.y); ctx.stroke(); }
  fxs.smoke = fxs.smoke.filter(p => (p.age += dt) < p.life);
  for (const p of fxs.smoke) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (!p.dark) puff(ctx, p.x, p.y, p.r * (1 + p.age * 2.4), '255,255,255', 0.5 * (1 - p.age / p.life));
  }
}

function drawFront(ctx, d, w, h, dt, nose) {
  for (const p of fxs.smoke) if (p.dark) puff(ctx, p.x, p.y, p.r * (1 + p.age * 1.4), '45,36,52', 0.7 * (1 - p.age / p.life));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // exhaust flames when the engine is being pushed
  if (d.phase === 'flying' && d.multiplier > 3) {
    const heat = clamp((d.multiplier - 3) / 6, 0.2, 1);
    for (let i = 0; i < 5; i++) puff(ctx, nose.x - i * 7 - Math.random() * 5, nose.y + 8 + Math.random() * 5, 12 * heat * (1 - i * 0.13), i < 2 ? '255,230,140' : '255,110,40', 0.8);
  }
  fxs.fire = fxs.fire.filter(p => (p.age += dt) < p.life);
  for (const p of fxs.fire) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= Math.pow(0.12, dt); p.vy *= Math.pow(0.12, dt);
    const k = p.age / p.life;
    puff(ctx, p.x, p.y, p.r * (1 + k), k < 0.3 ? '255,235,170' : k < 0.65 ? '255,135,40' : '200,50,40', 1 - k);
  }
  fxs.sparks = fxs.sparks.filter(p => (p.life -= dt) > 0);
  for (const p of fxs.sparks) {
    p.vy += 90 * dt;
    p.vx *= Math.pow(0.3, dt); p.vy *= Math.pow(0.45, dt);
    p.x += p.vx * dt; p.y += p.vy * dt;
    ctx.globalAlpha = Math.min(1, p.life * 1.6);
    ctx.strokeStyle = p.col;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.06, p.y - p.vy * 0.06); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  fxs.rings = fxs.rings.filter(r => (r.life -= dt) > 0);
  for (const r of fxs.rings) {
    r.r += 420 * dt;
    ctx.strokeStyle = `rgba(255,236,170,${r.life})`;
    ctx.lineWidth = 8 * r.life;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 7); ctx.stroke();
  }
  ctx.restore();
}

function pill(ctx, x, y, w, h, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}

function label(ctx, text, x, y, size, color, weight = 900, max) {
  ctx.font = `${weight} ${size}px Inter, system-ui, sans-serif`;
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size / 9);
  ctx.strokeStyle = 'rgba(8,10,32,.6)';
  ctx.strokeText(text, x, y, max);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y, max);
}

function drawHud(ctx, game, d, w, h, t, dt) {
  const L = STR[game.i18n?.getLang?.()] || STR.en;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // last flights
  d.history.forEach((m, i) => {
    const x = w / 2 + (i - (d.history.length - 1) / 2) * 52;
    pill(ctx, x - 23, 40, 46, 20, 'rgba(8,12,40,.55)');
    label(ctx, '×' + m.toFixed(1), x, 54, 11, m >= 5 ? '#ffd166' : m >= 2 ? '#7ef0b0' : '#ff8fa8', 800);
  });

  const bigY = Math.max(124, h * 0.2);
  const size = Math.min(76, w * 0.17);
  if (d.phase === 'ready') {
    label(ctx, `${L.round} ${d.round}`, w / 2, bigY - size * 0.75, 13, '#fff', 800);
    label(ctx, `${L.takeoff} ${Math.max(1, Math.ceil(d.timer))}`, w / 2, bigY, size * 0.46, '#ffe9a8', 900, w - 24);
  } else {
    const crashed = d.phase === 'crashed';
    const color = crashed ? (d.doomed ? '#ff6b8a' : '#c9d4ff') : d.phase === 'jumped' ? '#c9d4ff'
      : d.multiplier >= 10 ? '#ff7bf3' : d.multiplier >= 5 ? '#ffd166' : '#ffffff';
    const beat = d.phase === 'flying' ? 1 + Math.max(0, Math.sin(t * (4 + d.multiplier))) * 0.04 : 1;
    label(ctx, '×' + d.multiplier.toFixed(2), w / 2, bigY, size * beat, color);
    if (d.jumpedAt) {
      label(ctx, `${L.jumped} ×${d.jumpedAt.toFixed(2)}  +${Math.round(d.jumpedAt * 10)}`, w / 2, bigY + 28, 15, '#7ef0b0', 900, w - 24);
      label(ctx, crashed ? `${L.flew} ×${d.multiplier.toFixed(2)}` : L.waiting, w / 2, bigY + 48, 12, '#fff', 700, w - 24);
    } else if (crashed) {
      label(ctx, `${L.boom} ×${d.multiplier.toFixed(2)}`, w / 2, bigY + 30, 18, '#ff9fb2');
    }
  }

  if (fxs.banner) {
    fxs.banner.life -= dt;
    const k = clamp(1.3 - fxs.banner.life, 0, 1);
    ctx.globalAlpha = clamp(fxs.banner.life * 2, 0, 1);
    label(ctx, fxs.banner.text, w / 2, h * 0.42, 40 + Math.min(1, k * 5) * 36, `hsl(${(t * 260) % 360},100%,72%)`);
    ctx.globalAlpha = 1;
    if (fxs.banner.life <= 0) fxs.banner = null;
  }

  // the jump button
  const bw = Math.min(300, w - 40), bh = 58, bx = w / 2 - bw / 2, by = h - bh - 34;
  const live = d.phase === 'flying';
  const pulse = live ? Math.sin(t * 7) * 2 : 0;
  pill(ctx, bx - pulse, by - pulse, bw + pulse * 2, bh + pulse * 2, live ? '#2fd37a' : 'rgba(20,24,60,.65)', live ? '#d6ffe7' : 'rgba(255,255,255,.2)');
  label(ctx, live ? `🪂 ${L.cashout}  +${Math.round(d.multiplier * 10)}` : L.tapHint, w / 2, by + 36, live ? 17 : 12, '#fff', 900, bw - 24);

  // goal of the mode
  const gy = by - 14;
  if (game.mode === 'mission') {
    L.missions.forEach((m, i) => label(ctx, `${d.missions[i] ? '✅' : '⬜'} ${m}`, w / 2, gy - (2 - i) * 17, 12, d.missions[i] ? '#7ef0b0' : '#fff', 700, w - 20));
  } else if (game.mode === 'survival') {
    label(ctx, `${L.round} ${d.round}/8`, w / 2, gy, 13, '#fff', 800);
  } else {
    label(ctx, `${L.bank} ${d.banked} · ${L.goal} ${(TARGET[game.difficulty] || TARGET.normal) * CLASSIC_BANK}`, w / 2, gy, 13, '#fff', 800, w - 20);
  }
}

/* Without WebGL the flight is still readable: a drawn aeroplane. */
function flatPlane(ctx, x, y, a, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-a);
  ctx.font = `${size}px serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.rotate(Math.PI / 4);
  ctx.fillText('✈️', 0, 0);
  ctx.restore();
}

export function draw(ctx, game, view, t) {
  const d = game.data;
  if (!d.phase) return;
  const { w, h } = view;
  if (fxs.data !== d) { reset(d); world()?.clearDebris(); }
  const now = performance.now();
  const paused = game.status === 'paused';
  const dt = paused ? 0 : clamp((now - (fxs.last || now)) / 1000, 0, 0.05);
  fxs.last = now;

  if (look.minimal) {
    d.events.length = 0;
    fxs.data = null;          // the 3D effects start clean when switched back
    drawMinimal(ctx, d, w, h);
    drawHud(ctx, game, d, w, h, t, dt);
    if (paused) drawPause(ctx, game, w, h);
    return;
  }

  const W = world();
  if (W) W.resize(w, h, view.dpr);
  if (d.phase === 'ready' && fxs.boomAt) { fxs.boomAt = null; fxs.jump = null; fxs.trail = []; W?.clearDebris(); }

  const flying = d.phase === 'flying' || d.phase === 'jumped';
  const speed = flying ? clamp(3 + d.multiplier * 1.1, 3, 14) * clamp(d.time / 2, 0.25, 1) : d.phase === 'ready' ? 0 : 1.5;
  fxs.scroll += speed * dt;
  const targetAlt = d.phase === 'ready' ? 0 : clamp(Math.log10(d.multiplier) * 1.05 + clamp(d.time / 20, 0, 0.12), 0, 1.15);
  fxs.alt = mix(fxs.alt, targetAlt, 1 - Math.pow(0.04, dt));
  if (d.phase !== 'crashed') fxs.pose = flightPose(d, W, t);
  const pose = fxs.pose;

  takeEvents(d, W, w, h);

  ctx.save();
  if (fxs.shake > 0.2 && !paused) {
    ctx.translate((Math.random() - 0.5) * fxs.shake, (Math.random() - 0.5) * fxs.shake);
    fxs.shake *= Math.pow(0.02, dt);
  }
  drawSky(ctx, w, h, t);

  const unit = W ? h / W.viewH : h / 24;
  const centre = W ? W.project(pose.x, pose.y) : { x: w / 2 + pose.x * unit, y: h / 2 - pose.y * unit };
  const along = (units, up = 0) => ({
    x: centre.x + Math.cos(pose.a) * units * unit - Math.sin(pose.a) * up * unit,
    y: centre.y - Math.sin(pose.a) * units * unit - Math.cos(pose.a) * up * unit
  });
  drawBehind(ctx, d, w, h, dt, along(-2.2, 0.2), speed);

  if (W) {
    updateWorld(W, d, dt, t, pose, speed);
    W.render();
    ctx.drawImage(W.canvas, 0, 0, w, h);
  } else if (d.phase !== 'crashed') {
    flatPlane(ctx, centre.x, centre.y, pose.a, 64);
  }

  drawFront(ctx, d, w, h, dt, along(1.4, -0.2));
  ctx.restore();

  if (fxs.flash > 0.01) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.7, fxs.flash);
    ctx.fillStyle = fxs.flashColor;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    fxs.flash *= Math.pow(0.01, dt);
  }
  // red edges as the odds get thin
  if (d.phase === 'flying' && d.multiplier > 4) {
    const k = clamp((d.multiplier - 4) / 8, 0, 1) * (0.6 + 0.4 * Math.sin(t * 8));
    const edge = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.7);
    edge.addColorStop(0, 'rgba(255,40,60,0)');
    edge.addColorStop(1, `rgba(255,40,60,${0.45 * k})`);
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, w, h);
  }
  drawHud(ctx, game, d, w, h, t, dt);
  if (paused) drawPause(ctx, game, w, h);
}

function drawPause(ctx, game, w, h) {
  const L = STR[game.i18n?.getLang?.()] || STR.en;
  ctx.fillStyle = 'rgba(5,8,24,.55)';
  ctx.fillRect(0, 0, w, h);
  label(ctx, L.paused, w / 2, h / 2, 40, '#fff', 900, w - 24);
}

