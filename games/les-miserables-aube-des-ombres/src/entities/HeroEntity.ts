import * as THREE from 'three';
import { ASPECTS, nextAspect } from '../data/aspects';
import type { AspectId, HeroDef, HeroId } from '../data/types';
import { heroMaxHp, specialCooldown } from '../game/combat';
import type { Game } from '../game/Game';
import type { GameState } from '../game/GameState';
import { createHeroModel, type HeroModel } from '../renderer/models';
import type { PlayerInputState } from '../input/InputManager';
import { ARENA_RADIUS } from '../renderer/stages';

/** Eroe giocabile: movimento, scatto, attacco, Preghiera e luce attiva. */
export class HeroEntity {
  readonly index: 0 | 1;
  readonly def: HeroDef;
  readonly model: HeroModel;
  readonly position = new THREE.Vector3();
  facing = { x: 0, z: -1 };
  hp = 100;
  maxHp = 100;
  aspect: AspectId = 'flamme';
  invuln = 0;
  dashTimer = 0;
  dashCooldown = 0;
  attackCooldown = 0;
  specialCooldown = 0;
  downTimer = 0;
  attackAnim = 0;
  moving = false;
  private readonly dashDir = new THREE.Vector3(0, 0, -1);
  private priereLevel = 0;

  constructor(index: 0 | 1, def: HeroDef, state: GameState, start: THREE.Vector3) {
    this.index = index;
    this.def = def;
    this.model = createHeroModel(def);
    this.reset(start, state, true);
  }

  get alive(): boolean {
    return this.downTimer <= 0 && this.hp > 0;
  }

  get aspectColor(): number {
    return ASPECTS[this.aspect].color;
  }

  reset(position: THREE.Vector3, state: GameState, fullHeal = true): void {
    this.priereLevel = state.data.upgrades.priere;
    this.maxHp = heroMaxHp(this.def.hp, state.data.upgrades.vitalite);
    if (fullHeal) this.hp = this.maxHp;
    this.position.copy(position);
    this.facing = { x: 0, z: -1 };
    this.invuln = 0.8;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.attackCooldown = 0;
    this.specialCooldown = 0;
    this.downTimer = 0;
    this.attackAnim = 0;
    this.moving = false;
    this.aspect = 'flamme';
    this.model.setAspect(this.aspect);
    this.model.group.visible = true;
    this.syncModel();
  }

  setAspect(aspect: AspectId): void {
    this.aspect = aspect;
    this.model.setAspect(aspect);
  }

  private syncModel(): void {
    this.model.group.position.copy(this.position);
    this.model.group.rotation.y = Math.atan2(this.facing.x, this.facing.z);
  }

  update(dt: number, input: PlayerInputState, game: Game, time: number): void {
    this.invuln = Math.max(0, this.invuln - dt);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.specialCooldown = Math.max(0, this.specialCooldown - dt);
    this.dashTimer = Math.max(0, this.dashTimer - dt);
    this.attackAnim = Math.max(0, this.attackAnim - dt);

    if (this.downTimer > 0) {
      this.downTimer = Math.max(0, this.downTimer - dt);
      this.moving = false;
      this.model.group.rotation.z = Math.min(1.2, this.model.group.rotation.z + dt * 2.5);
      if (this.downTimer === 0) {
        this.hp = Math.max(1, Math.round(this.maxHp * 0.55));
        this.invuln = 1.5;
        this.model.group.rotation.z = 0;
        game.onHeroRevive(this);
      }
      this.model.update(dt, false, time);
      return;
    }

    if (input.aspectSelect && input.aspectSelect !== this.aspect) {
      this.setAspect(input.aspectSelect);
      game.onAspectChanged(this);
    } else if (input.cycleAspectJustPressed) {
      this.setAspect(nextAspect(this.aspect));
      game.onAspectChanged(this);
    }

    let mx = input.moveX;
    let mz = input.moveZ;
    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }
    const hasMove = Math.hypot(mx, mz) > 0.08;

    if (input.dashJustPressed && this.dashCooldown <= 0) {
      if (hasMove) {
        const l = Math.hypot(mx, mz);
        this.dashDir.set(mx / l, 0, mz / l);
      } else {
        this.dashDir.set(this.facing.x, 0, this.facing.z);
      }
      this.dashTimer = 0.2;
      this.invuln = Math.max(this.invuln, 0.34);
      this.dashCooldown = 1.05;
      this.model.flash();
      game.onHeroDash(this);
    }

    if (this.dashTimer > 0) {
      this.position.x += this.dashDir.x * 18 * dt;
      this.position.z += this.dashDir.z * 18 * dt;
      this.facing = { x: this.dashDir.x, z: this.dashDir.z };
    } else if (hasMove) {
      const speed = this.def.speed;
      this.position.x += mx * speed * dt;
      this.position.z += mz * speed * dt;
      this.facing = { x: mx, z: mz };
    }
    if (input.hasAim) {
      this.facing = { x: input.aimX, z: input.aimZ };
    }
    const dist = Math.hypot(this.position.x, this.position.z);
    const maxRadius = ARENA_RADIUS - 0.25;
    if (dist > maxRadius) {
      this.position.x = (this.position.x / dist) * maxRadius;
      this.position.z = (this.position.z / dist) * maxRadius;
    }
    this.moving = this.dashTimer > 0 || hasMove;

    if (this.dashTimer <= 0 && input.attackHeld && this.attackCooldown <= 0) {
      this.attackCooldown = this.def.cooldown;
      this.attackAnim = 0.22;
      this.model.flash();
      if (this.def.attack === 'melee') game.heroMelee(this);
      else if (this.def.attack === 'ranged') game.heroShoot(this);
      else game.heroPulse(this);
    }
    if (this.dashTimer <= 0 && input.specialJustPressed && this.specialCooldown <= 0) {
      this.specialCooldown = specialCooldown(8, this.priereLevel);
      game.heroSpecial(this);
    }
    if (input.interactJustPressed) game.tryInteract(this);

    this.syncModel();
    const punch = this.attackAnim > 0 ? 1 + Math.sin((this.attackAnim / 0.22) * Math.PI) * 0.08 : 1;
    this.model.group.scale.setScalar(punch);
    this.model.update(dt, this.moving, time);
  }

  takeDamage(amount: number, fromX: number, fromZ: number, game: Game): void {
    if (this.invuln > 0 || this.dashTimer > 0 || this.downTimer > 0) return;
    const dmg = Math.max(1, Math.round(amount));
    this.hp = Math.max(0, this.hp - dmg);
    this.invuln = 0.62;
    this.model.flash();
    const dx = this.position.x - fromX;
    const dz = this.position.z - fromZ;
    const len = Math.hypot(dx, dz) || 1;
    this.position.x += (dx / len) * 0.5;
    this.position.z += (dz / len) * 0.5;
    if (this.hp <= 0) {
      this.downTimer = 2.2;
      this.model.group.rotation.z = 0;
      game.onHeroDown(this);
    } else {
      game.onHeroHurt(this, dmg);
    }
  }

  heal(amount: number): void {
    if (this.downTimer > 0) return;
    this.hp = Math.min(this.maxHp, this.hp + Math.max(0, Math.round(amount)));
  }
}

export function heroById(heroes: Record<HeroId, HeroDef>, id: HeroId): HeroDef {
  return heroes[id];
}
