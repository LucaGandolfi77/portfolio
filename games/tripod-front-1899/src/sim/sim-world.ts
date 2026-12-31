import { COMMANDERS } from '../data/commanders.ts';
import type { FactionId } from '../data/factions.ts';
import { CARD_BY_ID, type CardDef } from '../data/units.ts';
import {
  ARENA_WIDTH,
  BRIDGE_LEFT_X,
  BRIDGE_MAX_HP,
  BRIDGE_REBUILD_SEC,
  BRIDGE_RIGHT_X,
  INITIAL_BUILDINGS,
  RELAY_RADIUS,
  RELAY_X,
  RELAY_Y,
  RIVER_Y_CENTER,
  RIVER_Y_MAX,
  RIVER_Y_MIN,
  clampArena,
} from './arena-map.ts';
import { acquireTarget, applyDamageToBridge, stepEntityCombat } from './combat.ts';
import { SeededRng } from './rng.ts';
import { stepEntityMovement } from './steering.ts';
import type {
  MutatorId,
  SimBridge,
  SimCommand,
  SimConfig,
  SimEntity,
  SimMatchResult,
  SimObjective,
  SimReinforcement,
  SimVfxEvent,
  SimZoneEffect,
  TeamId,
} from './types.ts';
import { evaluateUtilityAi, type AiBrainState } from './utility-ai.ts';

export const FIXED_DT = 0.05; // 20 Hz deterministic tick
export const MAX_RESOURCE = 10;
export const BASE_REGEN_PER_SEC = 1 / 2.2;
export const ECLIPSE_START_SEC = 120;
export const MATCH_REGULATION_SEC = 180;
export const SUDDEN_DEATH_END_SEC = 240;

export class SimWorld {
  readonly config: SimConfig;
  readonly rng: SeededRng;
  readonly mutator: MutatorId;
  readonly objective: SimObjective;

  tick = 0;
  elapsedSec = 0;
  entities: SimEntity[] = [];
  bridges: SimBridge[] = [];
  zones: SimZoneEffect[] = [];
  vfxEvents: SimVfxEvent[] = [];

  playerResource = 5.0;
  enemyResource = 5.0;
  playerDeckQueue: string[] = [];
  enemyDeckQueue: string[] = [];
  playerHand: string[] = [];
  enemyHand: string[] = [];

  playerCommanderCd = 0;
  enemyCommanderCd = 0;
  relayOwner: TeamId | null = null;
  /** Total time the player has owned the relay */
  relayHeldSec = 0;
  playerCardsPlayed = 0;
  isEclipse = false;
  isSuddenDeath = false;
  finished = false;
  result: SimMatchResult | null = null;

  survivalWave = 1;
  private survivalTimer = 6.0;

  private nextUid = 1;
  private pendingReinforcements: SimReinforcement[];
  private commandQueue: SimCommand[] = [];
  private aiEnemyBrain: AiBrainState = { decisionTimer: 1.5 };
  private aiPlayerBrain: AiBrainState = { decisionTimer: 1.5 };
  private playerUnitsDeployed = 0;
  private damageByCard: Record<string, number> = {};

