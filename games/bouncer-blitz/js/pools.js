// Pre-allocated object pools for locked 60 FPS mobile performance (zero GC churn).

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
      hitIds: new Set(),
    }));
  }

  spawn(x, y, angle, speed, damage, knockback, pierce = 0, overdrive = false) {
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
        b.life = 0.85;
        b.damage = damage;
        b.knockback = knockback;
        b.pierce = pierce;
        b.overdrive = overdrive;
        b.hitIds.clear();
        return b;
      }
    }
    return null;
  }

  clear() {
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].active = false;
    }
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
        // Eject to the right of the AK-47 receiver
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
  constructor(max = 260) {
    this.items = Array.from({ length: max }, () => ({
      active: false,
      x: 0, y: 0,
      vx: 0, vy: 0,
      size: 3,
      color: '#fff',
      life: 0, maxLife: 0.3,
      drag: 0.9,
      kind: 'spark', // 'spark' | 'dust' | 'ring' | 'ghost'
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
        return p;
      }
    }
    return null;
  }

  burst(x, y, count, color, speedMin = 80, speedMax = 240, sizeMin = 2.5, sizeMax = 5.5, life = 0.28) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const sz = sizeMin + Math.random() * (sizeMax - sizeMin);
      this.spawn(x, y, Math.cos(a) * spd, Math.sin(a) * spd, sz, color, life * (0.7 + Math.random() * 0.6), 0.88, 'spark');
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
