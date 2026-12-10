import type { Assist } from '../entities/Assist';
import type { Fighter, Rect } from '../entities/Fighter';
import { Projectile } from '../entities/Projectile';
import { StageItem } from '../entities/StageItem';
import { MAX_HP } from '../game/constants';
import type { HitEvent, Platform } from '../game/types';

export interface CombatCallbacks {
  onSound: (name: string) => void;
  onShake: (amount: number) => void;
  onHit: (ev: HitEvent) => void;
  onBanner?: (text: string) => void;
  onBurst?: (x: number, y: number, color: string, count?: number) => void;
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class CombatSystem {
  hitstop = 0;

  get frozen() { return this.hitstop > 0; }

  reset() { this.hitstop = 0; }

  spawnProjectiles(fighters: Fighter[], list: Projectile[]) {
    for (const f of fighters) {
      if (!f.pendingProjectile) continue;
      const a = f.pendingProjectile;
      list.push(new Projectile(f.def, f.centerX + f.facing * 16, f.centerY - 4, f.facing, a.damage, a.knockback, f.id, f.team, f.def.special));
      f.pendingProjectile = null;
    }
  }

  update(dt: number, fighters: Fighter[], projectiles: Projectile[], assists: Assist[], cb: CombatCallbacks): HitEvent[] {
    if (this.hitstop > 0) { this.hitstop = Math.max(0, this.hitstop - dt); return []; }
    const events: HitEvent[] = [];

    const record = (attacker: Fighter, target: Fighter, dealt: number, heavy: boolean) => {
      attacker.combo += 1;
      attacker.comboTimer = 1.4;
      attacker.addEnergy(heavy ? 6 : 3);
      const ev: HitEvent = {
        attacker: attacker.id,
        target: target.id,
        damage: dealt,
        x: target.centerX,
        y: target.centerY,
        combo: attacker.combo,
        heavy,
        blocked: target.lastHitBlocked,
        shieldBreak: target.justShieldBroke
      };
      events.push(ev);
      cb.onHit(ev);
      cb.onShake(target.justShieldBroke ? 9 : heavy ? 5 : 2.5);
      cb.onSound(target.justShieldBroke ? 'special' : heavy ? 'heavy' : 'hit');
      this.hitstop = target.justShieldBroke ? 0.14 : heavy ? 0.075 : 0.045;
    };

    // melee
    for (const f of fighters) {
      const hb = f.hitbox;
      const a = f.attack;
      if (!hb || !a) continue;
      for (const t of fighters) {
        if (t === f || t.team === f.team || !t.alive || f.hitTargets.has(t.id)) continue;
        if (!overlaps(hb, t.hurtbox)) continue;
        const scaling = Math.max(0.55, 1 - f.combo * 0.07);
        const dealt = t.takeHit(Math.round(a.damage * scaling * f.damageScale), a.knockback, f.centerX, a.launch ?? 0);
        if (dealt > 0) {
          f.hitTargets.add(t.id);
          record(f, t, dealt, a.kind === 'heavy' || a.kind === 'special');
        }
      }
    }

    // projectiles
    for (const p of projectiles) {
      p.update(dt);
      if (p.dead) continue;
      for (const t of fighters) {
        if (t.team === p.team || t.id === p.ownerId || !t.alive) continue;
        if (!overlaps(p.rect, t.hurtbox)) continue;
        const dealt = t.takeHit(p.damage, p.knockback, p.x, -80);
        if (dealt > 0) {
          p.dead = true;
          const attacker = fighters.find((f) => f.id === p.ownerId);
          if (attacker) record(attacker, t, dealt, true);
          else cb.onShake(3);
          cb.onSound('special');
        }
        break;
      }
    }

    // assists
    for (const a of assists) {
      a.update(dt);
      const rect = a.strikeRect;
      if (!rect) continue;
      for (const t of fighters) {
        if (t.team === a.team || !t.alive || overlaps(rect, t.hurtbox) === false) continue;
        const dealt = t.takeHit(a.damage, 240, a.x, -120);
        if (dealt > 0) {
          a.struck = true;
          cb.onShake(6);
          cb.onSound('assist');
          const ev: HitEvent = { attacker: a.team, target: t.id, damage: dealt, x: t.centerX, y: t.centerY, combo: 1, heavy: true };
          events.push(ev);
          cb.onHit(ev);
        }
      }
    }
    return events;
  }

  resolveItems(dt: number, items: StageItem[], fighters: Fighter[], platforms: Platform[], cb: CombatCallbacks) {
    const spawned: StageItem[] = [];
    for (const item of items) {
      item.update(dt, platforms);
      if (item.dead) continue;

      // Melee hits against smash_ball, crate, or bomb
      if (item.kind === 'smash_ball' || item.kind === 'crate' || item.kind === 'bomb') {
        for (const f of fighters) {
          const hb = f.hitbox;
          if (!hb || f.hitTargets.has(item.id)) continue;
          if (!overlaps(hb, item.rect)) continue;
          f.hitTargets.add(item.id);
          item.lastHitBy = f.id;
          item.hp -= f.attack?.damage ?? 6;
          item.vx = f.facing * 120;
          item.vy = -120;
          cb.onSound('hit');
          cb.onBurst?.(item.x, item.y, '#ffe066', 8);
          if (item.hp <= 0) {
            item.dead = true;
            if (item.kind === 'smash_ball') {
              f.hasFinalSmash = true;
              cb.onSound('special');
              cb.onShake(8);
              cb.onBanner?.(`${f.def.name} · FINAL SMASH READY!`);
              cb.onBurst?.(item.x, item.y, '#5fd6e8', 22);
            } else if (item.kind === 'crate') {
              cb.onSound('heavy');
              cb.onBurst?.(item.x, item.y, '#c78b4b', 14);
              const roll = Math.random();
              const drop = roll < 0.4 ? 'heart' : roll < 0.78 ? 'energy' : 'bomb';
              const d = new StageItem(`drop-${Date.now()}-${Math.random()}`, drop, item.x, item.y - 6);
              d.vy = -160;
              spawned.push(d);
            } else if (item.kind === 'bomb') {
              this.explodeBomb(item, fighters, cb);
            }
          }
          break;
        }
      }
      if (item.dead) continue;

      // Touch pickups & armed bomb detonation
      for (const f of fighters) {
        if (!f.alive || !overlaps(f.hurtbox, item.rect)) continue;
        if (item.kind === 'heart') {
          f.hp = Math.min(MAX_HP, f.hp + 28);
          item.dead = true;
          cb.onSound('select');
          cb.onBurst?.(item.x, item.y, '#ff5c7a', 12);
          break;
        } else if (item.kind === 'energy') {
          f.addEnergy(45);
          item.dead = true;
          cb.onSound('select');
          cb.onBurst?.(item.x, item.y, '#38e8ff', 12);
          break;
        } else if (item.kind === 'bomb' && item.age > 0.65) {
          item.dead = true;
          this.explodeBomb(item, fighters, cb);
          break;
        }
      }
    }
    for (const s of spawned) items.push(s);
  }

  private explodeBomb(item: StageItem, fighters: Fighter[], cb: CombatCallbacks) {
    cb.onSound('heavy');
    cb.onShake(10);
    cb.onBurst?.(item.x, item.y, '#ff7b29', 26);
    for (const f of fighters) {
      if (!f.alive) continue;
      if (Math.hypot(f.centerX - item.x, f.centerY - item.y) < 62) {
        f.takeHit(20, 340, item.x, -210);
      }
    }
  }
}