  constructor(config: SimConfig) {
    this.config = config;
    this.rng = new SeededRng(config.seed);
    this.mutator = config.mutator ?? 'none';

    this.objective = config.objective ?? { kind: 'siege' };
    this.pendingReinforcements = [...(config.reinforcements ?? [])].sort((a, b) => a.atSec - b.atSec);

    const rebuildSec = config.bridgeRebuildSec ?? BRIDGE_REBUILD_SEC;
    const startBroken = Boolean(config.bridgesStartBroken || this.mutator === 'brokenBridges');
    this.bridges = [
      {
        id: 'left',
        x: BRIDGE_LEFT_X,
        y: RIVER_Y_CENTER,
        hp: startBroken ? 0 : BRIDGE_MAX_HP,
        maxHp: BRIDGE_MAX_HP,
        destroyed: startBroken,
        rebuildTimer: startBroken ? rebuildSec : 0,
        rebuildSec,
      },
      {
        id: 'right',
        x: BRIDGE_RIGHT_X,
        y: RIVER_Y_CENTER,
        hp: startBroken ? 0 : BRIDGE_MAX_HP,
        maxHp: BRIDGE_MAX_HP,
        destroyed: startBroken,
        rebuildTimer: startBroken ? rebuildSec : 0,
        rebuildSec,
      },
    ];

    for (const slot of INITIAL_BUILDINGS) {
      const faction: FactionId = slot.team === 'player' ? config.playerFaction : config.enemyFaction;
      this.entities.push({
        uid: this.nextUid++,
        cardId: slot.role,
        meshKey: slot.role === 'citadel' ? `citadel_${faction}` : `bastion_${faction}`,
        team: slot.team,
        faction,
        category: 'building',
        movement: 'static',
        targets: 'all',
        x: slot.x,
        y: slot.y,
        vx: 0,
        vy: 0,
        facing: slot.team === 'player' ? Math.PI * 0.5 : -Math.PI * 0.5,
        hp: slot.hp,
        maxHp: slot.hp,
        damage: slot.damage,
        attackInterval: slot.attackInterval,
        attackCooldown: 0.4,
        range: slot.range,
        speed: 0,
        splashRadius: 0.5,
        radius: slot.radius,
        isTower: true,
        towerRole: slot.role,
        stunTimer: 0,
        buffTimer: 0,
        slowTimer: 0,
        sprintTimer: 0,
        chargeReady: false,
        prismTargetUid: 0,
        prismStacks: 0,
        harvesterKills: 0,
        inRiver: false,
        targetUid: 0,
      });
    }

    // Initialize 4-card hands + cycle queues
    this.playerDeckQueue = [...config.playerDeck];
    this.enemyDeckQueue = [...config.enemyDeck];
    this.playerHand = this.playerDeckQueue.splice(0, 4);
    this.enemyHand = this.enemyDeckQueue.splice(0, 4);
  }

  enqueueCommand(cmd: SimCommand): void {
    this.commandQueue.push(cmd);
  }

  getPlayerDeployZoneInfo(): { leftBridgeheadOpen: boolean; rightBridgeheadOpen: boolean } {
    const enemyLeftDead = !this.entities.some((e) => e.team === 'enemy' && e.towerRole === 'bastion_left' && e.hp > 0);
    const enemyRightDead = !this.entities.some((e) => e.team === 'enemy' && e.towerRole === 'bastion_right' && e.hp > 0);
    return {
      leftBridgeheadOpen: enemyLeftDead,
      rightBridgeheadOpen: enemyRightDead,
    };
  }

  isDeployPositionValid(team: TeamId, card: CardDef, x: number, y: number): boolean {
    if (x < 0.8 || x > ARENA_WIDTH - 0.8) return false;
    if (card.globalDeploy) {
      return y >= 1.0 && y <= 31.0;
    }
    const enemyLeftDead = !this.entities.some((e) => e.team === 'enemy' && e.towerRole === 'bastion_left' && e.hp > 0);
    const enemyRightDead = !this.entities.some((e) => e.team === 'enemy' && e.towerRole === 'bastion_right' && e.hp > 0);
    const playerLeftDead = !this.entities.some((e) => e.team === 'player' && e.towerRole === 'bastion_left' && e.hp > 0);
    const playerRightDead = !this.entities.some((e) => e.team === 'player' && e.towerRole === 'bastion_right' && e.hp > 0);

    if (team === 'player') {
      if (y < 1.2) return false;
      if (y <= RIVER_Y_MIN - 0.3) return true;
      if (x < ARENA_WIDTH * 0.5 && enemyLeftDead && y <= 23.0) return true;
      if (x >= ARENA_WIDTH * 0.5 && enemyRightDead && y <= 23.0) return true;
      return false;
    } else {
      if (y > 30.8) return false;
      if (y >= RIVER_Y_MAX + 0.3) return true;
      if (x < ARENA_WIDTH * 0.5 && playerLeftDead && y >= 9.0) return true;
      if (x >= ARENA_WIDTH * 0.5 && playerRightDead && y >= 9.0) return true;
      return false;
    }
  }

