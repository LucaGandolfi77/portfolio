// Pre-allocated object pools + vibrant Comic-Book FX system (KO starbursts, pickup comic badges, breakable smashes).

export class BulletPool {
  constructor(max = 180) {
    this.items = Array.from({ length: max }, () => ({
      active: false,
      x: 0, y: 0,
      prevX: 0, prevY: 0,
      vx: 0, vy: 0,
      angle: 0,
      life: 0,
      damage: 0,
      knockback: 0,
      pierce: 0,
      overdrive: false,
      tracer: 'gold',
      splash: null,
      burn: null,
      crit: false,
      spin: 0,
      hitIds: new Set(),
    }));
  }

  /** opts: { life, tracer, splash: {radius, damage, knockback}, burn: {time, dps}, crit } */
  spawn(x, y, angle, speed, damage, knockback, pierce = 0, overdrive = false, opts = null) {
    for (let i = 0; i < this.items.length; i++) {
      const b = this.items[i];
      if (!b.active) {
        b.active = true;
        b.x = x;
        b.y = y;
        b.prevX = x;
        b.prevY = y;
        b.vx = Math.cos(angle) * speed;
        b.vy = Math.sin(angle) * speed;
        b.angle = angle;
        b.life = opts && opts.life ? opts.life : 0.85;
        b.damage = damage;
        b.knockback = knockback;
        b.pierce = pierce;
        b.overdrive = overdrive;
        b.tracer = (opts && opts.tracer) || (pierce > 0 ? 'cyan' : (overdrive ? 'orange' : 'gold'));
        b.splash = (opts && opts.splash) || null;
        b.burn = (opts && opts.burn) || null;
        b.crit = Boolean(opts && opts.crit);
        b.spin = Math.random() * Math.PI * 2;
        b.hitIds.clear();
        return b;
      }
    }
    return null;
  }

  clear() {
    for (let i = 0; i < this.items.length; i++) this.items[i].active = false;
  }
}

export class ShellPool {
  constructor(max = 110) {
    this.items = Array.from({ length: max }, () => ({
      active: false,
      x: 0, y: 0,
      z: 0,
      vx: 0, vy: 0, vz: 0,
      rot: 0, vrot: 0,
      life: 0, maxLife: 1.4,
    }));
  }

  spawn(x, y, gunAngle) {
    for (let i = 0; i < this.items.length; i++) {
      const s = this.items[i];
      if (!s.active) {
        const ejectAngle = gunAngle + Math.PI * 0.48 + (Math.random() - 0.5) * 0.45;
        const speed = 115 + Math.random() * 85;
        s.active = true;
        s.x = x;
        s.y = y;
        s.z = 22;
        s.vx = Math.cos(ejectAngle) * speed;
        s.vy = Math.sin(ejectAngle) * speed;
        s.vz = 95 + Math.random() * 65;
        s.rot = Math.random() * Math.PI * 2;
        s.vrot = (Math.random() > 0.5 ? 1 : -1) * (12 + Math.random() * 14);
        s.maxLife = 1.6 + Math.random() * 0.6;
        s.life = s.maxLife;
        return s;
      }
    }
    return null;
  }

  update(dt) {
    for (let i = 0; i < this.items.length; i++) {
      const s = this.items[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vz -= 520 * dt;
      s.z += s.vz * dt;
      if (s.z <= 0) {
        s.z = 0;
        if (Math.abs(s.vz) > 35) {
          s.vz = -s.vz * 0.42;
          s.vx *= 0.62;
          s.vy *= 0.62;
          s.vrot *= 0.55;
        } else {
          s.vz = 0;
          s.vx *= 0.85;
          s.vy *= 0.85;
          s.vrot *= 0.82;
        }
      }
      s.rot += s.vrot * dt;
    }
  }

  clear() {
    for (let i = 0; i < this.items.length; i++) this.items[i].active = false;
  }
}

export class ParticlePool {
  constructor(max = 340) {
    this.densityScale = 1.0;
    this.items = Array.from({ length: max }, () => ({
      active: false,
      x: 0, y: 0,
      vx: 0, vy: 0,
      size: 3,
      color: '#fff',
      life: 0, maxLife: 0.3,
      drag: 0.9,
      kind: 'spark', // 'spark' | 'debris' | 'ring'
      rot: 0,
      vrot: 0,
    }));
  }

