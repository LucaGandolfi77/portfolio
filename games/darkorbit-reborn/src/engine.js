/**
 * DarkOrbit Reborn — Headless Deterministic Simulation Engine
 * Zero DOM/WebGL dependencies so it runs identically in browser & Node tests.
 */
import {
  ALIENS, AMMO, BOOSTERS, DRONE_DEF, ENGINES, EXTENSIONS, FACTIONS,
  GATE_WAVES, KITS, LASERS, MAPS, ORES, QUESTS, RECIPES, ROCKETS,
  SHIELDS, SHIPS, SKYLAB, UPGRADE_COSTS, WORLD, xpForLevel,
} from './data.js';

export const SAVE_KEY = 'darkorbit_reborn_save_v1';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }

export class GameEngine {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.nextId = 1;
    this.state = null;
    this.events = [];
    this.toasts = [];
  }

  emit(type, payload = {}) {
    this.events.push({ type, ...payload });
  }

  toast(msg) {
    this.toasts.push({ msg, life: 3.5 });
  }

  drainEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }

  createPilot(callsign = 'Pilot', factionId = 'mmo') {
    const faction = FACTIONS[factionId] ? factionId : 'mmo';
    const homeMap = FACTIONS[faction].home;
    const m = MAPS[homeMap];

    const makeConfig = (lasers, shields, engines) => ({ lasers, shields, engines });
    const s = {
      version: 1,
      callsign: (callsign || 'Pilot').trim().slice(0, 18) || 'Pilot',
      faction,
      mapId: homeMap,
      level: 1,
      xp: 0,
      honor: 0,
      credits: 12000,
      uridium: 350,
      shipId: 'phoenix',
      ownedShips: ['phoenix'],
      activeConfig: 1,
      configs: {
        1: makeConfig(['lf1'], ['sg1'], ['g3n1']),
        2: makeConfig(['lf1'], [], ['g3n1', 'g3n1']),
      },
      inventory: {
        lasers: { lf1: 1 },
        shields: { sg1: 1 },
        engines: { g3n1: 2 },
      },
      ammoId: 'lcb10',
      ammo: { lcb10: 1500, mcb25: 120, mcb50: 0, ucb100: 0, sab50: 60 },
      rocketId: 'plt2026',
      rockets: { plt2026: 15, plt2021: 0 },
      rocketCd: 0,
      extensionId: 'repair',
      ownedExtensions: ['repair'],
      extCd: 0,
      extTimer: 0,
      drones: 0,
      droneAngle: 0,
      ores: {},
      upgrades: { hull: 0, shield: 0, dmg: 0 },
      skylabLevel: 0,
      skylabTimer: 0,
      boosters: {},
      kits: { hull: 1, shield: 1 },
      questsDone: {},
      questProgress: { kill: {}, mine: 0, box: 0, gate: 0 },
      wingmen: [],
      player: {
        x: m.station.x + 80,
        y: m.station.y - 80,
        vx: 0,
        vy: 0,
        angle: -Math.PI / 4,
        bank: 0,
        hp: 4000,
        shield: 2000,
        energy: 100,
        maxEnergy: 100,
        fireCd: 0,
        inCombatTimer: 0,
        invulnTimer: 0,
        cloakTimer: 0,
        repairTimer: 0,
        alive: true,
        boosting: false,
      },
      waypoint: null,
      targetId: null,
      autoFire: false,
      autopilot: false,
      aliens: [],
      asteroids: [],
      boxes: [],
      lasers: [],
      projectiles: [],
      event: null, // { type: 'gate' | 'royale' | 'convoy', ... }
      gateWave: 0,
      archonTimer: 180,
      blackHoleWarn: false,
    };
    this.state = s;
    this.reclampPlayerVitals();
    this.buildMapEntities(homeMap);
    return s;
  }

  serialize() {
    if (!this.state) return null;
    const s = this.state;
    return JSON.stringify({
      version: s.version,
      callsign: s.callsign,
      faction: s.faction,
      mapId: MAPS[s.mapId]?.isGate ? FACTIONS[s.faction].home : s.mapId,
      level: s.level,
      xp: s.xp,
      honor: s.honor,
      credits: s.credits,
      uridium: s.uridium,
      shipId: s.shipId,
      ownedShips: s.ownedShips,
      activeConfig: s.activeConfig,
      configs: s.configs,
      inventory: s.inventory,
      ammoId: s.ammoId,
      ammo: s.ammo,
      rocketId: s.rocketId,
      rockets: s.rockets,
      extensionId: s.extensionId,
      ownedExtensions: s.ownedExtensions,
      drones: s.drones,
      ores: s.ores,
      upgrades: s.upgrades,
      skylabLevel: s.skylabLevel,
      boosters: s.boosters,
      kits: s.kits,
      questsDone: s.questsDone,
      questProgress: s.questProgress,
    });
  }

  loadSerialized(jsonStr) {
    const data = JSON.parse(jsonStr);
    if (!data || !data.callsign) throw new Error('Invalid save');
    const s = this.createPilot(data.callsign, data.faction || 'mmo');
    Object.assign(s, {
      level: data.level || 1,
      xp: data.xp || 0,
      honor: data.honor || 0,
      credits: data.credits ?? 12000,
      uridium: data.uridium ?? 350,
      shipId: data.shipId || 'phoenix',
      ownedShips: data.ownedShips || ['phoenix'],
      activeConfig: data.activeConfig === 2 ? 2 : 1,
      configs: data.configs || s.configs,
      inventory: data.inventory || s.inventory,
      ammoId: data.ammoId || 'lcb10',
      ammo: { ...s.ammo, ...(data.ammo || {}) },
      rocketId: data.rocketId || 'plt2026',
      rockets: { ...s.rockets, ...(data.rockets || {}) },
      extensionId: data.extensionId || 'repair',
      ownedExtensions: data.ownedExtensions || ['repair'],
      drones: clamp(data.drones || 0, 0, DRONE_DEF.max),
      ores: data.ores || {},
      upgrades: { ...s.upgrades, ...(data.upgrades || {}) },
      skylabLevel: data.skylabLevel || 0,
      boosters: data.boosters || {},
      kits: { ...s.kits, ...(data.kits || {}) },
      questsDone: data.questsDone || {},
      questProgress: { ...s.questProgress, ...(data.questProgress || {}) },
    });
    const mapId = MAPS[data.mapId] ? data.mapId : FACTIONS[s.faction].home;
    s.mapId = mapId;
    this.reclampPlayerVitals(true);
    this.buildMapEntities(mapId);
    return s;
  }

  getShipDef() {
    return SHIPS.find((x) => x.id === this.state.shipId) || SHIPS[0];
  }

  getComputedStats(now = Date.now()) {
    const s = this.state;
    const ship = this.getShipDef();
    const cfg = s.configs[s.activeConfig] || s.configs[1];

    let maxHp = ship.hp * (1 + s.upgrades.hull * UPGRADE_COSTS.hull.bonusPerLvl);
    let maxShield = 0;
    let shieldRegen = 0;
    let shieldAbsorb = 0.65;
    for (const sid of cfg.shields) {
      const sh = SHIELDS.find((x) => x.id === sid);
      if (sh) {
        maxShield += sh.shield;
        shieldRegen += sh.regen;
        shieldAbsorb = Math.max(shieldAbsorb, sh.absorb);
      }
    }
    maxShield *= (1 + s.upgrades.shield * UPGRADE_COSTS.shield.bonusPerLvl);
    if (this.hasBooster('shd', now)) maxShield *= 1.35;

    let speed = ship.speed;
    for (const eid of cfg.engines) {
      const en = ENGINES.find((x) => x.id === eid);
      if (en) speed += en.speed;
    }
    if (ship.ability === 'speed+10') speed *= 1.1;
    if (this.hasBooster('spd', now)) speed *= 1.2;

    let baseLaserDmg = 0;
    let maxRange = 300;
    let fireRate = 2.2;
    for (const lid of cfg.lasers) {
      const la = LASERS.find((x) => x.id === lid);
      if (la) {
        baseLaserDmg += la.dmg;
        maxRange = Math.max(maxRange, la.range);
        fireRate = Math.max(fireRate, la.rate);
      }
    }
    baseLaserDmg *= (1 + s.upgrades.dmg * UPGRADE_COSTS.dmg.bonusPerLvl);
    if (this.hasBooster('dmg', now)) baseLaserDmg *= 1.25;

    const cargoCap = ship.cargo;
    const cargoUsed = Object.values(s.ores).reduce((a, b) => a + b, 0);

    return {
      maxHp: Math.round(maxHp),
      maxShield: Math.round(maxShield),
      shieldRegen,
      shieldAbsorb,
      speed: Math.round(speed),
      baseLaserDmg: Math.round(baseLaserDmg),
      maxRange,
      fireRate,
      cargoCap,
      cargoUsed,
    };
  }

  hasBooster(id, now = Date.now()) {
    return (this.state?.boosters?.[id] || 0) > now;
  }

  reclampPlayerVitals(full = false) {
    const st = this.getComputedStats();
    const p = this.state.player;
    if (full) {
      p.hp = st.maxHp;
      p.shield = st.maxShield;
      p.energy = p.maxEnergy;
      p.alive = true;
    } else {
      p.hp = clamp(p.hp, 0, st.maxHp);
      p.shield = clamp(p.shield, 0, st.maxShield);
    }
  }

  buildMapEntities(mapId) {
    const s = this.state;
    const m = MAPS[mapId];
    s.mapId = mapId;
    s.aliens = [];
    s.asteroids = [];
    s.boxes = [];
    s.lasers = [];
    s.projectiles = [];
    s.targetId = null;
    s.waypoint = null;
    s.player.vx = 0;
    s.player.vy = 0;

    if (m.station) {
      s.player.x = m.station.x + 110;
      s.player.y = m.station.y - 90;
    } else if (m.portals && m.portals.length) {
      s.player.x = m.portals[0].x + 120;
      s.player.y = m.portals[0].y - 120;
    }

    for (let i = 0; i < m.alienCount; i++) {
      const type = m.aliens[Math.floor(this.rng() * m.aliens.length)];
      this.spawnAlien(type);
    }

    for (let i = 0; i < m.rockCount; i++) {
      let x = 220 + this.rng() * (WORLD.WIDTH - 440);
      let y = 220 + this.rng() * (WORLD.HEIGHT - 440);
      let ore = m.ores[Math.floor(this.rng() * m.ores.length)];
      if (m.blackHole && i < Math.floor(m.rockCount * 0.4)) {
        const ang = this.rng() * Math.PI * 2;
        const rad = m.blackHole.horizon + 90 + this.rng() * (m.blackHole.richRadius - m.blackHole.horizon);
        x = m.blackHole.x + Math.cos(ang) * rad;
        y = m.blackHole.y + Math.sin(ang) * rad;
        ore = 'palladium';
      }
      s.asteroids.push({ id: `ast_${this.nextId++}`, ore, x, y, hp: 3, maxHp: 3, size: 28 });
    }

    if (!m.isGate) {
      for (let i = 0; i < 12; i++) {
        this.spawnBonusBox();
      }
    }

    if (m.isGate) {
      this.startGateWave(1);
    }
  }

  spawnAlien(typeId, x, y, extra = {}) {
    const def = ALIENS[typeId] || ALIENS.streuner;
    const m = MAPS[this.state.mapId];
    let sx = x;
    let sy = y;
    if (sx == null || sy == null) {
      for (let attempt = 0; attempt < 8; attempt++) {
        sx = 220 + this.rng() * (WORLD.WIDTH - 440);
        sy = 220 + this.rng() * (WORLD.HEIGHT - 440);
        const nearStation = m.station && dist(sx, sy, m.station.x, m.station.y) < 340;
        const nearBh = m.blackHole && dist(sx, sy, m.blackHole.x, m.blackHole.y) < m.blackHole.horizon + 80;
        if (!nearStation && !nearBh) break;
      }
    }
    const alien = {
      id: `npc_${this.nextId++}`,
      typeId: def.id,
      name: def.name,
      model: def.model,
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      angle: this.rng() * Math.PI * 2,
      hp: def.hp,
      maxHp: def.hp,
      shield: def.shield,
      maxShield: def.shield,
      speed: def.speed,
      dmg: def.dmg,
      size: def.size,
      aggro: 380,
      range: 270,
      fireCd: this.rng() * 1.2,
      attackAnim: 0,
      ...extra,
    };
    this.state.aliens.push(alien);
    return alien;
  }

  spawnBonusBox() {
    const x = 180 + this.rng() * (WORLD.WIDTH - 360);
    const y = 180 + this.rng() * (WORLD.HEIGHT - 360);
    const kind = this.rng() < 0.2 ? 'pirateBootyBox' : 'bonusBox';
    this.state.boxes.push({ id: `box_${this.nextId++}`, kind, x, y, size: 20 });
  }

  // --- Player Actions ---

  switchConfig(cfgNum) {
    this.state.activeConfig = cfgNum === 2 ? 2 : 1;
    this.reclampPlayerVitals(false);
    return this.state.activeConfig;
  }

  selectAmmo(ammoId) {
    if (AMMO.some((a) => a.id === ammoId)) {
      this.state.ammoId = ammoId;
    }
  }

  activateExtension() {
    const s = this.state;
    const p = s.player;
    if (!p.alive || s.extCd > 0) return false;
    const ext = EXTENSIONS.find((e) => e.id === s.extensionId);
    if (!ext || !s.ownedExtensions.includes(ext.id)) return false;

    s.extCd = ext.cd;
    if (ext.id === 'invuln') {
      p.invulnTimer = ext.dur;
    } else if (ext.id === 'repair') {
      p.repairTimer = ext.dur;
    } else if (ext.id === 'invis') {
      p.cloakTimer = ext.dur;
    } else if (ext.id === 'bomb') {
      this.emit('nuke', { x: p.x, y: p.y, radius: ext.radius });
      for (const a of [...s.aliens]) {
        if (dist(p.x, p.y, a.x, a.y) <= ext.radius) {
          this.damageAlien(a, Math.round(a.maxHp * 0.35), 'nuke');
        }
      }
    }
    this.emit('extension', { id: ext.id });
    return true;
  }

  fireRocket() {
    const s = this.state;
    const p = s.player;
    if (!p.alive || s.rocketCd > 0) return false;
    const count = s.rockets[s.rocketId] || 0;
    if (count <= 0) return false;
    const target = s.aliens.find((a) => a.id === s.targetId);
    if (!target) return false;
    const def = ROCKETS[s.rocketId];
    if (dist(p.x, p.y, target.x, target.y) > 480) return false;

    s.rockets[s.rocketId] = count - 1;
    s.rocketCd = def.cd;
    p.cloakTimer = 0;
    s.projectiles.push({
      id: `rkt_${this.nextId++}`,
      x: p.x,
      y: p.y,
      targetId: target.id,
      speed: 520,
      dmg: def.dmg,
      color: def.color,
      life: 2.5,
    });
    this.emit('rocket', { x: p.x, y: p.y });
    return true;
  }

  tryJumpPortal() {
    const s = this.state;
    const m = MAPS[s.mapId];
    const p = s.player;
    for (const portal of m.portals) {
      if (dist(p.x, p.y, portal.x, portal.y) <= 130) {
        const dest = MAPS[portal.to];
        if (!dest) return false;
        if (s.level < dest.reqLevel) {
          this.toast(`Requires Level ${dest.reqLevel}`);
          return false;
        }
        s.event = null;
        this.emit('warp', { to: dest.id });
        this.buildMapEntities(dest.id);
        return true;
      }
    }
    return false;
  }

  repairAtStation() {
    const s = this.state;
    const m = MAPS[s.mapId];
    const st = this.getComputedStats();
    if (!m.station || dist(s.player.x, s.player.y, m.station.x, m.station.y) > 220) {
      return false;
    }
    s.player.hp = st.maxHp;
    s.player.shield = st.maxShield;
    this.emit('pickup', { x: s.player.x, y: s.player.y });
    return true;
  }

  respawnPlayer() {
    const s = this.state;
    const home = FACTIONS[s.faction].home;
    s.event = null;
    this.buildMapEntities(home);
    this.reclampPlayerVitals(true);
  }

  // --- Economy, Hangar, Shop, Refinery, Skylab, Events ---

  canAfford(cost, cur = 'credits') {
    return (this.state[cur] || 0) >= cost;
  }

  spend(cost, cur = 'credits') {
    if (!this.canAfford(cost, cur)) return false;
    this.state[cur] -= cost;
    return true;
  }

  buyShip(shipId) {
    const s = this.state;
    const def = SHIPS.find((x) => x.id === shipId);
    if (!def) return false;
    if (s.ownedShips.includes(shipId)) {
      s.shipId = shipId;
      this.reclampPlayerVitals(true);
      return true;
    }
    if (s.level < def.level) return false;
    if (!this.spend(def.cost, def.cur)) return false;
    s.ownedShips.push(shipId);
    s.shipId = shipId;
    this.reclampPlayerVitals(true);
    return true;
  }

  buyEquipment(kind, itemId) {
    const s = this.state;
    const table = kind === 'lasers' ? LASERS : kind === 'shields' ? SHIELDS : ENGINES;
    const def = table.find((x) => x.id === itemId);
    if (!def || !this.spend(def.cost, def.cur)) return false;
    s.inventory[kind][itemId] = (s.inventory[kind][itemId] || 0) + 1;
    return true;
  }

  equipSlot(kind, itemId) {
    const s = this.state;
    const cfg = s.configs[s.activeConfig];
    const ship = this.getShipDef();
    const limit = kind === 'lasers' ? ship.laserSlots : ship.genSlots;
    const currentUsed = kind === 'lasers' ? cfg.lasers.length : (cfg.shields.length + cfg.engines.length);
    if (currentUsed >= limit) return false;
    const owned = s.inventory[kind][itemId] || 0;
    const equippedCount = cfg[kind].filter((id) => id === itemId).length;
    if (equippedCount >= owned) return false;
    cfg[kind].push(itemId);
    this.reclampPlayerVitals(false);
    return true;
  }

  unequipSlot(kind, index) {
    const cfg = this.state.configs[this.state.activeConfig];
    if (index < 0 || index >= cfg[kind].length) return false;
    cfg[kind].splice(index, 1);
    this.reclampPlayerVitals(false);
    return true;
  }

  buyAmmo(ammoId) {
    const def = AMMO.find((a) => a.id === ammoId);
    if (!def || !this.spend(def.cost, def.cur)) return false;
    this.state.ammo[ammoId] = (this.state.ammo[ammoId] || 0) + def.pack;
    return true;
  }

  buyRocketPack(rocketId) {
    const def = ROCKETS[rocketId];
    if (!def || !this.spend(def.cost, def.cur)) return false;
    this.state.rockets[rocketId] = (this.state.rockets[rocketId] || 0) + def.pack;
    return true;
  }

  buyExtension(extId) {
    const s = this.state;
    const def = EXTENSIONS.find((e) => e.id === extId);
    if (!def) return false;
    if (s.ownedExtensions.includes(extId)) {
      s.extensionId = extId;
      return true;
    }
    if (!this.spend(def.cost, def.cur)) return false;
    s.ownedExtensions.push(extId);
    s.extensionId = extId;
    return true;
  }

  buyDrone() {
    const s = this.state;
    if (s.drones >= DRONE_DEF.max) return false;
    const price = DRONE_DEF.baseCost * (s.drones + 1);
    if (!this.spend(price, DRONE_DEF.cur)) return false;
    s.drones += 1;
    return true;
  }

  buyBooster(boosterId, now = Date.now()) {
    const def = BOOSTERS.find((b) => b.id === boosterId);
    if (!def || !this.spend(def.uridium, 'uridium')) return false;
    const cur = Math.max(now, this.state.boosters[boosterId] || 0);
    this.state.boosters[boosterId] = cur + def.durMs;
    return true;
  }

  buyKit(kitId) {
    const def = KITS.find((k) => k.id === kitId);
    if (!def || !this.spend(def.cost, 'credits')) return false;
    this.state.kits[kitId] = (this.state.kits[kitId] || 0) + 1;
    return true;
  }

  useKit(kitId) {
    const s = this.state;
    if ((s.kits[kitId] || 0) <= 0 || !s.player.alive) return false;
    const st = this.getComputedStats();
    s.kits[kitId] -= 1;
    if (kitId === 'hull') s.player.hp = Math.min(st.maxHp, s.player.hp + Math.round(st.maxHp * 0.6));
    if (kitId === 'shield') s.player.shield = st.maxShield;
    this.emit('pickup', { x: s.player.x, y: s.player.y });
    return true;
  }

  sellAllOres() {
    const s = this.state;
    let total = 0;
    for (const [oreId, qty] of Object.entries(s.ores)) {
      if (qty > 0 && ORES[oreId]) {
        total += qty * ORES[oreId].value;
      }
    }
    if (total <= 0) return 0;
    s.ores = {};
    s.credits += total;
    return total;
  }

  refineOre(recipeId) {
    const s = this.state;
    const rec = RECIPES.find((r) => r.id === recipeId);
    if (!rec) return false;
    for (const [k, need] of Object.entries(rec.cost)) {
      if ((s.ores[k] || 0) < need) return false;
    }
    for (const [k, need] of Object.entries(rec.cost)) {
      s.ores[k] -= need;
    }
    s.ores[rec.out] = (s.ores[rec.out] || 0) + 1;
    return true;
  }

  upgradeStat(statKey) {
    const s = this.state;
    const def = UPGRADE_COSTS[statKey];
    if (!def) return false;
    const lvl = s.upgrades[statKey] || 0;
    if (lvl >= def.max) return false;
    const cCost = def.credits * (lvl + 1);
    const uCost = def.uridium * (lvl + 1);
    if (s.credits < cCost || s.uridium < uCost) return false;
    s.credits -= cCost;
    s.uridium -= uCost;
    s.upgrades[statKey] = lvl + 1;
    this.reclampPlayerVitals(false);
    return true;
  }

  upgradeSkylab() {
    const s = this.state;
    const next = SKYLAB[s.skylabLevel];
    if (!next || s.level < next.reqLevel) return false;
    if (!this.spend(next.cost, 'credits')) return false;
    s.skylabLevel += 1;
    return true;
  }

  recruitWingman() {
    const s = this.state;
    if (s.wingmen.length >= 3) return false;
    if (!this.spend(8000, 'credits')) return false;
    s.wingmen.push({
      id: `wing_${this.nextId++}`,
      x: s.player.x + 60,
      y: s.player.y + 60,
      angle: s.player.angle,
      fireCd: 0,
    });
    return true;
  }

  startGalaxyGate() {
    this.state.event = { type: 'gate' };
    this.buildMapEntities('gg-alpha');
    return true;
  }

  startGateWave(waveNum) {
    const s = this.state;
    s.gateWave = waveNum;
    const def = GATE_WAVES.find((w) => w.wave === waveNum);
    if (!def) return;
    for (const sp of def.spawns) {
      for (let i = 0; i < sp.count; i++) {
        const ang = (i / Math.max(1, sp.count)) * Math.PI * 2 + this.rng() * 0.5;
        const rad = 520 + this.rng() * 220;
        this.spawnAlien(sp.type, 1800 + Math.cos(ang) * rad, 1300 + Math.sin(ang) * rad, { gateWave: waveNum });
      }
    }
  }

  startBattleRoyale() {
    const s = this.state;
    s.event = {
      type: 'royale',
      radius: 1700,
      centerX: WORLD.WIDTH / 2,
      centerY: WORLD.HEIGHT / 2,
      shrinkRate: 18,
      remaining: 16,
    };
    s.aliens = [];
    for (let i = 0; i < 15; i++) {
      const ang = (i / 15) * Math.PI * 2;
      this.spawnAlien(i % 3 === 0 ? 'saimon' : 'lordakia',
        WORLD.WIDTH / 2 + Math.cos(ang) * 950,
        WORLD.HEIGHT / 2 + Math.sin(ang) * 750,
        { name: `Rival Pilot #${i + 1}`, isRoyaleBot: true });
    }
    return true;
  }

  startConvoy() {
    const s = this.state;
    const freighters = [];
    for (let i = 0; i < 4; i++) {
      freighters.push({ id: `fr_${i}`, x: 500 + i * 90, y: 2000, hp: 5000, maxHp: 5000, alive: true });
    }
    s.event = {
      type: 'convoy',
      freighters,
      destX: 3100,
      destY: 500,
    };
    for (let i = 0; i < 6; i++) {
      this.spawnAlien('saimon', 1500 + this.rng() * 900, 900 + this.rng() * 700, { isRaider: true });
    }
    return true;
  }

  // --- Main Simulation Tick ---

  step(dt, input = {}, now = Date.now()) {
    const s = this.state;
    if (!s) return;
    dt = clamp(dt, 0, 0.1);
    const p = s.player;
    const m = MAPS[s.mapId];
    const st = this.getComputedStats(now);

    // Tick toasts
    for (let i = this.toasts.length - 1; i >= 0; i--) {
      this.toasts[i].life -= dt;
      if (this.toasts[i].life <= 0) this.toasts.splice(i, 1);
    }

    // Skylab passive credits
    if (s.skylabLevel > 0) {
      s.skylabTimer += dt;
      if (s.skylabTimer >= 2.0) {
        s.skylabTimer -= 2.0;
        const rate = SKYLAB[s.skylabLevel - 1]?.rate || 0;
        s.credits += Math.round(rate * 0.5);
      }
    }

    // Timers
    s.rocketCd = Math.max(0, s.rocketCd - dt);
    s.extCd = Math.max(0, s.extCd - dt);
    p.fireCd = Math.max(0, p.fireCd - dt);
    p.inCombatTimer = Math.max(0, p.inCombatTimer - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.cloakTimer = Math.max(0, p.cloakTimer - dt);

    if (p.repairTimer > 0 && p.alive) {
      p.repairTimer = Math.max(0, p.repairTimer - dt);
      p.hp = Math.min(st.maxHp, p.hp + st.maxHp * 0.1 * dt);
    }

    // Shield regen out of combat
    if (p.alive && p.inCombatTimer <= 0 && p.shield < st.maxShield) {
      p.shield = Math.min(st.maxShield, p.shield + st.shieldRegen * dt);
    }

    // Movement
    if (p.alive) {
      let mx = input.moveX || 0;
      let my = input.moveY || 0;
      if (Math.hypot(mx, my) > 0.05) {
        s.waypoint = null;
        s.autopilot = false;
      } else if (s.autopilot) {
        this._runAutopilot(st);
      }

      if (s.waypoint) {
        const dx = s.waypoint.x - p.x;
        const dy = s.waypoint.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < 18) {
          s.waypoint = null;
        } else {
          mx = dx / d;
          my = dy / d;
        }
      }

      const len = Math.hypot(mx, my);
      p.boosting = !!input.boost && p.energy > 5 && len > 0.05;
      if (p.boosting) {
        p.energy = Math.max(0, p.energy - 22 * dt);
      } else {
        p.energy = Math.min(p.maxEnergy, p.energy + 12 * dt);
      }

      const spd = st.speed * (p.boosting ? 1.45 : 1.0);
      if (len > 0.05) {
        const nx = mx / len;
        const ny = my / len;
        p.vx = nx * spd;
        p.vy = ny * spd;
        const desiredAngle = Math.atan2(ny, nx);
        let diff = desiredAngle - p.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.bank = clamp(diff * 1.8, -0.55, 0.55);
        p.angle += diff * Math.min(1, dt * 10);
      } else {
        p.vx *= 0.85;
        p.vy *= 0.85;
        p.bank *= 0.88;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Black Hole gravity & event horizon in Sector 4-4
      s.blackHoleWarn = false;
      if (m.blackHole) {
        const bh = m.blackHole;
        const dx = bh.x - p.x;
        const dy = bh.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < bh.falloff && d > 1) {
          const pull = (bh.pull / (d * d)) * 65;
          p.x += (dx / d) * pull * dt;
          p.y += (dy / d) * pull * dt;
          if (d < bh.horizon + 110) s.blackHoleWarn = true;
        }
        if (d <= bh.horizon) {
          this.damagePlayer(999999);
        }
      }

      p.x = clamp(p.x, 40, WORLD.WIDTH - 40);
      p.y = clamp(p.y, 40, WORLD.HEIGHT - 40);
    }

    // Collect bonus boxes
    for (let i = s.boxes.length - 1; i >= 0; i--) {
      const b = s.boxes[i];
      if (p.alive && dist(p.x, p.y, b.x, b.y) < 42) {
        s.boxes.splice(i, 1);
        this.collectBox(b);
        if (!m.isGate) this.spawnBonusBox();
      }
    }

    // Player auto-fire
    if (p.alive && s.autoFire && s.targetId) {
      const targetAlien = s.aliens.find((a) => a.id === s.targetId);
      const targetAst = !targetAlien ? s.asteroids.find((a) => a.id === s.targetId) : null;
      const tgt = targetAlien || targetAst;
      if (!tgt) {
        s.targetId = null;
        s.autoFire = false;
      } else if (dist(p.x, p.y, tgt.x, tgt.y) <= st.maxRange && p.fireCd <= 0) {
        p.fireCd = 1 / st.fireRate;
        p.cloakTimer = 0;
        if (targetAst) {
          this.mineAsteroid(targetAst);
        } else {
          this.fireLaserAtAlien(targetAlien, st);
        }
      }
    }

    // Drones
    s.droneAngle += dt * 1.8;
    if (p.alive && s.drones > 0) {
      const tgt = s.aliens.find((a) => a.id === s.targetId && dist(p.x, p.y, a.x, a.y) <= DRONE_DEF.range);
      if (tgt && p.fireCd <= 0.05) {
        // Drones fire in sync with player salvo
      }
    }

    // Wingmen AI
    this.updateWingmen(dt);

    // Aliens AI & combat
    this.updateAliens(dt, m);

    // Projectiles (rockets)
    this.updateProjectiles(dt);

    // Laser beam visuals decay
    for (let i = s.lasers.length - 1; i >= 0; i--) {
      s.lasers[i].life -= dt;
      if (s.lasers[i].life <= 0) s.lasers.splice(i, 1);
    }

    // Events
    this.updateEvents(dt);

    // Periodic Void Archon in 4-4
    if (s.mapId === '4-4') {
      s.archonTimer -= dt;
      if (s.archonTimer <= 0) {
        s.archonTimer = 240;
        this.spawnAlien('singularitas', 1800 + 360, 1300 - 240, { name: 'Void Archon' });
        this.toast('Void Archon appeared in 4-4!');
      }
    }
  }

  _runAutopilot(st) {
    const s = this.state;
    const p = s.player;
    if (p.hp < st.maxHp * 0.3 && MAPS[s.mapId].station) {
      s.waypoint = { x: MAPS[s.mapId].station.x, y: MAPS[s.mapId].station.y };
      s.autoFire = false;
      return;
    }
    if (!s.targetId && s.aliens.length > 0) {
      let best = null;
      let bestD = Infinity;
      for (const a of s.aliens) {
        const d = dist(p.x, p.y, a.x, a.y);
        if (d < bestD) { bestD = d; best = a; }
      }
      if (best) s.targetId = best.id;
    }
    const tgt = s.aliens.find((a) => a.id === s.targetId);
    if (tgt) {
      const d = dist(p.x, p.y, tgt.x, tgt.y);
      if (d > st.maxRange * 0.78) {
        s.waypoint = { x: tgt.x, y: tgt.y };
      }
      s.autoFire = true;
    }
  }

  fireLaserAtAlien(alien, st) {
    const s = this.state;
    const p = s.player;
    let ammo = AMMO.find((a) => a.id === s.ammoId) || AMMO[0];
    if ((s.ammo[ammo.id] || 0) <= 0) {
      if (ammo.id !== 'lcb10') {
        s.ammoId = 'lcb10';
        ammo = AMMO[0];
        this.toast('Switched to LCB-10');
      }
    }
    if ((s.ammo[ammo.id] || 0) > 0) {
      s.ammo[ammo.id] -= 1;
    }

    const dmg = Math.round(st.baseLaserDmg * ammo.mult);
    if (ammo.leech > 0 && alien.shield > 0) {
      const drained = Math.min(alien.shield, Math.round(dmg * ammo.leech));
      alien.shield -= drained;
      p.shield = Math.min(st.maxShield, p.shield + drained);
    }

    // Drone bonus salvo
    const droneDmg = s.drones * Math.round(DRONE_DEF.dmg * 0.6);
    this.damageAlien(alien, dmg + droneDmg, 'laser');

    s.lasers.push({ x0: p.x, y0: p.y, x1: alien.x, y1: alien.y, color: ammo.color, life: 0.14 });
    this.emit('laser', { color: ammo.color });
  }

  mineAsteroid(ast) {
    const s = this.state;
    const p = s.player;
    const st = this.getComputedStats();
    s.lasers.push({ x0: p.x, y0: p.y, x1: ast.x, y1: ast.y, color: '#facc15', life: 0.14 });
    this.emit('laser', { color: '#facc15' });
    ast.hp -= 1;
    if (ast.hp <= 0) {
      const idx = s.asteroids.indexOf(ast);
      if (idx >= 0) s.asteroids.splice(idx, 1);
      const mult = this.hasBooster('mine') ? 2 : 1;
      const amt = Math.min(st.cargoCap - st.cargoUsed, 2 * mult);
      if (amt > 0) {
        s.ores[ast.ore] = (s.ores[ast.ore] || 0) + amt;
      }
      s.questProgress.mine += 1;
      this.checkQuests();
      this.emit('pickup', { x: ast.x, y: ast.y });

      // Respawn asteroid elsewhere
      const m = MAPS[s.mapId];
      if (!m.isGate && m.ores.length) {
        const ore = m.ores[Math.floor(this.rng() * m.ores.length)];
        s.asteroids.push({
          id: `ast_${this.nextId++}`,
          ore,
          x: 220 + this.rng() * (WORLD.WIDTH - 440),
          y: 220 + this.rng() * (WORLD.HEIGHT - 440),
          hp: 3, maxHp: 3, size: 28,
        });
      }
    }
  }

  damageAlien(alien, rawDmg, src = 'laser') {
    const s = this.state;
    let rem = rawDmg;
    if (alien.shield > 0) {
      const absorbed = Math.min(alien.shield, Math.round(rem * 0.7));
      alien.shield -= absorbed;
      rem -= absorbed;
    }
    alien.hp -= rem;
    this.emit('dmgNum', { x: alien.x, y: alien.y, amount: rawDmg, color: src === 'nuke' ? '#facc15' : '#ffffff' });

    if (alien.hp <= 0) {
      const idx = s.aliens.indexOf(alien);
      if (idx >= 0) s.aliens.splice(idx, 1);
      if (s.targetId === alien.id) {
        s.targetId = null;
        s.autoFire = false;
      }
      const def = ALIENS[alien.typeId] || ALIENS.streuner;
      const ship = this.getShipDef();
      const bonus = ship.ability === 'reward+15' ? 1.15 : 1.0;
      const cr = Math.round(def.credits * bonus);
      const ur = Math.round(def.uridium * bonus);
      s.credits += cr;
      s.uridium += ur;
      s.honor += def.honor;
      this.addXp(def.xp);
      s.questProgress.kill[def.id] = (s.questProgress.kill[def.id] || 0) + 1;
      this.checkQuests();
      this.emit('explosion', { x: alien.x, y: alien.y, size: alien.size });

      if (this.rng() < 0.45) {
        s.boxes.push({ id: `box_${this.nextId++}`, kind: 'cargoBox', x: alien.x, y: alien.y, size: 20 });
      }

      // Respawn regular map aliens
      const m = MAPS[s.mapId];
      if (!m.isGate && !alien.isRoyaleBot && !alien.isRaider && !def.isBoss && m.aliens.length) {
        const nextType = m.aliens[Math.floor(this.rng() * m.aliens.length)];
        this.spawnAlien(nextType);
      }

      if (s.event?.type === 'royale' && alien.isRoyaleBot) {
        s.event.remaining = Math.max(1, s.event.remaining - 1);
        if (s.event.remaining <= 1) {
          s.uridium += 2500;
          s.credits += 150000;
          this.toast('Battle Royale Victory! +2500 Uridium');
          s.event = null;
        }
      }
    }
  }

  damagePlayer(rawDmg) {
    const s = this.state;
    const p = s.player;
    if (!p.alive || p.invulnTimer > 0) return;

    const ship = this.getShipDef();
    if (ship.ability === 'alienRes35') rawDmg = Math.round(rawDmg * 0.65);
    if (ship.ability === 'alienRes50') rawDmg = Math.round(rawDmg * 0.50);

    const st = this.getComputedStats();
    p.inCombatTimer = 5.0;
    let rem = rawDmg;
    if (p.shield > 0) {
      const absorbed = Math.min(p.shield, Math.round(rem * st.shieldAbsorb));
      p.shield -= absorbed;
      rem -= absorbed;
      this.emit('shieldHit', { x: p.x, y: p.y });
    }
    p.hp -= rem;
    this.emit('dmgNum', { x: p.x, y: p.y, amount: rawDmg, color: '#ef4444' });

    if (p.hp <= 0) {
      p.hp = 0;
      p.alive = false;
      s.autoFire = false;
      s.autopilot = false;
      this.emit('explosion', { x: p.x, y: p.y, size: 42 });
    }
  }

  collectBox(box) {
    const s = this.state;
    s.questProgress.box += 1;
    if (box.kind === 'pirateBootyBox') {
      s.uridium += 25 + Math.floor(this.rng() * 35);
      s.credits += 2500;
    } else if (box.kind === 'cargoBox') {
      s.credits += 1200;
      s.ores.prometium = (s.ores.prometium || 0) + 1;
    } else {
      s.credits += 600 + Math.floor(this.rng() * 900);
      if (this.rng() < 0.35) s.uridium += 8 + Math.floor(this.rng() * 12);
    }
    this.checkQuests();
    this.emit('pickup', { x: box.x, y: box.y });
  }

  addXp(amount) {
    const s = this.state;
    s.xp += amount;
    while (s.xp >= xpForLevel(s.level)) {
      s.xp -= xpForLevel(s.level);
      s.level += 1;
      s.uridium += 50 * s.level;
      this.emit('levelUp', { level: s.level });
      this.toast(`Level ${s.level}!`);
    }
  }

  checkQuests() {
    const s = this.state;
    for (const q of QUESTS) {
      if (s.questsDone[q.id]) continue;
      let cur = 0;
      if (q.type === 'kill') cur = s.questProgress.kill[q.target] || 0;
      if (q.type === 'mine') cur = s.questProgress.mine || 0;
      if (q.type === 'box') cur = s.questProgress.box || 0;
      if (q.type === 'gate') cur = s.questProgress.gate || 0;
      if (cur >= q.goal) {
        s.questsDone[q.id] = true;
        s.credits += q.reward.credits;
        s.uridium += q.reward.uridium;
        this.addXp(q.reward.xp);
        this.toast(`Quest complete: ${q.titleEn}`);
      }
    }
  }

  updateWingmen(dt) {
    const s = this.state;
    const p = s.player;
    s.wingmen.forEach((w, idx) => {
      const ang = p.angle + Math.PI + (idx - 1) * 0.7;
      const tx = p.x + Math.cos(ang) * 95;
      const ty = p.y + Math.sin(ang) * 95;
      w.x += (tx - w.x) * Math.min(1, dt * 4);
      w.y += (ty - w.y) * Math.min(1, dt * 4);
      w.angle = p.angle;
      w.fireCd = Math.max(0, w.fireCd - dt);
      if (p.alive && w.fireCd <= 0 && s.aliens.length) {
        const tgt = s.aliens.find((a) => dist(w.x, w.y, a.x, a.y) < 340);
        if (tgt) {
          w.fireCd = 0.75;
          s.lasers.push({ x0: w.x, y0: w.y, x1: tgt.x, y1: tgt.y, color: '#38bdf8', life: 0.12 });
          this.damageAlien(tgt, 85, 'laser');
        }
      }
    });
  }

  updateAliens(dt, m) {
    const s = this.state;
    const p = s.player;
    for (const a of s.aliens) {
      a.fireCd = Math.max(0, a.fireCd - dt);
      a.attackAnim = Math.max(0, a.attackAnim - dt);
      const d = dist(a.x, a.y, p.x, p.y);
      const canSeePlayer = p.alive && p.cloakTimer <= 0 && (!m.station || dist(p.x, p.y, m.station.x, m.station.y) > 220);

      if (canSeePlayer && (d < a.aggro || m.isGate || a.isRoyaleBot)) {
        const ang = Math.atan2(p.y - a.y, p.x - a.x);
        a.angle = ang;
        if (d > a.range * 0.75) {
          a.x += Math.cos(ang) * a.speed * dt;
          a.y += Math.sin(ang) * a.speed * dt;
        }
        if (d <= a.range && a.fireCd <= 0) {
          a.fireCd = 1.15;
          a.attackAnim = 0.4;
          s.lasers.push({ x0: a.x, y0: a.y, x1: p.x, y1: p.y, color: '#f43f5e', life: 0.14 });
          this.damagePlayer(a.dmg);
        }
      } else {
        a.x += Math.cos(a.angle) * a.speed * 0.35 * dt;
        a.y += Math.sin(a.angle) * a.speed * 0.35 * dt;
        if (a.x < 120 || a.x > WORLD.WIDTH - 120 || a.y < 120 || a.y > WORLD.HEIGHT - 120) {
          a.angle += Math.PI * 0.75;
          a.x = clamp(a.x, 120, WORLD.WIDTH - 120);
          a.y = clamp(a.y, 120, WORLD.HEIGHT - 120);
        }
      }
    }
  }

  updateProjectiles(dt) {
    const s = this.state;
    for (let i = s.projectiles.length - 1; i >= 0; i--) {
      const pr = s.projectiles[i];
      pr.life -= dt;
      const tgt = s.aliens.find((a) => a.id === pr.targetId);
      if (!tgt || pr.life <= 0) {
        s.projectiles.splice(i, 1);
        continue;
      }
      const dx = tgt.x - pr.x;
      const dy = tgt.y - pr.y;
      const d = Math.hypot(dx, dy);
      if (d < 24) {
        this.damageAlien(tgt, pr.dmg, 'rocket');
        s.projectiles.splice(i, 1);
      } else {
        pr.x += (dx / d) * pr.speed * dt;
        pr.y += (dy / d) * pr.speed * dt;
      }
    }
  }

  updateEvents(dt) {
    const s = this.state;
    if (s.mapId === 'gg-alpha' && s.aliens.length === 0 && s.gateWave > 0) {
      if (s.gateWave < GATE_WAVES.length) {
        const nextWave = s.gateWave + 1;
        this.toast(`Wave ${s.gateWave} cleared!`);
        this.startGateWave(nextWave);
      } else if (s.gateWave === GATE_WAVES.length) {
        s.gateWave = 0;
        s.credits += 80000;
        s.uridium += 800;
        s.questProgress.gate += 1;
        this.checkQuests();
        this.toast('Galaxy Gate Alpha conquered! +800 Uridium');
      }
    }

    if (s.event?.type === 'royale') {
      s.event.radius = Math.max(220, s.event.radius - s.event.shrinkRate * dt);
      const d = dist(s.player.x, s.player.y, s.event.centerX, s.event.centerY);
      if (d > s.event.radius) {
        this.damagePlayer(180 * dt);
      }
    }

    if (s.event?.type === 'convoy') {
      const ev = s.event;
      let arrived = 0;
      for (const fr of ev.freighters) {
        if (!fr.alive) continue;
        const d = dist(fr.x, fr.y, ev.destX, ev.destY);
        if (d < 60) {
          arrived++;
        } else {
          const ang = Math.atan2(ev.destY - fr.y, ev.destX - fr.x);
          fr.x += Math.cos(ang) * 75 * dt;
          fr.y += Math.sin(ang) * 75 * dt;
        }
      }
      if (arrived === ev.freighters.filter((f) => f.alive).length && arrived > 0) {
        s.credits += arrived * 25000;
        s.uridium += arrived * 150;
        this.toast(`Convoy arrived! +${arrived * 150} Uridium`);
        s.event = null;
      }
    }
  }
}
