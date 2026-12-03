import { ARMOR_MATRIX, COVER_MODIFIERS } from '../data/armorMatrix';
import { BUILDINGS, FACTIONS, UNITS } from '../data/factions';
import type {
  AIDifficulty,
  BiomeMapDef,
  CoverType,
  FactionId,
  MatchMode,
  Stance,
  VictoryCondition,
  WeaponType,
  WeaponUpgradeId,
} from '../data/types';

export const SIM_HZ = 20;
export const SIM_DT = 1 / SIM_HZ;
export const FOG_RES = 48;

export interface PlayerConfig {
  id: number;
  teamId?: number;
  faction: FactionId;
  isAI: boolean;
  aiDifficulty?: AIDifficulty;
  wargearBonuses?: { hp: number; damage: number; speed: number };
  honorGuardUnitIds?: string[];
}

export interface PlayerState {
  id: number;
  teamId: number;
  faction: FactionId;
  isAI: boolean;
  aiDifficulty: AIDifficulty;
  req: number;
  pwr: number;
  soul: number;
  faith: number;
  techTier: 1 | 2 | 3;
  popUsed: number;
  popCap: number;
  hasRelic: boolean;
  dropCooldown: number;
  heroAbilityCooldown: number;
  wargearBonuses: { hp: number; damage: number; speed: number };
  kills: number;
  losses: number;
  syncKills: number;
  pointsCaptured: number;
}

export interface UnitMember {
  id: number;
  hp: number;
  maxHp: number;
  x: number;
  z: number;
  yaw: number;
  cooldown: number;
  anim: 'Idle' | 'Run' | 'Shoot_Stand' | 'Shoot_Cover' | 'Melee_A' | 'Capture' | 'Suppressed' | 'Death_Fwd';
  syncKillTimer: number;
  isAttachedHero?: boolean;
}

export type SquadOrder =
  | { kind: 'idle' }
  | { kind: 'move'; x: number; z: number; attackMove: boolean }
  | { kind: 'attack'; targetId: number }
  | { kind: 'capture'; pointId: number }
  | { kind: 'retreat'; x: number; z: number };

export interface SquadState {
  id: number;
  playerId: number;
  templateId: string;
  members: UnitMember[];
  x: number;
  z: number;
  morale: number;
  maxMorale: number;
  broken: boolean;
  stance: Stance;
  cover: CoverType;
  weaponUpgrade: WeaponUpgradeId;
  autoReinforce: boolean;
  autoCover: boolean;
  hasAttachedHero: boolean;
  reinforceTimer: number;
  order: SquadOrder;
}

export interface BuildingState {
  id: number;
  playerId: number;
  templateId: string;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  buildProgress: number;
  queue: { unitId: string; remaining: number; total: number }[];
  cooldown: number;
}

export interface StrategicPointState {
  id: number;
  x: number;
  z: number;
  isCritical: boolean;
  isRelic: boolean;
  ownerId: number | null;
  capturerId: number | null;
  progress: number;
  hasListeningPost: boolean;
  turretTier: 0 | 1 | 2;
  turretCooldown: number;
}

export interface WreckageState {
  id: number;
  x: number;
  z: number;
  ttl: number;
}

export interface SimEvent {
  type:
    | 'shot'
    | 'explosion'
    | 'sync_kill'
    | 'capture'
    | 'drop_pod'
    | 'morale_break'
    | 'death'
    | 'reanimate'
    | 'hero_ability'
    | 'wave';
  x: number;
  y: number;
  z: number;
  tx?: number;
  ty?: number;
  tz?: number;
  playerId?: number;
  weaponType?: WeaponType;
  attackerId?: number;
  victimId?: number;
}

export class SimWorld {
  readonly map: BiomeMapDef;
  readonly victoryCondition: VictoryCondition;
  readonly mode: MatchMode;
  readonly players: PlayerState[] = [];
  readonly squads: SquadState[] = [];
  readonly buildings: BuildingState[] = [];
  readonly points: StrategicPointState[] = [];
  readonly wreckages: WreckageState[] = [];
  readonly events: SimEvent[] = [];
  readonly fogByPlayer = new Map<number, Uint8Array>();

  tickCount = 0;
  elapsed = 0;
  winnerId: number | null = null;
  winnerTeamId: number | null = null;
  takeHoldLeader: number | null = null;
  takeHoldTimer = 0;
  lastStandWave = 0;
  private lastStandTimer = 6;

  private rngState: number;
  private nextId = 1;