  spawn(x, y, vx, vy, size, color, maxLife, drag = 0.9, kind = 'spark') {
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i];
      if (!p.active) {
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = vx;
        p.vy = vy;
        p.size = size;
        p.color = color;
        p.life = maxLife;
        p.maxLife = maxLife;
        p.drag = drag;
        p.kind = kind;
        p.rot = Math.random() * Math.PI * 2;
        p.vrot = (Math.random() - 0.5) * 16;
        return p;
      }
    }
    return null;
  }

  burst(x, y, count, color, speedMin = 80, speedMax = 240, sizeMin = 2.5, sizeMax = 5.5, life = 0.28) {
    const n = Math.max(1, Math.round(count * this.densityScale));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const sz = sizeMin + Math.random() * (sizeMax - sizeMin);
      this.spawn(x, y, Math.cos(a) * spd, Math.sin(a) * spd, sz, color, life * (0.7 + Math.random() * 0.6), 0.88, 'spark');
    }
  }

  burstDebris(x, y, count, colors, speedMin = 120, speedMax = 360) {
    const n = Math.max(2, Math.round(count * this.densityScale));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const col = colors[i % colors.length] || '#d97706';
      const sz = 4.5 + Math.random() * 6.5;
      this.spawn(x, y, Math.cos(a) * spd, Math.sin(a) * spd, sz, col, 0.48 + Math.random() * 0.35, 0.90, 'debris');
    }
  }

  spawnRing(x, y, maxRadius, color, duration = 0.35) {
    return this.spawn(x, y, maxRadius, 0, 12, color, duration, 1.0, 'ring');
  }

  update(dt) {
    const frameDrag = dt * 60;
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      if (p.kind !== 'ring') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const d = Math.pow(p.drag, frameDrag);
        p.vx *= d;
        p.vy *= d;
        p.rot += p.vrot * dt;
      }
    }
  }

  clear() {
    for (let i = 0; i < this.items.length; i++) this.items[i].active = false;
  }
}

export class FloatingTextPool {
  constructor(max = 45) {
    this.items = Array.from({ length: max }, () => ({
      active: false,
      x: 0, y: 0,
      vy: -55,
      text: '',
      color: '#ffffff',
      size: 16,
      life: 0, maxLife: 0.75,
    }));
  }

  spawn(x, y, text, color = '#ffffff', size = 16, maxLife = 0.75) {
    for (let i = 0; i < this.items.length; i++) {
      const t = this.items[i];
      if (!t.active) {
        t.active = true;
        t.x = x;
        t.y = y;
        t.vy = -58;
        t.text = text;
        t.color = color;
        t.size = size;
        t.life = maxLife;
        t.maxLife = maxLife;
        return t;
      }
    }
    return null;
  }

  update(dt) {
    for (let i = 0; i < this.items.length; i++) {
      const t = this.items[i];
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= Math.pow(0.94, dt * 60);
    }
  }

  clear() {
    for (let i = 0; i < this.items.length; i++) this.items[i].active = false;
  }
}

/**
 * High-impact Comic-Book FX Pool (KO starburst onomatopoeia, Pickup comic pop clouds, Breakable prop smashes).
 * Rendered cleanly in BOTH 2D Top-Down and 3D Third-Person (projected to screen)!
 */
export class ComicFXPool {
  constructor(max = 32) {
    this.items = Array.from({ length: max }, () => ({
      active: false,
      x: 0, y: 0,
      kind: 'ko',        // 'ko' | 'pickup' | 'break'
      word: 'POW!',
      subText: '',
      fill: '#facc15',
      inner: '#fffbeb',
      textColor: '#0f172a',
      accent: '#f97316',
      spikes: 11,
      radius: 46,
      tilt: 0,
      life: 0,
      maxLife: 0.75,
      seed: 0,
    }));
  }