  step(options?: { runEnemyAi?: boolean; runPlayerAi?: boolean }): void {
    if (this.finished) return;

    this.tick++;
    this.elapsedSec = this.tick * FIXED_DT;
    this.isEclipse =
      Boolean(this.config.doubleOverdrive || this.mutator === 'overdrive') || this.elapsedSec >= ECLIPSE_START_SEC;
    this.isSuddenDeath = this.elapsedSec >= MATCH_REGULATION_SEC;

    for (const e of this.entities) {
      e.prevX = e.x;
      e.prevY = e.y;
      e.prevFacing = e.facing;
    }

    while (this.pendingReinforcements.length > 0 && this.pendingReinforcements[0].atSec <= this.elapsedSec) {
      const wave = this.pendingReinforcements.shift()!;
      this.spawnCardEffect(wave.team, CARD_BY_ID[wave.cardId], wave.x, wave.y);
    }

    // 1. Update bridges rebuild timers
    for (const b of this.bridges) {
      if (b.destroyed) {
        b.rebuildTimer -= FIXED_DT;
        if (b.rebuildTimer <= 0) {
          b.destroyed = false;
          b.hp = b.maxHp;
          b.rebuildTimer = 0;
        }
      }
    }

    // 2. Relay Island capture check
    let playerRelayCount = 0;
    let enemyRelayCount = 0;
    for (const e of this.entities) {
      if (e.hp <= 0 || e.isTower || e.category === 'building') continue;
      if (Math.hypot(e.x - RELAY_X, e.y - RELAY_Y) <= RELAY_RADIUS) {
        if (e.team === 'player') playerRelayCount++;
        else enemyRelayCount++;
      }
    }
    if (playerRelayCount > enemyRelayCount) this.relayOwner = 'player';
    else if (enemyRelayCount > playerRelayCount) this.relayOwner = 'enemy';
    if (this.relayOwner === 'player') this.relayHeldSec += FIXED_DT;

    // 3. Resource & Commander cooldown regeneration
    const eclipseMult = this.isEclipse ? 2.0 : 1.0;
    const pRelayBonus = this.relayOwner === 'player' ? 1.25 : 1.0;
    const eRelayBonus = this.relayOwner === 'enemy' ? 1.25 : 1.0;
    this.playerResource = Math.min(MAX_RESOURCE, this.playerResource + BASE_REGEN_PER_SEC * eclipseMult * pRelayBonus * FIXED_DT);
    this.enemyResource = Math.min(MAX_RESOURCE, this.enemyResource + BASE_REGEN_PER_SEC * eclipseMult * eRelayBonus * FIXED_DT);

    this.playerCommanderCd = Math.max(0, this.playerCommanderCd - FIXED_DT);
    this.enemyCommanderCd = Math.max(0, this.enemyCommanderCd - FIXED_DT);

    // 4. Optional AI decisions
    if (options?.runEnemyAi !== false && this.config.mode !== 'survival') {
      const cmd = evaluateUtilityAi(
        'enemy',
        this.config.aiDifficulty,
        this.enemyResource,
        this.enemyHand,
        this.enemyCommanderCd,
        this.entities,
        this.rng,
        this.aiEnemyBrain,
        FIXED_DT,
        this.bridges,
      );
      if (cmd) this.commandQueue.push(cmd);
    }

    if (options?.runPlayerAi) {
      const cmd = evaluateUtilityAi(
        'player',
        this.config.playerAiDifficulty ?? this.config.aiDifficulty,
        this.playerResource,
        this.playerHand,
        this.playerCommanderCd,
        this.entities,
        this.rng,
        this.aiPlayerBrain,
        FIXED_DT,
        this.bridges,
      );
      if (cmd) this.commandQueue.push(cmd);
    }

    // Survival wave spawner
    if (this.config.mode === 'survival') {
      this.stepSurvivalSpawner();
    }

    // 5. Process queued commands
    while (this.commandQueue.length > 0) {
      const cmd = this.commandQueue.shift()!;
      this.executeCommand(cmd);
    }

    // 6. Step timers & Red Weed auras
    this.stepAurasAndTimers();

    // 7. Step zone effects (Black Smoke, Meteor Pod, Orbital Heat-Pulse)
    this.stepZones();

    // 8. Step movement & combat
    for (let i = 0; i < this.entities.length; i++) {
      const ent = this.entities[i];
      if (ent.hp <= 0) continue;
      const target = acquireTarget(ent, this.entities);
      ent.targetUid = target ? target.uid : 0;
      stepEntityMovement(ent, target, this.entities, this.bridges, FIXED_DT, this.mutator);
      stepEntityCombat(
        ent,
        target,
        {
          entities: this.entities,
          bridges: this.bridges,
          emitVfx: (ev) => this.emitVfx(ev),
          onInfantryKilledNear: (victim) => this.handleHarvesterRefund(victim),
          onEclipseShieldCheck: (targetUnit) => this.getEclipseShieldMultiplier(targetUnit),
          onDamageDealt: (attacker, dmg) => {
            if (attacker.team === 'player' && !attacker.isTower) {
              this.damageByCard[attacker.cardId] = (this.damageByCard[attacker.cardId] ?? 0) + dmg;
            }
          },
        },
        FIXED_DT,
      );
    }

    // 9. Remove dead entities & expire VFX
    this.entities = this.entities.filter((e) => e.hp > 0);
    for (const v of this.vfxEvents) v.ttl -= FIXED_DT;
    this.vfxEvents = this.vfxEvents.filter((v) => v.ttl > 0);

    // 10. Evaluate victory / overtime
    this.checkWinConditions();
  }