  constructor(
    map: BiomeMapDef,
    configs: PlayerConfig[],
    seed = 1337,
    victory: VictoryCondition = 'take_hold',
    mode: MatchMode = 'skirmish',
  ) {
    this.map = map;
    this.victoryCondition = victory;
    this.mode = mode;
    this.rngState = seed >>> 0 || 1;

    map.strategicPoints.forEach((pt, idx) => {
      this.points.push({
        id: idx + 1,
        x: pt.x,
        z: pt.z,
        isCritical: Boolean(pt.isCritical),
        isRelic: Boolean(pt.isRelic),
        ownerId: null,
        capturerId: null,
        progress: 0,
        hasListeningPost: false,
        turretTier: 0,
        turretCooldown: 0,
      });
    });

    configs.forEach((cfg, idx) => {
      const spawn = map.spawns[idx % map.spawns.length];
      const fMeta = FACTIONS[cfg.faction];
      const p: PlayerState = {
        id: cfg.id,
        teamId: cfg.teamId ?? cfg.id,
        faction: cfg.faction,
        isAI: cfg.isAI,
        aiDifficulty: cfg.aiDifficulty ?? 'veteran',
        req: mode === 'last_stand' && !cfg.isAI ? 420 : 280,
        pwr: mode === 'last_stand' && !cfg.isAI ? 180 : 110,
        soul: 0,
        faith: 20,
        techTier: mode === 'last_stand' && !cfg.isAI ? 2 : 1,
        popUsed: 0,
        popCap: mode === 'last_stand' ? 30 : 24,
        hasRelic: false,
        dropCooldown: 10,
        heroAbilityCooldown: 8,
        wargearBonuses: cfg.wargearBonuses ?? { hp: 0, damage: 0, speed: 0 },
        kills: 0,
        losses: 0,
        syncKills: 0,
        pointsCaptured: 0,
      };
      this.players.push(p);
      this.fogByPlayer.set(p.id, new Uint8Array(FOG_RES * FOG_RES));

      // Spawn HQ (in Last Stand, only player 1 gets a central citadel)
      if (mode !== 'last_stand' || !cfg.isAI) {
        const hqId = fMeta.buildingIds[0];
        const hqTpl = BUILDINGS[hqId];
        const hx = mode === 'last_stand' ? 0 : spawn.x;
        const hz = mode === 'last_stand' ? 0 : spawn.z;
        this.buildings.push({
          id: this.allocId(),
          playerId: p.id,
          templateId: hqId,
          x: hx,
          z: hz,
          hp: hqTpl.maxHp,
          maxHp: hqTpl.maxHp,
          buildProgress: 1,
          queue: [],
          cooldown: 0,
        });

        this.spawnSquad(p.id, fMeta.unitIds[0], hx + (hx <= 0 ? 4.5 : -4.5), hz);
        if (mode === 'last_stand') {
          // Hero + Elite Assault squad
          this.spawnSquad(p.id, fMeta.unitIds[2], hx - 4, hz + 3);
          this.spawnSquad(p.id, fMeta.unitIds[1], hx + 4, hz - 3);
        }
      }

      if (cfg.honorGuardUnitIds) {
        cfg.honorGuardUnitIds.forEach((uid, i) => {
          this.spawnSquad(p.id, uid, spawn.x + (spawn.x < 0 ? 6 : -6), spawn.z + (i - 0.5) * 3.5);
        });
      }
    });

    this.recomputePop();
    this.updateFogOfWar();
  }