  spawn({
    x, y,
    kind = 'ko',
    word = 'POW!',
    subText = '',
    fill = '#facc15',
    inner = '#fef9c3',
    textColor = '#090d16',
    accent = '#f97316',
    spikes = 11,
    radius = 48,
    maxLife = 0.78,
  }) {
    for (let i = 0; i < this.items.length; i++) {
      const f = this.items[i];
      if (!f.active) {
        f.active = true;
        f.x = x;
        f.y = y;
        f.kind = kind;
        f.word = word;
        f.subText = subText;
        f.fill = fill;
        f.inner = inner;
        f.textColor = textColor;
        f.accent = accent;
        f.spikes = spikes;
        f.radius = radius;
        f.tilt = (Math.random() - 0.5) * 0.34;
        f.life = maxLife;
        f.maxLife = maxLife;
        f.seed = Math.random() * 100;
        return f;
      }
    }
    return null;
  }

  update(dt) {
    for (let i = 0; i < this.items.length; i++) {
      const f = this.items[i];
      if (!f.active) continue;
      f.life -= dt;
      if (f.life <= 0) f.active = false;
    }
  }

  clear() {
    for (let i = 0; i < this.items.length; i++) this.items[i].active = false;
  }
}

/**
 * Shared crisp comic-book starburst / pickup pop cloud renderer used by both 2D and 3D renderers.
 */
