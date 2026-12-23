import * as THREE from 'three';
import { ASPECTS } from '../data/aspects';
import type { AspectId, BossAttack, BossDef, DemonVariantDef, DemonVariantId } from '../data/types';
import { computeDamage } from '../game/combat';
import type { Game } from '../game/Game';
import { createBossModel, createDemonModel, type DemonModel } from '../renderer/models';
import { ARENA_RADIUS } from '../renderer/stages';
import type { HeroEntity } from './HeroEntity';

export interface DemonSpawnOptions {
  uid: number;
  position: THREE.Vector3;
  variant?: DemonVariantDef;
  boss?: BossDef;
  hpScale?: number;
  summonVariants?: DemonVariantId[];
}

type AttackState = 'spawning' | 'active' | 'windup' | 'diving' | 'charging' | 'recover' | 'dying' | 'dead';

/** Un demone della Misère (o un signore delle ombre) con AI, sigilli e telegrafi. */
export class DemonEntity {
  readonly uid: number;
  readonly isBoss: boolean;
  readonly variant: DemonVariantDef | null;
  readonly boss: BossDef | null;
  readonly model: DemonModel;
  readonly radius: number;
  readonly baseDamage: number;
  readonly speed: number;
  readonly healthBar: THREE.Group | null;
  private readonly healthFill: THREE.Mesh | null;
  private readonly telegraph: THREE.Mesh;
  readonly position = new THREE.Vector3();

  hp: number;
  maxHp: number;
  weakness: AspectId;
  sigilActive: boolean;
  state: AttackState = 'spawning';
  stateTimer = 0.65;
  attackCooldown = 1.2 + Math.random() * 0.8;
  phaseIndex = 0;
  dead = false;
  private readonly phaseWeaknesses: AspectId[];
  private readonly attacks: BossAttack[];
  private attackIndex = 0;
  private pendingAttack: BossAttack | null = null;
  private attackTarget = new THREE.Vector3();
  private chargeDir = new THREE.Vector3();
  private diveHit = false;
  private summonVariants: DemonVariantId[];
  private walkTime = 0;