  private executeCommand(cmd: SimCommand): void {
    if (cmd.type === 'commander_ability') {
      const cd = cmd.team === 'player' ? this.playerCommanderCd : this.enemyCommanderCd;
      if (cd > 0) return;
      const faction = cmd.team === 'player' ? this.config.playerFaction : this.config.enemyFaction;
      const def = COMMANDERS[faction];
      if (cmd.team === 'player') this.playerCommanderCd = def.cooldownSec;
      else this.enemyCommanderCd = def.cooldownSec;

      if (faction === 'coalition') {
        // Ada Sterling: Aegis Overcharge (+30% fire rate & heal/shield + repair bridges)
        for (const e of this.entities) {
          if (e.team === cmd.team && Math.hypot(e.x - cmd.x, e.y - cmd.y) <= def.radius) {
            e.buffTimer = 5.0;
            e.hp = Math.min(e.maxHp, e.hp + 200);
          }
        }
        for (const b of this.bridges) {
          b.destroyed = false;
          b.hp = b.maxHp;
          b.rebuildTimer = 0;
        }
        this.emitVfx({ kind: 'aegis', x1: cmd.x, y1: cmd.y, x2: cmd.x, y2: cmd.y, team: cmd.team, ttl: 1.0 });
      } else {
        // Xylar-Prime: Orbital Heat-Pulse
        this.zones.push({
          uid: this.nextUid++,
          kind: 'orbital_pulse',
          team: cmd.team,
          x: cmd.x,
          y: cmd.y,
          radius: def.radius,
          damagePerTick: 30,
          timer: 4.0,
          tickTimer: 0,
        });
        this.emitVfx({ kind: 'heat_ray', x1: cmd.x, y1: cmd.y + 4, x2: cmd.x, y2: cmd.y, team: cmd.team, ttl: 1.2 });
      }
      return;
    }

    const card = CARD_BY_ID[cmd.cardId];
    if (!card) return;
    const res = cmd.team === 'player' ? this.playerResource : this.enemyResource;
    if (res < card.cost) return;
    if (!this.isDeployPositionValid(cmd.team, card, cmd.x, cmd.y)) return;

    if (cmd.team === 'player') {
      this.playerResource -= card.cost;
      this.playerUnitsDeployed += card.spawnCount;
      this.playerCardsPlayed++;
      this.damageByCard[card.id] = (this.damageByCard[card.id] ?? 0) + card.cost * 10;
      this.cycleHandCard('player', card.id);
    } else {
      this.enemyResource -= card.cost;
      this.cycleHandCard('enemy', card.id);
    }

    this.spawnCardEffect(cmd.team, card, cmd.x, cmd.y);
  }

  private cycleHandCard(team: TeamId, usedCardId: string): void {
    const hand = team === 'player' ? this.playerHand : this.enemyHand;
    const queue = team === 'player' ? this.playerDeckQueue : this.enemyDeckQueue;
    const idx = hand.indexOf(usedCardId);
    if (idx === -1 || queue.length === 0) return;
    const nextCard = queue.shift()!;
    queue.push(usedCardId);
    hand[idx] = nextCard;
  }