  rand(): number {
    let t = (this.rngState += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  private allocId(): number {
    return this.nextId++;
  }

  getPlayer(id: number): PlayerState {
    const p = this.players.find((pl) => pl.id === id);
    if (!p) throw new Error(`Unknown player ${id}`);
    return p;
  }

  areAllies(p1: number, p2: number): boolean {
    return this.getPlayer(p1).teamId === this.getPlayer(p2).teamId;
  }

  getHeightAt(x: number, z: number): number {
    let h = Math.sin(x * 0.14) * Math.cos(z * 0.14) * 0.18;
    if (this.map.elevationHills) {
      for (const hill of this.map.elevationHills) {
        const d = Math.hypot(x - hill.x, z - hill.z);
        if (d < hill.radius) {
          const t = 1 - d / hill.radius;
          h += hill.height * t * t;
        }
      }
    }
    return h;
  }

  isVisibleTo(playerId: number, x: number, z: number): boolean {
    const fog = this.fogByPlayer.get(playerId);
    if (!fog) return true;
    const gx = Math.max(0, Math.min(FOG_RES - 1, Math.floor(((x / this.map.width) + 0.5) * FOG_RES)));
    const gz = Math.max(0, Math.min(FOG_RES - 1, Math.floor(((z / this.map.height) + 0.5) * FOG_RES)));
    return fog[gz * FOG_RES + gx] === 2;
  }

  spawnSquad(playerId: number, templateId: string, x: number, z: number): SquadState {
    const tpl = UNITS[templateId];
    const p = this.getPlayer(playerId);
    const hpBonus = tpl.isHero ? p.wargearBonuses.hp : 0;
    const maxHp = tpl.maxHp + hpBonus;
    const members: UnitMember[] = [];
    for (let i = 0; i < tpl.squadSize; i++) {
      const ang = (i / Math.max(1, tpl.squadSize)) * Math.PI * 2;
      const off = tpl.squadSize > 1 ? 0.9 : 0;
      members.push({
        id: this.allocId(),
        hp: maxHp,
        maxHp,
        x: x + Math.cos(ang) * off,
        z: z + Math.sin(ang) * off,
        yaw: 0,
        cooldown: 0,
        anim: 'Idle',
        syncKillTimer: 0,
      });
    }
    const sq: SquadState = {
      id: this.allocId(),
      playerId,
      templateId,
      members,
      x,
      z,
      morale: tpl.maxMorale,
      maxMorale: tpl.maxMorale,
      broken: false,
      stance: 'ranged',
      cover: 'none',
      weaponUpgrade: 'none',
      autoReinforce: false,
      autoCover: true,
      hasAttachedHero: false,
      reinforceTimer: 0,
      order: { kind: 'idle' },
    };
    this.squads.push(sq);
    this.recomputePop();
    return sq;
  }

  // --- PLAYER COMMANDS ---

  moveSquads(playerId: number, squadIds: number[], x: number, z: number, attackMove = false): void {
    const halfW = this.map.width * 0.46;
    const halfH = this.map.height * 0.46;
    const cx = Math.max(-halfW, Math.min(halfW, x));
    const cz = Math.max(-halfH, Math.min(halfH, z));
    squadIds.forEach((sid, idx) => {
      const sq = this.squads.find((s) => s.id === sid && s.playerId === playerId);
      if (!sq) return;
      const spread = squadIds.length > 1 ? 2.4 : 0;
      const ang = (idx / Math.max(1, squadIds.length)) * Math.PI * 2;
      sq.order = {
        kind: 'move',
        x: cx + Math.cos(ang) * spread,
        z: cz + Math.sin(ang) * spread,
        attackMove,
      };
    });
  }

  attackTarget(playerId: number, squadIds: number[], targetId: number): void {
    for (const sid of squadIds) {
      const sq = this.squads.find((s) => s.id === sid && s.playerId === playerId);
      if (sq) sq.order = { kind: 'attack', targetId };
    }
  }

  capturePoint(playerId: number, squadIds: number[], pointId: number): void {
    for (const sid of squadIds) {
      const sq = this.squads.find((s) => s.id === sid && s.playerId === playerId);
      if (sq && UNITS[sq.templateId].canCapture) {
        sq.order = { kind: 'capture', pointId };
      }
    }
  }

  retreatSquads(playerId: number, squadIds: number[]): void {
    const hq = this.buildings.find((b) => b.playerId === playerId && BUILDINGS[b.templateId].role === 'hq');
    const rx = hq ? hq.x : 0;
    const rz = hq ? hq.z : 0;
    for (const sid of squadIds) {
      const sq = this.squads.find((s) => s.id === sid && s.playerId === playerId);
      if (sq) sq.order = { kind: 'retreat', x: rx, z: rz };
    }
  }

  setStance(playerId: number, squadIds: number[], stance: Stance): void {
    for (const sid of squadIds) {
      const sq = this.squads.find((s) => s.id === sid && s.playerId === playerId);
      if (sq) sq.stance = stance;
    }
  }

  reinforceSquad(playerId: number, squadId: number): boolean {
    const p = this.getPlayer(playerId);
    const sq = this.squads.find((s) => s.id === squadId && s.playerId === playerId);
    if (!sq) return false;
    const tpl = UNITS[sq.templateId];
    const normalCount = sq.members.filter((m) => !m.isAttachedHero).length;
    if (normalCount >= tpl.maxSquadSize || tpl.reinforceReq <= 0) return false;
    if (p.req < tpl.reinforceReq || sq.reinforceTimer > 0) return false;
    p.req -= tpl.reinforceReq;
    sq.reinforceTimer = tpl.reinforceTime;
    return true;
  }

  toggleAutoReinforce(playerId: number, squadId: number): void {
    const sq = this.squads.find((s) => s.id === squadId && s.playerId === playerId);
    if (sq) sq.autoReinforce = !sq.autoReinforce;
  }

  toggleAutoCover(playerId: number, squadId: number): void {
    const sq = this.squads.find((s) => s.id === squadId && s.playerId === playerId);
    if (sq) sq.autoCover = !sq.autoCover;
  }

  attachHeroToSquad(playerId: number, heroSquadId: number, targetSquadId: number): boolean {
    const heroSq = this.squads.find((s) => s.id === heroSquadId && s.playerId === playerId && UNITS[s.templateId].isHero);
    const targetSq = this.squads.find((s) => s.id === targetSquadId && s.playerId === playerId && !UNITS[s.templateId].isHero && !UNITS[s.templateId].isVehicle);
    if (!heroSq || !targetSq || targetSq.hasAttachedHero || heroSq.members.length === 0) return false;
    const heroMember = heroSq.members[0];
    heroMember.isAttachedHero = true;
    targetSq.members.push(heroMember);
    targetSq.hasAttachedHero = true;
    targetSq.maxMorale = Math.round(targetSq.maxMorale * 1.4);
    targetSq.morale = targetSq.maxMorale;
    const idx = this.squads.indexOf(heroSq);
    if (idx >= 0) this.squads.splice(idx, 1);
    return true;
  }

  upgradeSquadWeapon(playerId: number, squadId: number, upgrade: WeaponUpgradeId): boolean {
    const p = this.getPlayer(playerId);
    const sq = this.squads.find((s) => s.id === squadId && s.playerId === playerId);
    if (!sq || upgrade === 'none' || sq.weaponUpgrade !== 'none') return false;
    const tpl = UNITS[sq.templateId];
    if (!tpl.upgradeOptions?.includes(upgrade)) return false;
    if (p.req < 45 || p.pwr < 25) return false;
    p.req -= 45;
    p.pwr -= 25;
    sq.weaponUpgrade = upgrade;
    return true;
  }

  trainUnit(playerId: number, buildingId: number, unitId: string): boolean {
    const p = this.getPlayer(playerId);
    const b = this.buildings.find((bd) => bd.id === buildingId && bd.playerId === playerId && bd.buildProgress >= 1);
    const tpl = UNITS[unitId];
    if (!b || !tpl) return false;
    const btpl = BUILDINGS[b.templateId];
    if (!btpl.produces?.includes(unitId)) return false;
    if (p.techTier < tpl.tierRequired) return false;
    if (tpl.relicRequired && !p.hasRelic) return false;
    if (tpl.isHero && this.squads.some((s) => s.playerId === playerId && (UNITS[s.templateId].isHero || s.hasAttachedHero))) return false;
    if (p.popUsed + tpl.populationCap > p.popCap) return false;
    if (p.req < tpl.reqCost || p.pwr < tpl.pwrCost) return false;
    if (b.queue.length >= 4) return false;

    p.req -= tpl.reqCost;
    p.pwr -= tpl.pwrCost;
    b.queue.push({ unitId, remaining: tpl.buildTime, total: tpl.buildTime });
    this.recomputePop();
    return true;
  }

  buildStructure(playerId: number, templateId: string, x: number, z: number): boolean {
    const p = this.getPlayer(playerId);
    const btpl = BUILDINGS[templateId];
    if (!btpl || btpl.faction !== p.faction || btpl.role === 'hq') return false;
    if (p.techTier < btpl.tierRequired) return false;
    if (p.req < btpl.reqCost || p.pwr < btpl.pwrCost) return false;

    for (const other of this.buildings) {
      if (Math.hypot(other.x - x, other.z - z) < btpl.radius + BUILDINGS[other.templateId].radius + 1.2) {
        return false;
      }
    }

    p.req -= btpl.reqCost;
    p.pwr -= btpl.pwrCost;
    this.buildings.push({
      id: this.allocId(),
      playerId,
      templateId,
      x,
      z,
      hp: Math.round(btpl.maxHp * 0.35),
      maxHp: btpl.maxHp,
      buildProgress: 0.05,
      queue: [],
      cooldown: 0,
    });
    return true;
  }

  upgradeTechTier(playerId: number): boolean {
    const p = this.getPlayer(playerId);
    if (p.techTier >= 3) return false;
    const reqCost = p.techTier === 1 ? 180 : 280;
    const pwrCost = p.techTier === 1 ? 90 : 160;
    if (p.req < reqCost || p.pwr < pwrCost) return false;
    p.req -= reqCost;
    p.pwr -= pwrCost;
    p.techTier = (p.techTier + 1) as 2 | 3;
    return true;
  }

  upgradeListeningPost(playerId: number, pointId: number): boolean {
    const p = this.getPlayer(playerId);
    const pt = this.points.find((sp) => sp.id === pointId && sp.ownerId === playerId);
    if (!pt) return false;
    if (!pt.hasListeningPost) {
      if (p.req < 90) return false;
      p.req -= 90;
      pt.hasListeningPost = true;
      pt.turretTier = 1;
      return true;
    }
    if (pt.turretTier === 1 && p.req >= 110 && p.pwr >= 50) {
      p.req -= 110;
      p.pwr -= 50;
      pt.turretTier = 2;
      return true;
    }
    return false;
  }

  triggerDropAbility(playerId: number, x: number, z: number): boolean {
    const p = this.getPlayer(playerId);
    if (p.dropCooldown > 0 || p.req < 140) return false;
    if (p.faction === 'void_choir' && p.soul < 30) return false;
    if (p.faction === 'seraphim' && p.faith < 25) return false;
    p.req -= 140;
    if (p.faction === 'void_choir') p.soul -= 30;
    if (p.faction === 'seraphim') p.faith -= 25;
    p.dropCooldown = 45;

    const fMeta = FACTIONS[p.faction];
    this.spawnSquad(playerId, fMeta.unitIds[1], x, z);
    this.events.push({ type: 'drop_pod', x, y: 0, z, playerId });
    return true;
  }

  triggerHeroAbility(playerId: number, x: number, z: number): boolean {
    const p = this.getPlayer(playerId);
    if (p.heroAbilityCooldown > 0) return false;
    const heroSq = this.squads.find((s) => s.playerId === playerId && (UNITS[s.templateId].isHero || s.hasAttachedHero));
    if (!heroSq) return false;

    const ab = FACTIONS[p.faction].heroAbility;
    p.heroAbilityCooldown = ab.cooldown;
    this.events.push({ type: 'hero_ability', x, y: 1, z, playerId });

    // Apply AoE heal/rally to allies or AoE blast to enemies
    for (const sq of this.squads) {
      const d = Math.hypot(sq.x - x, sq.z - z);
      if (d > ab.radius) continue;
      if (this.areAllies(playerId, sq.playerId)) {
        sq.morale = sq.maxMorale;
        sq.broken = false;
        for (const m of sq.members) {
          m.hp = Math.min(m.maxHp, m.hp + 95);
        }
      } else {
        sq.morale = Math.max(0, sq.morale - 65);
        if (sq.maxMorale > 0 && sq.morale <= 0) sq.broken = true;
        for (const m of sq.members) {
          m.hp -= 115;
        }
      }
    }
    return true;
  }

  // --- STEP SIMULATION (20Hz) ---

  step(): void {
    if (this.winnerId !== null) return;
    this.events.length = 0;
    this.tickCount++;
    this.elapsed += SIM_DT;

    this.stepEconomyAndProduction();
    if (this.mode === 'last_stand') this.stepLastStandWaves();
    this.stepSquads();
    this.stepWreckages();
    this.stepBuildingsAndPosts();
    this.stepCapturePoints();
    if (this.tickCount % 4 === 0) this.updateFogOfWar();
    this.checkVictory();
  }

  private stepLastStandWaves(): void {
    this.lastStandTimer -= SIM_DT;
    if (this.lastStandTimer > 0) return;
    this.lastStandWave++;
    this.lastStandTimer = 26;

    const aiPlayer = this.players.find((p) => p.isAI);
    if (!aiPlayer) return;
    const p1 = this.players.find((p) => !p.isAI);
    if (p1 && this.lastStandWave > 1) {
      p1.req += 135;
      p1.pwr += 70;
    }

    const fMeta = FACTIONS[aiPlayer.faction];
    const count = Math.min(4, 1 + Math.floor(this.lastStandWave / 2));
    for (let i = 0; i < count; i++) {
      const sp = this.map.spawns[(i + 1) % this.map.spawns.length];
      const uid =
        this.lastStandWave >= 5 && i === 0
          ? fMeta.unitIds[5] ?? fMeta.unitIds[3]
          : this.lastStandWave >= 3 && i === 0
            ? fMeta.unitIds[3]
            : fMeta.unitIds[i % 2];
      const sq = this.spawnSquad(aiPlayer.id, uid, sp.x, sp.z);
      this.moveSquads(aiPlayer.id, [sq.id], 0, 0, true);
    }
    this.events.push({ type: 'wave', x: 0, y: 2, z: 0, playerId: aiPlayer.id });
  }

  private stepWreckages(): void {
    for (let i = this.wreckages.length - 1; i >= 0; i--) {
      this.wreckages[i].ttl -= SIM_DT;
      if (this.wreckages[i].ttl <= 0) {
        this.wreckages.splice(i, 1);
      }
    }
  }

  private updateFogOfWar(): void {
    for (const p of this.players) {
      const fog = this.fogByPlayer.get(p.id);
      if (!fog) continue;
      for (let i = 0; i < fog.length; i++) {
        if (fog[i] === 2) fog[i] = 1;
      }
      const reveal = (wx: number, wz: number, range: number) => {
        const cx = ((wx / this.map.width) + 0.5) * FOG_RES;
        const cz = ((wz / this.map.height) + 0.5) * FOG_RES;
        const rCells = (range / this.map.width) * FOG_RES;
        const minX = Math.max(0, Math.floor(cx - rCells));
        const maxX = Math.min(FOG_RES - 1, Math.ceil(cx + rCells));
        const minZ = Math.max(0, Math.floor(cz - rCells));
        const maxZ = Math.min(FOG_RES - 1, Math.ceil(cz + rCells));
        const r2 = rCells * rCells;
        for (let gz = minZ; gz <= maxZ; gz++) {
          for (let gx = minX; gx <= maxX; gx++) {
            if ((gx - cx) * (gx - cx) + (gz - cz) * (gz - cz) <= r2) {
              fog[gz * FOG_RES + gx] = 2;
            }
          }
        }
      };

      for (const s of this.squads) {
        if (this.areAllies(p.id, s.playerId)) reveal(s.x, s.z, UNITS[s.templateId].sightRange);
      }
      for (const b of this.buildings) {
        if (this.areAllies(p.id, b.playerId)) reveal(b.x, b.z, BUILDINGS[b.templateId].sightRange);
      }
      for (const pt of this.points) {
        if (pt.ownerId !== null && this.areAllies(p.id, pt.ownerId)) reveal(pt.x, pt.z, 11);
      }
    }
  }

  private recomputePop(): void {
    for (const p of this.players) {
      let used = 0;
      for (const s of this.squads) {
        if (s.playerId === p.id) used += UNITS[s.templateId].populationCap;
      }
      for (const b of this.buildings) {
        if (b.playerId === p.id) {
          for (const q of b.queue) used += UNITS[q.unitId].populationCap;
        }
      }
      p.popUsed = used;
      p.hasRelic = this.points.some((pt) => pt.isRelic && pt.ownerId !== null && this.areAllies(p.id, pt.ownerId));
    }
  }

  private stepEconomyAndProduction(): void {
    for (const p of this.players) {
      if (p.dropCooldown > 0) p.dropCooldown = Math.max(0, p.dropCooldown - SIM_DT);
      if (p.heroAbilityCooldown > 0) p.heroAbilityCooldown = Math.max(0, p.heroAbilityCooldown - SIM_DT);

      let reqRate = 6.5;
      let pwrRate = 2.5;
      for (const pt of this.points) {
        if (pt.ownerId === p.id) {
          reqRate += pt.hasListeningPost ? 6.0 : 3.5;
          if (pt.isRelic) pwrRate += 3.0;
        }
      }
      for (const b of this.buildings) {
        if (b.playerId === p.id && b.buildProgress >= 1) {
          const bt = BUILDINGS[b.templateId];
          if (bt.powerIncome) pwrRate += bt.powerIncome;
        }
      }
      if (p.faction === 'seraphim') {
        p.faith = Math.min(100, p.faith + 1.8 * SIM_DT);
      }
      const aiBonus = p.isAI && p.aiDifficulty === 'aether_lord' ? 1.25 : 1.0;
      p.req += reqRate * aiBonus * SIM_DT;
      p.pwr += pwrRate * aiBonus * SIM_DT;
    }

    for (const b of this.buildings) {
      if (b.buildProgress < 1) {
        const bt = BUILDINGS[b.templateId];
        const inc = SIM_DT / Math.max(1, bt.buildTime);
        b.buildProgress = Math.min(1, b.buildProgress + inc);
        b.hp = Math.min(b.maxHp, b.hp + bt.maxHp * inc * 0.65);
        continue;
      }
      if (b.queue.length > 0) {
        b.queue[0].remaining -= SIM_DT;
        if (b.queue[0].remaining <= 0) {
          const item = b.queue.shift()!;
          const p = this.getPlayer(b.playerId);
          const dir = b.x < 0 ? 1 : -1;
          this.spawnSquad(p.id, item.unitId, b.x + dir * 3.4, b.z + (this.rand() - 0.5) * 2.5);
        }
      }
    }
  }

  private getCoverAt(x: number, z: number): CoverType {
    for (const cz of this.map.coverZones) {
      if (Math.hypot(x - cz.x, z - cz.z) <= cz.radius) return cz.type;
    }
    return 'none';
  }

  private findNearbyCover(x: number, z: number, maxDist: number): { x: number; z: number } | null {
    let best: { x: number; z: number } | null = null;
    let bestScore = -1;
    for (const cz of this.map.coverZones) {
      if (cz.type !== 'heavy' && cz.type !== 'light') continue;
      const d = Math.hypot(cz.x - x, cz.z - z);
      if (d <= maxDist + cz.radius) {
        const score = (cz.type === 'heavy' ? 20 : 10) - d;
        if (score > bestScore) {
          bestScore = score;
          best = { x: cz.x, z: cz.z };
        }
      }
    }
    return best;
  }

  private stepSquads(): void {
    for (let i = this.squads.length - 1; i >= 0; i--) {
      const sq = this.squads[i];
      sq.members = sq.members.filter((m) => m.hp > 0);
      if (sq.members.length === 0) {
        this.squads.splice(i, 1);
        this.recomputePop();
        continue;
      }

      const tpl = UNITS[sq.templateId];
      const p = this.getPlayer(sq.playerId);

      let cx = 0;
      let cz = 0;
      for (const m of sq.members) {
        cx += m.x;
        cz += m.z;
      }
      sq.x = cx / sq.members.length;
      sq.z = cz / sq.members.length;
      sq.cover = tpl.domain === 'ground' ? this.getCoverAt(sq.x, sq.z) : 'none';

      // Scrap-Horde harvests nearby vehicle wreckage
      if (p.faction === 'scrap_horde') {
        for (let w = this.wreckages.length - 1; w >= 0; w--) {
          if (Math.hypot(this.wreckages[w].x - sq.x, this.wreckages[w].z - sq.z) < 3.6) {
            p.req += 35;
            this.wreckages.splice(w, 1);
          }
        }
      }

      // Auto-Reinforce & Reinforce timer
      const normalCount = sq.members.filter((m) => !m.isAttachedHero).length;
      if (sq.autoReinforce && sq.reinforceTimer <= 0 && normalCount < tpl.maxSquadSize) {
        this.reinforceSquad(sq.playerId, sq.id);
      }
      if (sq.reinforceTimer > 0) {
        sq.reinforceTimer -= SIM_DT;
        if (sq.reinforceTimer <= 0 && normalCount < tpl.maxSquadSize) {
          sq.members.push({
            id: this.allocId(),
            hp: tpl.maxHp,
            maxHp: tpl.maxHp,
            x: sq.x + (this.rand() - 0.5) * 1.4,
            z: sq.z + (this.rand() - 0.5) * 1.4,
            yaw: 0,
            cooldown: 0,
            anim: 'Idle',
            syncKillTimer: 0,
          });
        }
      }

      if (sq.maxMorale > 0) {
        const rallyRate = (p.faction === 'covenant' ? 8.5 : 5.5) * (sq.hasAttachedHero ? 1.35 : 1.0);
        sq.morale = Math.min(sq.maxMorale, sq.morale + rallyRate * SIM_DT);
        if (sq.broken && sq.morale >= sq.maxMorale * 0.45) {
          sq.broken = false;
        }
      }

      const weapon = this.getEffectiveWeapon(sq, p);
      const speedMult = (sq.broken ? 1.2 : 1.0) * COVER_MODIFIERS[sq.cover].speedMult;
      const moveSpeed = (tpl.speed + (tpl.isHero ? p.wargearBonuses.speed : 0)) * speedMult;

      const target = this.resolveOrderTarget(sq, weapon.range, weapon.canTargetAir);

      if (sq.order.kind === 'retreat') {
        const dist = Math.hypot(sq.order.x - sq.x, sq.order.z - sq.z);
        if (dist < 3.0) {
          sq.order = { kind: 'idle' };
        } else {
          this.steerSquadToward(sq, sq.order.x, sq.order.z, moveSpeed * 1.25);
          continue;
        }
      }

      if (target && (sq.order.kind === 'attack' || sq.order.kind === 'idle' || (sq.order.kind === 'move' && sq.order.attackMove))) {
        const dist = Math.hypot(target.x - sq.x, target.z - sq.z);
        if (dist > weapon.range * 0.92 && sq.stance !== 'hold') {
          this.steerSquadToward(sq, target.x, target.z, moveSpeed);
        } else {
          // Auto-Cover snap when firing in the open
          if (sq.autoCover && sq.cover === 'none' && tpl.domain === 'ground' && weapon.type !== 'Melee') {
            const cov = this.findNearbyCover(sq.x, sq.z, 4.5);
            if (cov) this.steerSquadToward(sq, cov.x, cov.z, moveSpeed * 0.7);
          }
          this.fireSquadAt(sq, target, weapon, p);
        }
      } else if (sq.order.kind === 'move') {
        const dist = Math.hypot(sq.order.x - sq.x, sq.order.z - sq.z);
        if (dist < 1.2) {
          sq.order = { kind: 'idle' };
          for (const m of sq.members) m.anim = 'Idle';
        } else {
          this.steerSquadToward(sq, sq.order.x, sq.order.z, moveSpeed);
        }
      } else if (sq.order.kind === 'capture') {
        const capPointId = sq.order.pointId;
        const pt = this.points.find((sp) => sp.id === capPointId);
        if (!pt || (pt.ownerId !== null && this.areAllies(sq.playerId, pt.ownerId))) {
          sq.order = { kind: 'idle' };
        } else {
          const dist = Math.hypot(pt.x - sq.x, pt.z - sq.z);
          if (dist > 2.4) {
            this.steerSquadToward(sq, pt.x, pt.z, moveSpeed);
          } else {
            for (const m of sq.members) m.anim = 'Capture';
          }
        }
      } else {
        for (const m of sq.members) m.anim = sq.broken ? 'Suppressed' : 'Idle';
      }
    }
  }

  private getEffectiveWeapon(sq: SquadState, p: PlayerState) {
    const base = UNITS[sq.templateId].weapon;
    const highGround = this.getHeightAt(sq.x, sq.z) > 0.65;
    let dmg = base.damage + (UNITS[sq.templateId].isHero || sq.hasAttachedHero ? p.wargearBonuses.damage : 0);
    let moraleDmg = base.moraleDamage;
    let type = base.type;
    let range = base.range * (highGround ? 1.15 : 1.0);
    let cooldown = base.cooldown;

    if (highGround) dmg *= 1.12;

    if (sq.weaponUpgrade === 'flamer') {
      type = 'FlamerMorale';
      dmg *= 1.15;
      moraleDmg *= 2.4;
      range = Math.min(range, 8.8);
    } else if (sq.weaponUpgrade === 'plasma') {
      type = 'Plasma';
      dmg *= 1.38;
    } else if (sq.weaponUpgrade === 'railgun') {
      type = 'AntiArmor';
      dmg *= 1.5;
      range += 2.0;
      cooldown *= 1.15;
    }

    if (p.faction === 'scrap_horde' && sq.members.length >= 4) {
      cooldown *= 0.78;
    }
    if (sq.broken) {
      dmg *= 0.4;
    }

    return { ...base, type, damage: dmg, moraleDamage: moraleDmg, range, cooldown };
  }

  private resolveOrderTarget(
    sq: SquadState,
    weaponRange: number,
    canTargetAir: boolean,
  ): { kind: 'squad'; obj: SquadState; x: number; z: number } | { kind: 'building'; obj: BuildingState; x: number; z: number } | null {
    if (sq.order.kind === 'attack') {
      const targetId = sq.order.targetId;
      const esq = this.squads.find((s) => s.id === targetId && !this.areAllies(sq.playerId, s.playerId));
      if (esq) return { kind: 'squad', obj: esq, x: esq.x, z: esq.z };
      const eb = this.buildings.find((b) => b.id === targetId && !this.areAllies(sq.playerId, b.playerId));
      if (eb) return { kind: 'building', obj: eb, x: eb.x, z: eb.z };
      sq.order = { kind: 'idle' };
    }

    const searchRadius = sq.stance === 'assault' ? weaponRange + 7.5 : weaponRange + 1.5;
    let bestDist = Infinity;
    let best: { kind: 'squad'; obj: SquadState; x: number; z: number } | { kind: 'building'; obj: BuildingState; x: number; z: number } | null = null;

    for (const other of this.squads) {
      if (this.areAllies(sq.playerId, other.playerId) || other.members.length === 0) continue;
      if (!canTargetAir && UNITS[other.templateId].domain === 'air') continue;
      const d = Math.hypot(other.x - sq.x, other.z - sq.z);
      if (d <= searchRadius && d < bestDist) {
        bestDist = d;
        best = { kind: 'squad', obj: other, x: other.x, z: other.z };
      }
    }
    if (!best) {
      for (const b of this.buildings) {
        if (this.areAllies(sq.playerId, b.playerId) || b.hp <= 0) continue;
        const d = Math.hypot(b.x - sq.x, b.z - sq.z);
        if (d <= searchRadius + 1.5 && d < bestDist) {
          bestDist = d;
          best = { kind: 'building', obj: b, x: b.x, z: b.z };
        }
      }
    }
    return best;
  }

  private steerSquadToward(sq: SquadState, tx: number, tz: number, speed: number): void {
    const dx = tx - sq.x;
    const dz = tz - sq.z;
    const len = Math.hypot(dx, dz) || 1;
    const vx = (dx / len) * speed * SIM_DT;
    const vz = (dz / len) * speed * SIM_DT;
    const yaw = Math.atan2(dx, dz);

    for (const m of sq.members) {
      if (m.syncKillTimer > 0) {
        m.syncKillTimer -= SIM_DT;
        continue;
      }
      m.x += vx;
      m.z += vz;
      m.yaw = yaw;
      m.anim = sq.broken ? 'Suppressed' : 'Run';
    }
  }

  private fireSquadAt(
    sq: SquadState,
    target: { kind: 'squad'; obj: SquadState; x: number; z: number } | { kind: 'building'; obj: BuildingState; x: number; z: number },
    weapon: ReturnType<SimWorld['getEffectiveWeapon']>,
    attackerPlayer: PlayerState,
  ): void {
    const isMelee = weapon.type === 'Melee';
    const yaw = Math.atan2(target.x - sq.x, target.z - sq.z);

    for (const m of sq.members) {
      if (m.syncKillTimer > 0) {
        m.syncKillTimer -= SIM_DT;
        continue;
      }
      m.yaw = yaw;
      m.anim = sq.broken
        ? 'Suppressed'
        : isMelee
          ? 'Melee_A'
          : sq.cover !== 'none'
            ? 'Shoot_Cover'
            : 'Shoot_Stand';
      if (m.cooldown > 0) {
        m.cooldown -= SIM_DT;
        continue;
      }
      m.cooldown = weapon.cooldown;

      this.events.push({
        type: 'shot',
        x: m.x,
        y: (UNITS[sq.templateId].domain === 'air' ? 6.5 : 1.2) + this.getHeightAt(m.x, m.z),
        z: m.z,
        tx: target.x,
        ty: (target.kind === 'squad' && UNITS[target.obj.templateId].domain === 'air' ? 6.5 : 1.1) + this.getHeightAt(target.x, target.z),
        tz: target.z,
        playerId: sq.playerId,
        weaponType: weapon.type,
      });

      if (target.kind === 'squad') {
        const esq = target.obj;
        if (esq.members.length === 0) continue;
        const etpl = UNITS[esq.templateId];
        const mult = ARMOR_MATRIX[weapon.type][etpl.armorClass];
        const cov = isMelee ? { rangedDamageMult: 1, moraleLossMult: 1 } : COVER_MODIFIERS[esq.cover];
        const dmg = weapon.damage * mult.hp * cov.rangedDamageMult;
        const mDmg = weapon.moraleDamage * mult.morale * cov.moraleLossMult;

        const victim = esq.members[0];
        victim.hp -= dmg;
        if (esq.maxMorale > 0) {
          esq.morale = Math.max(0, esq.morale - mDmg);
          if (esq.morale <= 0 && !esq.broken) {
            esq.broken = true;
            this.events.push({ type: 'morale_break', x: esq.x, y: 2, z: esq.z, playerId: esq.playerId });
          }
        }

        if (victim.hp <= 0) {
          this.handleUnitKilled(attackerPlayer, sq, m, esq, victim, isMelee);
        }
      } else {
        const b = target.obj;
        const mult = ARMOR_MATRIX[weapon.type].VehicleHeavyBuilding;
        b.hp -= weapon.damage * mult.hp;
        if (b.hp <= 0) {
          this.events.push({ type: 'explosion', x: b.x, y: 1.5, z: b.z, playerId: b.playerId });
        }
      }
    }
  }

  private handleUnitKilled(
    attackerPlayer: PlayerState,
    attackerSquad: SquadState,
    attackerMember: UnitMember,
    victimSquad: SquadState,
    victimMember: UnitMember,
    isMelee: boolean,
  ): void {
    const victimPlayer = this.getPlayer(victimSquad.playerId);

    if (victimPlayer.faction === 'chronos' && !UNITS[victimSquad.templateId].isVehicle && this.rand() < 0.25) {
      victimMember.hp = Math.round(victimMember.maxHp * 0.55);
      this.events.push({ type: 'reanimate', x: victimMember.x, y: 1, z: victimMember.z, playerId: victimPlayer.id });
      return;
    }

    attackerPlayer.kills++;
    victimPlayer.losses++;

    if (UNITS[victimSquad.templateId].isVehicle) {
      this.wreckages.push({ id: this.allocId(), x: victimMember.x, z: victimMember.z, ttl: 60 });
    }

    if (attackerPlayer.faction === 'void_choir' || victimPlayer.faction === 'void_choir') {
      const voidP = attackerPlayer.faction === 'void_choir' ? attackerPlayer : victimPlayer;
      voidP.soul += 6;
    }
    if (attackerPlayer.faction === 'scrap_horde') {
      attackerPlayer.req += UNITS[victimSquad.templateId].isVehicle ? 25 : 6;
    }

    const atpl = UNITS[attackerSquad.templateId];
    if (isMelee && atpl.canSyncKill && this.rand() < 0.45) {
      attackerPlayer.syncKills++;
      attackerMember.syncKillTimer = 1.1;
      this.events.push({
        type: 'sync_kill',
        x: victimMember.x,
        y: 1.0,
        z: victimMember.z,
        attackerId: attackerMember.id,
        victimId: victimMember.id,
        playerId: attackerPlayer.id,
      });
    } else {
      this.events.push({ type: 'death', x: victimMember.x, y: 0.8, z: victimMember.z, playerId: victimPlayer.id });
    }
  }

  private stepBuildingsAndPosts(): void {
    for (let i = this.buildings.length - 1; i >= 0; i--) {
      const b = this.buildings[i];
      if (b.hp <= 0) {
        this.buildings.splice(i, 1);
        this.recomputePop();
        continue;
      }
      if (b.buildProgress < 1) continue;
      const bt = BUILDINGS[b.templateId];
      if (!bt.weapon) continue;
      if (b.cooldown > 0) {
        b.cooldown -= SIM_DT;
        continue;
      }
      const target = this.findNearestEnemySquad(b.playerId, b.x, b.z, bt.weapon.range);
      if (target) {
        b.cooldown = bt.weapon.cooldown;
        this.applyTurretShot(b.playerId, b.x, b.z, bt.weapon, target);
      }
    }

    for (const pt of this.points) {
      if (pt.ownerId === null || pt.turretTier === 0) continue;
      if (pt.turretCooldown > 0) {
        pt.turretCooldown -= SIM_DT;
        continue;
      }
      const range = pt.turretTier === 2 ? 15.5 : 13.0;
      const dmg = pt.turretTier === 2 ? 28 : 16;
      const target = this.findNearestEnemySquad(pt.ownerId, pt.x, pt.z, range);
      if (target) {
        pt.turretCooldown = 0.85;
        this.applyTurretShot(pt.ownerId, pt.x, pt.z, { type: pt.turretTier === 2 ? 'AntiArmor' : 'Kinetic', damage: dmg, moraleDamage: 8 }, target);
      }
    }
  }

  private findNearestEnemySquad(ownerId: number, x: number, z: number, range: number): SquadState | null {
    let best: SquadState | null = null;
    let bestD = Infinity;
    for (const sq of this.squads) {
      if (this.areAllies(ownerId, sq.playerId) || sq.members.length === 0) continue;
      const d = Math.hypot(sq.x - x, sq.z - z);
      if (d <= range && d < bestD) {
        bestD = d;
        best = sq;
      }
    }
    return best;
  }

  private applyTurretShot(
    ownerId: number,
    sx: number,
    sz: number,
    w: { type: WeaponType; damage: number; moraleDamage: number },
    target: SquadState,
  ): void {
    const etpl = UNITS[target.templateId];
    const mult = ARMOR_MATRIX[w.type][etpl.armorClass];
    const victim = target.members[0];
    if (!victim) return;
    victim.hp -= w.damage * mult.hp;
    if (target.maxMorale > 0) target.morale = Math.max(0, target.morale - w.moraleDamage * mult.morale);
    this.events.push({
      type: 'shot',
      x: sx,
      y: 2.0,
      z: sz,
      tx: target.x,
      ty: 1.0,
      tz: target.z,
      playerId: ownerId,
      weaponType: w.type,
    });
  }

  private stepCapturePoints(): void {
    for (const pt of this.points) {
      const capByPlayer = new Map<number, number>();
      for (const sq of this.squads) {
        const tpl = UNITS[sq.templateId];
        if (!tpl.canCapture || sq.broken) continue;
        if (Math.hypot(sq.x - pt.x, sq.z - pt.z) <= 3.6) {
          capByPlayer.set(sq.playerId, (capByPlayer.get(sq.playerId) ?? 0) + sq.members.length);
        }
      }
      if (capByPlayer.size !== 1) continue;
      const [capPid, weight] = [...capByPlayer.entries()][0];
      if (pt.ownerId !== null && this.areAllies(pt.ownerId, capPid)) continue;

      const rate = (14 + weight * 3.5) * SIM_DT;
      if (pt.ownerId !== null) {
        pt.progress -= rate;
        if (pt.progress <= 0) {
          pt.ownerId = null;
          pt.hasListeningPost = false;
          pt.turretTier = 0;
          pt.progress = 0;
        }
      } else {
        if (pt.capturerId !== capPid) {
          pt.capturerId = capPid;
          pt.progress = 0;
        }
        pt.progress = Math.min(100, pt.progress + rate);
        if (pt.progress >= 100) {
          pt.ownerId = capPid;
          pt.capturerId = null;
          this.getPlayer(capPid).pointsCaptured++;
          this.events.push({ type: 'capture', x: pt.x, y: 1, z: pt.z, playerId: capPid });
          this.recomputePop();
        }
      }
    }
  }

  private checkVictory(): void {
    if (this.mode === 'last_stand') {
      const p1 = this.players.find((p) => !p.isAI);
      if (p1) {
        const hasHq = this.buildings.some((b) => b.playerId === p1.id);
        const hasSq = this.squads.some((s) => s.playerId === p1.id);
        if (!hasHq && !hasSq) {
          this.winnerId = 2;
          this.winnerTeamId = 2;
        } else if (this.lastStandWave >= 8 && !this.squads.some((s) => s.playerId !== p1.id)) {
          this.winnerId = p1.id;
          this.winnerTeamId = p1.teamId;
        }
      }
      return;
    }

    const aliveTeams = new Set<number>();
    const teamRep = new Map<number, number>();
    for (const p of this.players) {
      const hasHq = this.buildings.some((b) => b.playerId === p.id && BUILDINGS[b.templateId].role === 'hq');
      const hasAnyBuilding = this.buildings.some((b) => b.playerId === p.id);
      const alive = this.victoryCondition === 'assassinate' ? hasHq : hasAnyBuilding;
      if (alive) {
        aliveTeams.add(p.teamId);
        if (!teamRep.has(p.teamId)) teamRep.set(p.teamId, p.id);
      }
    }

    if (aliveTeams.size === 1) {
      const winTeam = [...aliveTeams][0];
      this.winnerTeamId = winTeam;
      this.winnerId = teamRep.get(winTeam) ?? 1;
      return;
    }

    if (this.victoryCondition === 'take_hold') {
      const criticals = this.points.filter((p) => p.isCritical);
      const needed = Math.ceil(criticals.length * 0.6);
      const teams = [...new Set(this.players.map((p) => p.teamId))];
      let leaderTeam: number | null = null;
      for (const tid of teams) {
        const owned = criticals.filter((c) => c.ownerId !== null && this.getPlayer(c.ownerId).teamId === tid).length;
        if (owned >= needed) {
          leaderTeam = tid;
          break;
        }
      }
      if (leaderTeam !== null && leaderTeam === this.takeHoldLeader) {
        this.takeHoldTimer += SIM_DT;
        if (this.takeHoldTimer >= 120) {
          this.winnerTeamId = leaderTeam;
          this.winnerId = teamRep.get(leaderTeam) ?? 1;
        }
      } else {
        this.takeHoldLeader = leaderTeam;
        this.takeHoldTimer = 0;
      }
    }
  }
}