export function drawComicBurst(ctx, fx, sx, sy, scaleMul = 1.0) {
  const p = 1 - Math.max(0, fx.life / fx.maxLife); // 0 -> 1
  // Elastic comic overshoot pop-in, steady hold, crisp fade-out
  let scale;
  if (p < 0.16) {
    const t = p / 0.16;
    scale = 0.25 + 1.02 * Math.sin(t * Math.PI * 0.68);
  } else if (p < 0.72) {
    scale = 1.06 - (p - 0.16) * 0.10;
  } else {
    scale = 1.0 + (p - 0.72) * 0.35;
  }
  const alpha = p > 0.70 ? Math.max(0, 1 - (p - 0.70) / 0.30) : 1;
  const floatY = -p * (fx.kind === 'pickup' ? 38 : 22) * scaleMul;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(sx, sy + floatY);
  ctx.scale(scale * scaleMul, scale * scaleMul);

  const r = fx.radius;

  if (fx.kind === 'pickup') {
    // --- COMIC PICKUP CLOUD + ORBITING SPARKLE STARS ---
    // Radial comic speed rays
    ctx.save();
    ctx.strokeStyle = fx.fill;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + p * 0.9;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r * 0.85), Math.sin(a) * (r * 0.65));
      ctx.lineTo(Math.cos(a) * (r * (1.25 + p * 0.28)), Math.sin(a) * (r * (0.95 + p * 0.22)));
      ctx.stroke();
    }
    ctx.restore();

    // Puffy comic speech-cloud bubble with thick black ink outline
    ctx.save();
    ctx.rotate(fx.tilt * 0.5);
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.roundRect(-r * 1.18 + 4, -r * 0.56 + 5, r * 2.36, r * 1.12, 22);
    ctx.fill();

    ctx.fillStyle = fx.fill;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.roundRect(-r * 1.18, -r * 0.56, r * 2.36, r * 1.12, 22);
    ctx.fill();
    ctx.stroke();

    // Inner highlight pill
    ctx.fillStyle = fx.inner;
    ctx.beginPath();
    ctx.roundRect(-r * 1.04, -r * 0.42, r * 2.08, r * 0.84, 16);
    ctx.fill();

    // Orbiting comic 4-point stars
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + p * 3.8 + fx.seed;
      const ox = Math.cos(a) * (r * 1.25);
      const oy = Math.sin(a) * (r * 0.72);
      _drawComicStar(ctx, ox, oy, 9, '#fef08a', '#090d16');
    }

    // Bold comic typography
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `italic 900 ${Math.round(r * 0.42)}px "Arial Black", Impact, system-ui, sans-serif`;
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#090d16';
    ctx.strokeText(fx.word, 0, fx.subText ? -5 : 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(fx.word, 0, fx.subText ? -5 : 1);
    if (fx.subText) {
      ctx.font = `900 ${Math.round(r * 0.26)}px system-ui, sans-serif`;
      ctx.lineWidth = 3.5;
      ctx.strokeText(fx.subText, 0, 14);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(fx.subText, 0, 14);
    }
    ctx.restore();
  } else {
    // --- COMIC KO / BREAKABLE SMASH JAGGED STARBURST ---
    const spikes = fx.spikes;
    // Outer kinetic speed lines shooting outward
    ctx.save();
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + fx.seed;
      const d0 = r * (0.95 + p * 0.25);
      const d1 = r * (1.35 + p * 0.45);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * d0, Math.sin(a) * d0 * 0.78);
      ctx.lineTo(Math.cos(a) * d1, Math.sin(a) * d1 * 0.78);
      ctx.stroke();
      ctx.strokeStyle = fx.accent;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 5;
    }
    ctx.restore();

    ctx.save();
    ctx.rotate(fx.tilt);

    // Hard comic drop shadow
    ctx.fillStyle = '#090d16';
    _traceStarburst(ctx, 4, 5, r * 1.18, r * 0.68, spikes, fx.seed);
    ctx.fill();

    // Outer colored starburst with bold black comic ink outline
    ctx.fillStyle = fx.fill;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 4.5;
    ctx.lineJoin = 'miter';
    _traceStarburst(ctx, 0, 0, r * 1.18, r * 0.68, spikes, fx.seed);
    ctx.fill();
    ctx.stroke();

    // Inner hot comic flash starburst
    ctx.fillStyle = fx.inner;
    _traceStarburst(ctx, 0, 0, r * 0.84, r * 0.48, spikes, fx.seed + 0.4);
    ctx.fill();

    // Accent comic sparkles around rim
    _drawComicStar(ctx, -r * 0.92, -r * 0.48, 8, '#ffffff', '#090d16');
    _drawComicStar(ctx, r * 0.96, r * 0.36, 7, '#fef08a', '#090d16');

    // Punchy skewed comic onomatopoeia ("BONK!", "SLASH!", "KABOOM!!", "MEGA K.O.!!")
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSize = Math.round(r * (fx.word.length > 7 ? 0.36 : 0.48));
    ctx.font = `italic 900 ${fontSize}px "Arial Black", Impact, system-ui, sans-serif`;
    ctx.lineWidth = 6.5;
    ctx.strokeStyle = '#090d16';
    ctx.strokeText(fx.word, 0, fx.subText ? -6 : 1);
    ctx.fillStyle = fx.accent;
    ctx.fillText(fx.word, 2, (fx.subText ? -6 : 1) + 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(fx.word, 0, fx.subText ? -6 : 1);

    if (fx.subText) {
      ctx.font = `900 ${Math.round(r * 0.25)}px system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeText(fx.subText, 0, 15);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(fx.subText, 0, 15);
    }
    ctx.restore();
  }

  ctx.restore();
}

function _traceStarburst(ctx, ox, oy, outerR, innerR, spikes, seed) {
  ctx.beginPath();
  const total = spikes * 2;
  for (let i = 0; i < total; i++) {
    const a = (i / total) * Math.PI * 2;
    const jitter = 0.88 + ((Math.sin(i * 3.7 + seed) + 1) * 0.14);
    const rad = (i % 2 === 0 ? outerR : innerR) * jitter;
    const x = ox + Math.cos(a) * rad * 1.15;
    const y = oy + Math.sin(a) * rad * 0.78;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function _drawComicStar(ctx, x, y, r, fill, stroke) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? r : r * 0.36;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