  spawnCardEffect(team: TeamId, card: CardDef, x: number, y: number): void {
    if (card.category === 'strike') {
      if (card.special === 'howitzer_strike') {
        for (const e of this.entities) {
          if (e.team !== team && e.movement !== 'air' && Math.hypot(e.x - x, e.y - y) <= card.splashRadius + e.radius) {
            const mult = e.isTower || e.category === 'building' ? 1.35 : 1.0;
            const dealt = Math.min(e.hp, card.damage * mult);
            e.hp = Math.max(0, e.hp - card.damage * mult);
            if (team === 'player') this.damageByCard[card.id] = (this.damageByCard[card.id] ?? 0) + dealt;
          }
        }
        for (const b of this.bridges) {
          if (Math.hypot(b.x - x, b.y - y) <= card.splashRadius + 1.5) {
            applyDamageToBridge(b, card.damage * 1.2, (ev) => this.emitVfx(ev));
          }
        }
        this.emitVfx({ kind: 'cannon', x1: x, y1: y - 4, x2: x, y2: y, team, ttl: 0.7 });
      } else if (card.special === 'thunder_child') {
        // HMS Thunder Child steams across the Thames, broadsiding units near the river
        for (const e of this.entities) {
          if (e.team !== team && Math.abs(e.y - RIVER_Y_CENTER) <= 5.5) {
            const dealt = Math.min(e.hp, card.damage);
            e.hp = Math.max(0, e.hp - card.damage);
            if (team === 'player') this.damageByCard[card.id] = (this.damageByCard[card.id] ?? 0) + dealt;
          }
        }
        for (const b of this.bridges) {
          applyDamageToBridge(b, 320, (ev) => this.emitVfx(ev));
        }
        this.emitVfx({ kind: 'thunder_child', x1: 1, y1: RIVER_Y_CENTER, x2: ARENA_WIDTH - 1, y2: RIVER_Y_CENTER, team, ttl: 1.5 });
      } else if (card.special === 'black_smoke') {
        this.zones.push({
          uid: this.nextUid++,
          kind: 'black_smoke',
          team,
          x,
          y,
          radius: card.splashRadius,
          damagePerTick: card.damage,
          timer: card.durationSec ?? 5,
          tickTimer: 0,
        });
        this.emitVfx({ kind: 'smoke_puff', x1: x, y1: y, x2: x, y2: y, team, ttl: 1.5 });
      } else if (card.special === 'meteor_drop') {
        for (const e of this.entities) {
          if (e.team !== team && e.movement !== 'air' && Math.hypot(e.x - x, e.y - y) <= card.splashRadius + e.radius) {
            e.hp = Math.max(0, e.hp - card.damage);
          }
        }
        this.zones.push({
          uid: this.nextUid++,
          kind: 'meteor_pod',
          team,
          x,
          y,
          radius: 1.2,
          damagePerTick: 0,
          timer: 2.0,
          tickTimer: 0,
        });
        this.emitVfx({ kind: 'meteor', x1: x, y1: y + 5, x2: x, y2: y, team, ttl: 1.2 });
      }
      return;
    }

    const count = card.spawnCount;
    for (let i = 0; i < count; i++) {
      const angle = (i / Math.max(1, count)) * Math.PI * 2;
      const offset = count > 1 ? 0.65 : 0;
      const pos = clampArena(x + Math.cos(angle) * offset, y + Math.sin(angle) * offset);
      this.entities.push({
        uid: this.nextUid++,
        cardId: card.id,
        meshKey: card.meshKey,
        team,
        faction: card.faction,
        category: card.category,
        movement: card.movement,
        targets: card.targets,
        x: pos.x,
        y: pos.y,
        vx: 0,
        vy: 0,
        facing: team === 'player' ? Math.PI * 0.5 : -Math.PI * 0.5,
        hp: card.hp,
        maxHp: card.hp,
        damage: card.damage,
        attackInterval: card.attackInterval,
        attackCooldown: 0.2,
        range: card.range,
        speed: card.speed,
        splashRadius: card.splashRadius,
        radius: card.radius,
        special: card.special,
        lifeTimer: card.durationSec,
        stunTimer: 0,
        buffTimer: 0,
        slowTimer: 0,
        sprintTimer: 0,
        chargeReady: false,
        prismTargetUid: 0,
        prismStacks: 0,
        harvesterKills: 0,
        inRiver: false,
        targetUid: 0,
      });
    }
  }