  constructor(options: DemonSpawnOptions) {
    this.uid = options.uid;
    this.isBoss = Boolean(options.boss);
    this.variant = options.variant ?? null;
    this.boss = options.boss ?? null;
    this.model = options.boss ? createBossModel(options.boss) : createDemonModel(options.variant!);
    this.position.copy(options.position);
    this.model.group.position.copy(this.position);
    this.maxHp = Math.round((options.boss?.hp ?? options.variant!.hp) * (options.hpScale ?? 1));
    this.hp = this.maxHp;
    this.weakness = options.boss?.weakness ?? options.variant!.aspect;
    this.phaseWeaknesses = options.boss?.phaseWeaknesses ?? [this.weakness];
    this.attacks = options.boss?.attacks ?? [];
    this.radius = options.boss ? 1.7 : options.variant!.radius;
    this.baseDamage = options.variant?.damage ?? 14;
    this.speed = options.boss ? 2.1 : options.variant!.speed;
    this.summonVariants = options.summonVariants ?? ['ombre', 'corbeau'];
    this.sigilActive =
      Boolean(options.boss) || options.variant?.archetype === 'brute' || options.variant?.archetype === 'ranged';
    if (this.sigilActive) this.model.setSigil(true, ASPECTS[this.weakness].color);

    // Barra vita leggibile (i boss usano la barra dedicata nell'HUD).
    if (!this.isBoss) {
      const bar = new THREE.Group();
      const bg = new THREE.Mesh(
        new THREE.PlaneGeometry(1.05, 0.11),
        new THREE.MeshBasicMaterial({ color: 0x08060d, transparent: true, opacity: 0.82, depthTest: false }),
      );
      const fill = new THREE.Mesh(
        new THREE.PlaneGeometry(0.99, 0.07),
        new THREE.MeshBasicMaterial({ color: 0xe3b45c, transparent: true, opacity: 0.95, depthTest: false }),
      );
      bg.renderOrder = 20;
      fill.renderOrder = 21;
      bar.add(bg, fill);
      bar.position.y = this.barHeight();
      bar.visible = false;
      this.model.group.add(bar);
      this.healthBar = bar;
      this.healthFill = fill;
    } else {
      this.healthBar = null;
      this.healthFill = null;
    }

    const color = ASPECTS[this.weakness].color;
    this.telegraph = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 1, 40),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.telegraph.rotation.x = -Math.PI / 2;
    this.telegraph.position.y = 0.06;
    this.telegraph.visible = false;
    this.model.group.add(this.telegraph);
  }

  private barHeight(): number {
    if (this.isBoss) return 4.6;
    if (!this.variant) return 2;
    if (this.variant.archetype === 'brute') return 2.3;
    if (this.variant.archetype === 'flyer') return 2.1;
    return 1.9;
  }

  get isTargetable(): boolean {
    return this.state !== 'spawning' && this.state !== 'dying' && this.state !== 'dead';
  }

  /** Applica danno da luce; restituisce il risultato per numeri, suoni e particelle. */
  takeDamage(base: number, aspect: AspectId, game: Game, hitPos?: THREE.Vector3): { amount: number; weak: boolean; brokeSigil: boolean; killed: boolean } | null {
    if (!this.isTargetable) return null;
    const result = computeDamage(base, this.weakness, aspect, this.sigilActive, this.boss ? this.phaseDamageScale() : 1);
    if (this.sigilActive && result.brokeSigil) {
      this.sigilActive = false;
      this.model.setSigil(false, ASPECTS[this.weakness].color);
    }
    this.hp = Math.max(0, this.hp - result.amount);
    this.model.flash();
    const hit = hitPos ?? this.position;
    game.onDemonHit(this, result, aspect, hit);
    if (this.hp <= 0) {
      this.state = 'dying';
      this.stateTimer = 0.5;
      this.telegraph.visible = false;
      if (this.healthBar) this.healthBar.visible = false;
      if (this.sigilActive) {
        this.sigilActive = false;
        this.model.setSigil(false, ASPECTS[this.weakness].color);
      }
      game.onDemonKilled(this);
      return { ...result, killed: true };
    }
    return { ...result, killed: false };
  }

  private phaseDamageScale(): number {
    return 1;
  }

  private updateBossPhase(game: Game): void {
    if (!this.isBoss || this.phaseWeaknesses.length <= 1) return;
    const ratio = this.hp / this.maxHp;
    const phases = this.phaseWeaknesses.length;
    let nextPhase = 0;
    for (let i = 1; i < phases; i += 1) {
      if (ratio <= 1 - i / phases) nextPhase = i;
    }
    if (nextPhase > this.phaseIndex) {
      this.phaseIndex = nextPhase;
      this.weakness = this.phaseWeaknesses[nextPhase];
      this.sigilActive = true;
      this.model.setSigil(true, ASPECTS[this.weakness].color);
      (this.telegraph.material as THREE.MeshBasicMaterial).color.setHex(ASPECTS[this.weakness].color);
      game.onBossPhase(this, nextPhase);
    }
  }

  private showTelegraph(radius: number, color: number, opacity = 0.4): void {
    this.telegraph.visible = true;
    this.telegraph.scale.setScalar(radius);
    (this.telegraph.material as THREE.MeshBasicMaterial).color.setHex(color);
    (this.telegraph.material as THREE.MeshBasicMaterial).opacity = opacity;
  }

  private hideTelegraph(): void {
    this.telegraph.visible = false;
  }

  update(dt: number, time: number, game: Game): void {
    if (this.state === 'dead') return;
    this.walkTime += dt;
    const target = game.nearestHero(this.position);

    if (this.state === 'spawning') {
      this.stateTimer -= dt;
      this.model.setOpacity(Math.max(0.15, 1 - this.stateTimer / 0.65));
      this.model.update(dt, time, false);
      if (this.stateTimer <= 0) {
        this.state = 'active';
        this.model.setOpacity(1);
      }
      return;
    }
    if (this.state === 'dying') {
      this.stateTimer -= dt;
      this.model.setOpacity(Math.max(0, this.stateTimer / 0.5));
      this.model.group.scale.setScalar(1 + (0.5 - this.stateTimer) * 0.35);
      this.model.update(dt, time, false);
      if (this.stateTimer <= 0) {
        this.state = 'dead';
        this.dead = true;
      }
      return;
    }

    this.updateBossPhase(game);
    this.attackCooldown -= dt;

    if (this.state === 'windup') {
      this.stateTimer -= dt;
      this.model.update(dt, time, false);
      if (this.stateTimer <= 0) {
        this.hideTelegraph();
        if (this.isBoss) this.executeBossAttack(game, target);
        else this.executeBasicAttack(game, target);
      }
      this.syncBars(game);
      return;
    }
    if (this.state === 'diving' || this.state === 'charging') {
      this.stateTimer -= dt;
      this.position.addScaledVector(this.chargeDir, (this.isBoss ? 11.5 : 10.5) * dt);
      this.clampArena();
      this.model.group.position.copy(this.position);
      if (this.isBoss) {
        if (target && target.alive) {
          const hitDist = Math.hypot(target.position.x - this.position.x, target.position.z - this.position.z);
          if (hitDist < this.radius + 0.7) {
            game.damageHero(target, this.baseDamage * 1.15, this.position.x, this.position.z);
          }
        }
      } else if (!this.diveHit && target && target.alive) {
        const hitDist = Math.hypot(target.position.x - this.position.x, target.position.z - this.position.z);
        if (hitDist < 1.15) {
          this.diveHit = true;
          game.damageHero(target, this.baseDamage, this.position.x, this.position.z);
        }
      }
      this.model.update(dt, time, true);
      if (this.stateTimer <= 0) {
        this.state = 'recover';
        this.stateTimer = this.isBoss ? 0.55 : 0.35;
      }
      this.syncBars(game);
      return;
    }
    if (this.state === 'recover') {
      this.stateTimer -= dt;
      this.model.update(dt, time, false);
      if (this.stateTimer <= 0) {
        this.state = 'active';
        this.attackCooldown = this.isBoss ? 1.5 : this.variant?.archetype === 'ranged' ? 2.0 : 1.35;
      }
      this.syncBars(game);
      return;
    }

    // Stato attivo: movimento e scelta dell'attacco.
    if (this.isBoss) this.updateBossActive(dt, time, target);
    else this.updateBasicActive(dt, time, target);
    this.clampArena();
    this.model.group.position.copy(this.position);
    this.model.update(dt, time, this.state === 'active' ? true : false);
    this.syncBars(game);
  }

  private syncBars(game: Game): void {
    if (this.healthBar && this.healthFill) {
      this.healthBar.visible = this.state !== 'spawning';
      this.healthBar.quaternion.copy(game.cameraQuaternion());
      const ratio = Math.max(0, this.hp / this.maxHp);
      this.healthFill.scale.x = Math.max(0.001, ratio);
      this.healthFill.position.x = -(1 - ratio) * 0.495;
      (this.healthFill.material as THREE.MeshBasicMaterial).color.setHex(
        this.sigilActive ? 0x9c9ab8 : ASPECTS[this.weakness].color,
      );
    }
  }

  private clampArena(): void {
    const max = ARENA_RADIUS - (this.isBoss ? 1.8 : 0.45);
    const dist = Math.hypot(this.position.x, this.position.z);
    if (dist > max) {
      this.position.x = (this.position.x / dist) * max;
      this.position.z = (this.position.z / dist) * max;
    }
  }

  private moveToward(target: THREE.Vector3, speed: number, dt: number, keepDistance = 0): void {
    const dx = target.x - this.position.x;
    const dz = target.z - this.position.z;
    const dist = Math.hypot(dx, dz) || 1;
    if (dist <= keepDistance) return;
    this.position.x += (dx / dist) * speed * dt;
    this.position.z += (dz / dist) * speed * dt;
  }

  private updateBasicActive(
    dt: number,
    time: number,
    target: HeroEntity | null,
  ): void {
    if (!target || !this.variant) {
      this.model.update(dt, time, false);
      return;
    }
    const archetype = this.variant.archetype;
    const dx = target.position.x - this.position.x;
    const dz = target.position.z - this.position.z;
    const dist = Math.hypot(dx, dz) || 1;

    if (archetype === 'chaser') {
      if (dist > 1.65) this.moveToward(target.position, this.speed, dt, 1.6);
      if (this.attackCooldown <= 0 && dist < 2.5) {
        this.state = 'windup';
        this.stateTimer = 0.48;
        this.showTelegraph(2.15, ASPECTS[this.weakness].color, 0.32);
      }
    } else if (archetype === 'brute') {
      if (dist > 2.5) this.moveToward(target.position, this.speed, dt, 2.4);
      if (this.attackCooldown <= 0 && dist < 3.4) {
        this.state = 'windup';
        this.stateTimer = 0.85;
        this.showTelegraph(2.7, ASPECTS[this.weakness].color, 0.34);
      }
    } else if (archetype === 'ranged') {
      if (dist > 7.2) this.moveToward(target.position, this.speed, dt, 7.1);
      else if (dist < 4.6) this.moveToward(target.position, -this.speed * 0.8, dt, 0);
      else {
        const tangentX = -dz / dist;
        const tangentZ = dx / dist;
        this.position.x += tangentX * this.speed * 0.5 * dt;
        this.position.z += tangentZ * this.speed * 0.5 * dt;
      }
      if (this.attackCooldown <= 0) {
        this.state = 'windup';
        this.stateTimer = 0.45;
        this.showTelegraph(1.2, ASPECTS[this.weakness].color, 0.35);
      }
    } else {
      // flyer: si avvicina e poi si tuffa sul bersaglio.
      if (dist > 4.4) this.moveToward(target.position, this.speed, dt, 4.3);
      if (this.attackCooldown <= 0 && dist < 7.5) {
        this.attackTarget.copy(target.position);
        this.state = 'windup';
        this.stateTimer = 0.42;
        this.showTelegraph(1.5, ASPECTS[this.weakness].color, 0.32);
      }
    }
  }

  private executeBasicAttack(game: Game, target: HeroEntity | null): void {
    if (!this.variant) return;
    const archetype = this.variant.archetype;
    if (archetype === 'chaser') {
      if (target && target.alive) {
        const dist = Math.hypot(target.position.x - this.position.x, target.position.z - this.position.z);
        if (dist < 2.15) game.damageHero(target, this.baseDamage, this.position.x, this.position.z);
      }
      this.state = 'recover';
      this.stateTimer = 0.32;
    } else if (archetype === 'brute') {
      for (const hero of game.heroes) {
        if (!hero.alive) continue;
        const dist = Math.hypot(hero.position.x - this.position.x, hero.position.z - this.position.z);
        if (dist < 2.7) game.damageHero(hero, this.baseDamage, this.position.x, this.position.z);
      }
      game.shake(0.35, 0.25);
      game.burstAt(this.position, ASPECTS[this.weakness].color, 10, 4);
      this.state = 'recover';
      this.stateTimer = 0.4;
    } else if (archetype === 'ranged') {
      const ox = this.position.x;
      const oz = this.position.z;
      const aimX = target ? target.position.x - ox : -ox;
      const aimZ = target ? target.position.z - oz : -oz;
      const len = Math.hypot(aimX, aimZ) || 1;
      const nx = aimX / len;
      const nz = aimZ / len;
      const color = ASPECTS[this.weakness].color;
      const shots = this.variant.id === 'masque' ? [-0.3, 0, 0.3] : [0];
      for (const spread of shots) {
        const cos = Math.cos(spread);
        const sin = Math.sin(spread);
        const dx = nx * cos - nz * sin;
        const dz = nx * sin + nz * cos;
        game.spawnEnemyShot(new THREE.Vector3(ox + nx * 0.7, 1.1, oz + nz * 0.7), dx, dz, this.baseDamage, 7.2, color);
      }
      this.state = 'recover';
      this.stateTimer = 0.3;
    } else {
      const dx = this.attackTarget.x - this.position.x;
      const dz = this.attackTarget.z - this.position.z;
      const len = Math.hypot(dx, dz) || 1;
      this.chargeDir.set(dx / len, 0, dz / len);
      this.diveHit = false;
      this.state = 'diving';
      this.stateTimer = 0.42;
    }
  }

  private updateBossActive(
    dt: number,
    time: number,
    target: HeroEntity | null,
  ): void {
    if (!this.boss) return;
    if (!target || !target.alive) {
      this.model.update(dt, time, false);
      return;
    }
    const dx = target.position.x - this.position.x;
    const dz = target.position.z - this.position.z;
    const dist = Math.hypot(dx, dz) || 1;
    if (dist > 4.2) this.moveToward(target.position, this.speed, dt, 4.1);
    if (this.attackCooldown <= 0 && this.attacks.length > 0) {
      const attack = this.attacks[this.attackIndex % this.attacks.length];
      this.attackIndex += 1;
      this.pendingAttack = attack;
      this.attackTarget.copy(target.position);
      this.state = 'windup';
      const windups: Record<BossAttack, number> = {
        coins: 0.65,
        ring: 0.8,
        volley: 0.55,
        slam: 0.95,
        charge: 0.65,
        summon: 0.7,
      };
      this.stateTimer = windups[attack];
      const radii: Record<BossAttack, number> = {
        coins: 1.8,
        ring: 1.8,
        volley: 1.8,
        slam: 4.2,
        charge: 2.2,
        summon: 1.8,
      };
      this.showTelegraph(radii[attack], attack === 'slam' ? 0xff5a4a : ASPECTS[this.weakness].color, 0.4);
    }
  }

  private executeBossAttack(game: Game, target: HeroEntity | null): void {
    const attack = this.pendingAttack;
    this.pendingAttack = null;
    if (!attack) return;
    const color = ASPECTS[this.weakness].color;
    const dmg = this.boss?.attacks.includes('ring') ? 11 : 10;
    if (attack === 'coins') {
      const nx = target ? target.position.x - this.position.x : 0;
      const nz = target ? target.position.z - this.position.z : 1;
      const baseAngle = Math.atan2(nx, nz);
      for (let i = -4; i <= 4; i += 1) {
        if (i === 0) continue;
        const angle = baseAngle + i * 0.14;
        game.spawnEnemyShot(new THREE.Vector3(this.position.x, 1.2, this.position.z), Math.sin(angle), Math.cos(angle), dmg, 8.2, 0xffc45a);
      }
      game.spawnEnemyShot(new THREE.Vector3(this.position.x, 1.2, this.position.z), nx, nz, dmg, 8.8, color);
    } else if (attack === 'ring') {
      const count = 16;
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2 + this.attackIndex * 0.2;
        game.spawnEnemyShot(new THREE.Vector3(this.position.x, 1.2, this.position.z), Math.sin(angle), Math.cos(angle), dmg, 6.6, color);
      }
    } else if (attack === 'volley') {
      const nx = target ? target.position.x - this.position.x : 0;
      const nz = target ? target.position.z - this.position.z : 1;
      const len = Math.hypot(nx, nz) || 1;
      const baseAngle = Math.atan2(nx / len, nz / len);
      for (const off of [-0.34, -0.17, 0, 0.17, 0.34]) {
        const angle = baseAngle + off;
        game.spawnEnemyShot(new THREE.Vector3(this.position.x, 1.2, this.position.z), Math.sin(angle), Math.cos(angle), dmg, 10, color);
      }
    } else if (attack === 'slam') {
      for (const hero of game.heroes) {
        if (!hero.alive) continue;
        const d = Math.hypot(hero.position.x - this.position.x, hero.position.z - this.position.z);
        if (d < 4.2) game.damageHero(hero, dmg * 1.35, this.position.x, this.position.z);
      }
      game.shake(0.55, 0.4);
      game.burstAt(this.position, 0xff5a4a, 18, 6);
    } else if (attack === 'charge') {
      const nx = target ? target.position.x - this.position.x : 0;
      const nz = target ? target.position.z - this.position.z : 1;
      const len = Math.hypot(nx, nz) || 1;
      this.chargeDir.set(nx / len, 0, nz / len);
      this.state = 'charging';
      this.stateTimer = 0.55;
      this.attackCooldown = 2.1;
      return;
    } else if (attack === 'summon') {
      const pool = this.summonVariants.length ? this.summonVariants : (['ombre'] as DemonVariantId[]);
      const count = this.boss?.id === 'roi' ? 3 : 2;
      game.spawnMinions(pool, count, this.position);
    }
    this.state = 'recover';
    this.stateTimer = 0.5;
  }

  dispose(): void {
    this.model.group.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.geometry.dispose();
        const mat = node.material;
        if (Array.isArray(mat)) mat.forEach((entry) => entry.dispose());
        else mat.dispose();
      }
    });
  }
}