  private stepAurasAndTimers(): void {
    const redWeeds = this.entities.filter((e) => e.special === 'red_weed' && e.hp > 0);
    for (const e of this.entities) {
      e.stunTimer = Math.max(0, e.stunTimer - FIXED_DT);
      e.buffTimer = Math.max(0, e.buffTimer - FIXED_DT);
      e.slowTimer = Math.max(0, e.slowTimer - FIXED_DT);
      if (e.lifeTimer !== undefined) {
        e.lifeTimer -= FIXED_DT;
        if (e.lifeTimer <= 0) e.hp = 0;
      }
    }
    for (const rw of redWeeds) {
      for (const e of this.entities) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - rw.x, e.y - rw.y) <= rw.range) {
          if (e.team !== rw.team && e.movement !== 'air' && !e.isTower) {
            e.slowTimer = Math.max(e.slowTimer, 0.25);
          } else if (e.team === rw.team && e.movement === 'walker') {
            e.hp = Math.min(e.maxHp, e.hp + 18 * FIXED_DT);
          }
        }
      }
    }
  }

  private stepZones(): void {
    for (const z of this.zones) {
      z.timer -= FIXED_DT;
      z.tickTimer -= FIXED_DT;
      if (z.kind === 'black_smoke' || z.kind === 'orbital_pulse') {
        if (z.tickTimer <= 0) {
          z.tickTimer = 0.5;
          for (const e of this.entities) {
            if (e.team === z.team || e.hp <= 0) continue;
            if (z.kind === 'black_smoke' && (e.isTower || e.category === 'building')) continue;
            if (Math.hypot(e.x - z.x, e.y - z.y) <= z.radius + e.radius) {
              e.hp = Math.max(0, e.hp - z.damagePerTick);
            }
          }
        }
      } else if (z.kind === 'meteor_pod' && z.timer <= 0 && !z.resolved) {
        z.resolved = true;
        const miteCard = CARD_BY_ID['probe_mites'];
        const skimmerCard = CARD_BY_ID['plasma_skimmer'];
        if (miteCard) this.spawnCardEffect(z.team, { ...miteCard, spawnCount: 2 }, z.x - 0.5, z.y);
        if (skimmerCard) this.spawnCardEffect(z.team, skimmerCard, z.x + 0.5, z.y);
      }
    }
    this.zones = this.zones.filter((z) => z.timer > 0);
  }

  private stepSurvivalSpawner(): void {
    this.survivalTimer -= FIXED_DT;
    if (this.survivalTimer > 0) return;
    this.survivalWave++;
    this.survivalTimer = Math.max(6.5, 13.0 - this.survivalWave * 0.45);
    const wavePool = ['probe_mites', 'scout_tristrider', 'plasma_skimmer', 'harvester_walker', 'apex_tripod'];
    const pickCount = Math.min(3, 1 + Math.floor(this.survivalWave / 3));
    for (let i = 0; i < pickCount; i++) {
      const id = wavePool[Math.min(wavePool.length - 1, this.rng.int(0, Math.min(wavePool.length - 1, Math.floor(this.survivalWave / 2))))];
      const card = CARD_BY_ID[id];
      if (card) {
        const x = this.rng.next() < 0.5 ? BRIDGE_LEFT_X : BRIDGE_RIGHT_X;
        this.spawnCardEffect('enemy', card, x, 24.5);
      }
    }
  }

  private handleHarvesterRefund(victim: SimEntity): void {
    for (const e of this.entities) {
      if (e.special === 'harvester_refund' && e.team !== victim.team && e.hp > 0) {
        if (Math.hypot(e.x - victim.x, e.y - victim.y) <= 4.0) {
          e.harvesterKills++;
          if (e.harvesterKills >= 3) {
            e.harvesterKills = 0;
            if (e.team === 'player') this.playerResource = Math.min(MAX_RESOURCE, this.playerResource + 1);
            else this.enemyResource = Math.min(MAX_RESOURCE, this.enemyResource + 1);
          }
        }
      }
    }
  }

  private getEclipseShieldMultiplier(target: SimEntity): number {
    if (target.movement !== 'walker') return 1.0;
    for (const e of this.entities) {
      if (e.special === 'eclipse_shield' && e.team === target.team && e.hp > 0) {
        if (Math.hypot(e.x - target.x, e.y - target.y) <= 4.5) return 0.75;
      }
    }
    return 1.0;
  }

  private emitVfx(ev: Omit<SimVfxEvent, 'uid'>): void {
    this.vfxEvents.push({ ...ev, uid: this.nextUid++ });
  }

  getCrowns(team: TeamId): number {
    const opp: TeamId = team === 'player' ? 'enemy' : 'player';
    const oppCitadel = this.entities.find((e) => e.team === opp && e.towerRole === 'citadel');
    if (!oppCitadel || oppCitadel.hp <= 0) return 3;
    let destroyedBastions = 0;
    if (!this.entities.some((e) => e.team === opp && e.towerRole === 'bastion_left' && e.hp > 0)) destroyedBastions++;
    if (!this.entities.some((e) => e.team === opp && e.towerRole === 'bastion_right' && e.hp > 0)) destroyedBastions++;
    return destroyedBastions;
  }

  private checkWinConditions(): void {
    const pCitadel = this.entities.find((e) => e.team === 'player' && e.towerRole === 'citadel');
    const eCitadel = this.entities.find((e) => e.team === 'enemy' && e.towerRole === 'citadel');

    if (!eCitadel || eCitadel.hp <= 0) {
      this.finishMatch('player');
      return;
    }
    if (!pCitadel || pCitadel.hp <= 0) {
      this.finishMatch('enemy');
      return;
    }

    const pCrowns = this.getCrowns('player');
    const eCrowns = this.getCrowns('enemy');

    if (this.objective.kind === 'hold') {
      if (eCrowns >= 2) this.finishMatch('enemy');
      else if (this.elapsedSec >= this.objective.seconds) this.finishMatch('player');
      return;
    }
    if (this.objective.kind === 'relay' && this.relayHeldSec >= this.objective.seconds) {
      this.finishMatch('player');
      return;
    }

    if (this.config.mode !== 'survival') {
      if (this.elapsedSec >= MATCH_REGULATION_SEC && pCrowns !== eCrowns) {
        this.finishMatch(pCrowns > eCrowns ? 'player' : 'enemy');
        return;
      }
      if (this.elapsedSec >= SUDDEN_DEATH_END_SEC) {
        if (pCrowns !== eCrowns) {
          this.finishMatch(pCrowns > eCrowns ? 'player' : 'enemy');
        } else {
          const pLowest = Math.min(...this.entities.filter((e) => e.team === 'player' && e.isTower).map((e) => e.hp / e.maxHp));
          const eLowest = Math.min(...this.entities.filter((e) => e.team === 'enemy' && e.isTower).map((e) => e.hp / e.maxHp));
          this.finishMatch(pLowest > eLowest ? 'player' : eLowest > pLowest ? 'enemy' : 'draw');
        }
      }
    }
  }

  private finishMatch(winner: TeamId | 'draw'): void {
    this.finished = true;
    const playerCrowns = this.getCrowns('player');
    const enemyCrowns = this.getCrowns('enemy');
    // Sieges reward towers taken; the other objectives reward keeping your own Bastions
    const merit =
      this.objective.kind === 'siege' || playerCrowns === 3 ? playerCrowns + (enemyCrowns === 0 ? 1 : 0) : 3 - enemyCrowns;
    const stars = winner === 'player' ? Math.max(1, Math.min(3, merit)) : 0;

    let mvpCardId = this.config.playerDeck[0] ?? 'rifle_fusiliers';
    let bestDmg = -1;
    for (const [id, score] of Object.entries(this.damageByCard)) {
      if (score > bestDmg) {
        bestDmg = score;
        mvpCardId = id;
      }
    }

    this.result = {
      winner,
      playerCrowns,
      enemyCrowns,
      stars,
      durationSec: Math.round(this.elapsedSec),
      unitsDeployed: this.playerUnitsDeployed,
      mvpCardId,
      survivalWave: this.survivalWave,
    };
  }

  /** Deterministic state digest for unit tests */
  getStateDigest(): string {
    const ents = this.entities
      .map((e) => `${e.uid}:${e.x.toFixed(2)},${e.y.toFixed(2)},${e.hp.toFixed(1)}`)
      .join('|');
    return `${this.tick}#${this.playerResource.toFixed(2)}#${this.enemyResource.toFixed(2)}#${ents}`;
  }
}
