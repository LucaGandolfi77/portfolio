/**
 * DarkOrbit Reborn — Headless Deterministic Simulation Engine
 * Zero DOM/WebGL dependencies so it runs identically in browser & Node tests.
 */
import {
  AI_ROLES, ALIENS, AMMO, AUCTION_ITEMS, BOOSTERS, DRONE_DEF, DRONE_DESIGNS,
  DRONE_FORMATIONS, ENGINES, FACTIONS, GALAXY_GATES, GATE_WAVES, GATE_WAVE_SETS,
  LASERS, LAUNCHER_ROCKETS, MAPS, PET_GEARS, PILOT_SKILLS, QUESTS,
  REDEEM_CODES, RIVAL_CALLSIGNS, ROCKETS, SHIELDS, SHIPS, SHIP_SKINS,
  SKYLAB, UPGRADE_COSTS, WORLD, xpForLevel,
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

  log(msg, color = '#94a3b8') {
    if (!this.state) return;
    this.state.logs.unshift({ msg, color });
    if (this.state.logs.length > 14) this.state.logs.pop();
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
      version: 2,
      callsign: (callsign || 'Pilot').trim().slice(0, 18) || 'Pilot',
      faction,
      mapId: homeMap,
      level: 1,
      xp: 0,
      honor: 0,
      wanted: 0,
      credits: 12000,
      uridium: 350,
      shipId: 'phoenix',
      ownedShips: ['phoenix'],
      skinId: 'default',
      ownedSkins: ['default'],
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
      ammo: { lcb10: 1500, mcb25: 120, mcb50: 0, ucb100: 0, sab50: 60, rsb75: 25 },
      rsbCd: 0,
      rocketId: 'plt2026',
      rockets: { plt2026: 15, plt2021: 0 },
      rocketCd: 0,
      launcherId: 'hstrm01',
      launcherAmmo: { hstrm01: 40, sar02: 20 },
      launcherLoaded: 5,
      launcherMax: 5,
      launcherReloadTimer: 0,
      repairPod: null,
      tractorBeams: [],
      cloakCd: 0,
      repairCd: 0,
      shieldCd: 0,
      bombCd: 0,
      empCd: 0,
      mineCd: 0,
      abilityCd: 0,
      afterburnerTimer: 0,
      fortifyTimer: 0,
      jumpTimer: 0,
      jumpTarget: null,
      jumpOrigin: null,
      jumpIsHomeCpu: false,
      immortalMode: false,
      autoRetaliate: true,
      autoOrbit: false,
      rsbCombo: false,
      configShields: { 1: null, 2: null },
      groupIds: [],
      gpsRoute: [],
      gpsDest: null,
      killFeed: [],
      bountyChain: 0,
      activeBounty: this._rollNextBounty(1, 0, faction),
      galacticEvent: null,
      nextGalacticEventTimer: 55,
      lowHpAlertCd: 0,
      empLockTimer: 0,
      slowTimer: 0,
      drones: 0,
      droneAngle: 0,
      droneFormation: 'standard',
      ownedFormations: ['standard'],
      droneDesign: 'none',
      ownedDroneDesigns: ['none'],
      logDisks: 2,
      skills: { fatLaser: 0, shieldBubble: 0, alienHunter: 0, mineExpert: 0 },
      pet: {
        owned: false, level: 1, xp: 0, gear: 'guard',
        hp: 5000, maxHp: 5000, x: m.station.x + 120, y: m.station.y - 120,
        angle: 0, fireCd: 0, kamikazeCd: 0, respawnTimer: 0,
      },
      cbs: {
        built: false, faction, x: 1770, y: 2580,
        hp: 120000, maxHp: 120000, fireCd: 0,
        modules: { laser: 1, shield: 1, repair: 1 },
      },
      upgrades: { hull: 0, shield: 0, dmg: 0 },
      skylabLevel: 0,
      skylabTimer: 0,
      boosters: {},
      questsDone: {},
      questProgress: { kill: {}, box: 0, gate: 0 },
      redeemedCodes: {},
      mines: [],
      spaceball: null,
      dreadnought: null,
      leviathan: null,
      beacons: [],
      beaconController: null,
      extraEnergy: 20,
      palladium: 0,
      pilotTransit: [],
      gateMaterializer: {
        selectedGate: 'alpha',
        parts: { alpha: 0, beta: 0, gamma: 0, delta: 0, epsilon: 0, zeta: 0, kronos: 0 },
        built: { alpha: 1, beta: 0, gamma: 0, delta: 0, epsilon: 0, zeta: 0, kronos: 0 },
        multiplier: 1,
        lastSpins: [],
      },
      killStreak: 0,
      streakTimer: 0,
      streakBanner: null,
      gateId: 'alpha',
      logs: [{ msg: `Welcome aboard, ${callsign || 'Pilot'}!`, color: '#38bdf8' }],
      auction: this._createAuctionState(),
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
        autoRepairing: false,
        alive: true,
        boosting: false,
      },
      waypoint: null,
      targetId: null,
      autoFire: false,
      autoRocket: false,
      autopilot: false,
      inRadiation: false,
      radiationTimer: 0,
      radiationTick: 0,
      nearbyPortal: null,
      invasionTimer: 75,
      aliens: [],
      pilots: [],
      asteroids: [],
      boxes: [],
      lasers: [],
      projectiles: [],
      event: null,
      gateWave: 0,
      archonTimer: 180,
      pulsarTimer: 90,
      blackHoleWarn: false,
      sectorControl: { mmo: 34, eic: 33, vru: 33 },
    };
    this.state = s;
    this.reclampPlayerVitals();
    this.buildMapEntities(homeMap);
    return s;
  }

  _createAuctionState() {
    const bids = {};
    for (const it of AUCTION_ITEMS) {
      bids[it.id] = { amount: it.startBid, bidder: 'AI_Broker', isPlayer: false };
    }
    return { timeLeft: 60, bids };
  }

  serialize() {
    if (!this.state) return null;
    const s = this.state;
    return JSON.stringify({
      version: s.version,
      callsign: s.callsign,
      faction: s.faction,
      mapId: (MAPS[s.mapId]?.isGate || MAPS[s.mapId]?.isJackpot) ? FACTIONS[s.faction].home : s.mapId,
      level: s.level,
      xp: s.xp,
      honor: s.honor,
      wanted: s.wanted,
      credits: s.credits,
      uridium: s.uridium,
      shipId: s.shipId,
      ownedShips: s.ownedShips,
      skinId: s.skinId,
      ownedSkins: s.ownedSkins,
      activeConfig: s.activeConfig,
      configs: s.configs,
      inventory: s.inventory,
      ammoId: s.ammoId,
      ammo: s.ammo,
      rocketId: s.rocketId,
      rockets: s.rockets,
      launcherId: s.launcherId,
      launcherAmmo: s.launcherAmmo,
      drones: s.drones,
      droneFormation: s.droneFormation,
      ownedFormations: s.ownedFormations,
      droneDesign: s.droneDesign,
      ownedDroneDesigns: s.ownedDroneDesigns,
      logDisks: s.logDisks,
      skills: s.skills,
      pet: s.pet,
      cbs: s.cbs,
      upgrades: s.upgrades,
      skylabLevel: s.skylabLevel,
      boosters: s.boosters,
      questsDone: s.questsDone,
      questProgress: s.questProgress,
      redeemedCodes: s.redeemedCodes,
      immortalMode: !!s.immortalMode,
      autoRocket: !!s.autoRocket,
      autoRetaliate: s.autoRetaliate !== false,
      rsbCombo: !!s.rsbCombo,
      bountyChain: s.bountyChain || 0,
      activeBounty: s.activeBounty || null,
      extraEnergy: s.extraEnergy ?? 20,
      palladium: s.palladium ?? 0,
      gateMaterializer: s.gateMaterializer,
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
      wanted: data.wanted || 0,
      credits: data.credits ?? 12000,
      uridium: data.uridium ?? 350,
      shipId: data.shipId || 'phoenix',
      ownedShips: data.ownedShips || ['phoenix'],
      skinId: data.skinId || 'default',
      ownedSkins: data.ownedSkins || ['default'],
      activeConfig: data.activeConfig === 2 ? 2 : 1,
      configs: data.configs || s.configs,
      inventory: data.inventory || s.inventory,
      ammoId: data.ammoId || 'lcb10',
      ammo: { ...s.ammo, ...(data.ammo || {}) },
      rocketId: data.rocketId || 'plt2026',
      rockets: { ...s.rockets, ...(data.rockets || {}) },
      launcherId: LAUNCHER_ROCKETS[data.launcherId] ? data.launcherId : 'hstrm01',
      launcherAmmo: { ...s.launcherAmmo, ...(data.launcherAmmo || {}) },
      drones: clamp(data.drones || 0, 0, DRONE_DEF.max),
      droneFormation: data.droneFormation || 'standard',
      ownedFormations: data.ownedFormations || ['standard'],
      droneDesign: data.droneDesign || 'none',
      ownedDroneDesigns: data.ownedDroneDesigns || ['none'],
      logDisks: data.logDisks ?? 2,
      skills: { ...s.skills, ...(data.skills || {}) },
      pet: { ...s.pet, ...(data.pet || {}) },
      cbs: { ...s.cbs, ...(data.cbs || {}) },
      upgrades: { ...s.upgrades, ...(data.upgrades || {}) },
      skylabLevel: data.skylabLevel || 0,
      boosters: data.boosters || {},
      questsDone: data.questsDone || {},
      questProgress: { ...s.questProgress, ...(data.questProgress || {}) },
      redeemedCodes: data.redeemedCodes || {},
      immortalMode: !!data.immortalMode,
      autoRocket: !!data.autoRocket,
      autoRetaliate: data.autoRetaliate !== false,
      rsbCombo: !!data.rsbCombo,
      bountyChain: data.bountyChain || 0,
      activeBounty: data.activeBounty || this._rollNextBounty(data.level || 1, data.bountyChain || 0, data.faction || 'mmo'),
      extraEnergy: data.extraEnergy ?? 20,
      palladium: data.palladium ?? 0,
      gateMaterializer: data.gateMaterializer ? {
        selectedGate: data.gateMaterializer.selectedGate || 'alpha',
        parts: { ...s.gateMaterializer.parts, ...(data.gateMaterializer.parts || {}) },
        built: { ...s.gateMaterializer.built, ...(data.gateMaterializer.built || {}) },
        multiplier: data.gateMaterializer.multiplier || 1,
        lastSpins: data.gateMaterializer.lastSpins || [],
      } : s.gateMaterializer,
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

  getFormationDef() {
    return DRONE_FORMATIONS[this.state.droneFormation] || DRONE_FORMATIONS.standard;
  }

  getComputedStats(now = Date.now(), cfgOverride = null) {
    const s = this.state;
    const ship = this.getShipDef();
    const form = this.getFormationDef();
    const design = DRONE_DESIGNS[s.droneDesign] || DRONE_DESIGNS.none;
    const cfgNum = cfgOverride || s.activeConfig;
    const cfg = s.configs[cfgNum] || s.configs[1];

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
    maxShield *= (1 + s.upgrades.shield * UPGRADE_COSTS.shield.bonusPerLvl)
      * form.shdMult
      * design.shdMult
      * (1 + (s.skills.shieldBubble || 0) * 0.10);
    if (this.hasBooster('shd', now)) maxShield *= 1.35;

    let speed = ship.speed;
    for (const eid of cfg.engines) {
      const en = ENGINES.find((x) => x.id === eid);
      if (en) speed += en.speed;
    }
    if (ship.ability === 'speed+10') speed *= 1.1;
    speed *= form.spdMult;
    if (this.hasBooster('spd', now)) speed *= 1.2;
    if (s.afterburnerTimer > 0) speed *= 1.45;
    if (s.slowTimer > 0) speed *= 0.5;

    let baseLaserDmg = 0;
    let maxRange = 330;
    let fireRate = 2.2;
    for (const lid of cfg.lasers) {
      const la = LASERS.find((x) => x.id === lid);
      if (la) {
        baseLaserDmg += la.dmg;
        maxRange = Math.max(maxRange, la.range);
        fireRate = Math.max(fireRate, la.rate);
      }
    }
    baseLaserDmg *= (1 + s.upgrades.dmg * UPGRADE_COSTS.dmg.bonusPerLvl)
      * form.dmgMult
      * design.dmgMult
      * (1 + (s.skills.fatLaser || 0) * 0.08);
    if (this.hasBooster('dmg', now)) baseLaserDmg *= 1.25;

    const lf4Ratio = cfg.lasers.length ? cfg.lasers.filter((id) => id === 'lf4').length / cfg.lasers.length : 0;
    const beamScale = clamp(
      1.0 + (s.upgrades.dmg / UPGRADE_COSTS.dmg.max) * 1.4 + (s.skills.fatLaser || 0) * 0.25 + lf4Ratio * 0.65,
      1.0,
      3.5
    );

    return {
      maxHp: Math.round(maxHp),
      maxShield: Math.round(maxShield),
      shieldRegen: shieldRegen + form.shdRegen,
      shieldAbsorb,
      shieldBypass: form.bypass || 0,
      speed: Math.round(speed),
      baseLaserDmg: Math.round(baseLaserDmg),
      beamScale,
      maxRange,
      fireRate,
    };
  }

  hasBooster(id, now = Date.now()) {
    return (this.state?.boosters?.[id] || 0) > now;
  }

  reclampPlayerVitals(full = false) {
    const s = this.state;
    const st = this.getComputedStats();
    const st1 = this.getComputedStats(Date.now(), 1);
    const st2 = this.getComputedStats(Date.now(), 2);
    const p = s.player;
    s.playerMaxHpHint = st.maxHp;
    s.playerMaxShieldHint = st.maxShield;
    s.playerRangeHint = st.maxRange;
    if (!s.configShields) s.configShields = { 1: st1.maxShield, 2: st2.maxShield };
    if (full) {
      p.hp = st.maxHp;
      p.shield = st.maxShield;
      s.configShields[1] = st1.maxShield;
      s.configShields[2] = st2.maxShield;
      p.energy = p.maxEnergy;
      p.alive = true;
    } else {
      p.hp = clamp(p.hp, 0, st.maxHp);
      p.shield = clamp(p.shield, 0, st.maxShield);
      s.configShields[1] = clamp(s.configShields[1] ?? st1.maxShield, 0, st1.maxShield);
      s.configShields[2] = clamp(s.configShields[2] ?? st2.maxShield, 0, st2.maxShield);
      s.configShields[s.activeConfig] = p.shield;
    }
  }

  isInPeaceZone(x, y, shipFaction, map = MAPS[this.state?.mapId]) {
    // Only Lower maps (X-1..X-4) have safe/peace zones near bases & portals for home-company ships.
    // Upper maps (X-5..X-8), Battle (4-1..4-5), Pirate (5-1..5-3), Blacklight (X-BL), & Specials have NO safe zones!
    if (!map || !map.hasSafeZone || !map.faction || shipFaction !== map.faction) return false;
    if (map.station && dist(x, y, map.station.x, map.station.y) <= 240) return true;
    for (const pt of map.portals || []) {
      if (dist(x, y, pt.x, pt.y) <= 190) return true;
    }
    return false;
  }

  findMapRoute(fromId, toId) {
    if (!MAPS[fromId] || !MAPS[toId]) return [fromId];
    if (fromId === toId) return [fromId];
    const queue = [[fromId]];
    const visited = new Set([fromId]);
    while (queue.length) {
      const path = queue.shift();
      const cur = path[path.length - 1];
      const m = MAPS[cur];
      for (const pt of m?.portals || []) {
        const nxt = pt.to;
        if (!MAPS[nxt] || visited.has(nxt)) continue;
        const nextPath = [...path, nxt];
        if (nxt === toId) return nextPath;
        visited.add(nxt);
        queue.push(nextPath);
      }
    }
    return [fromId, toId];
  }

  getMapBounds(mapId = this.state?.mapId) {
    const m = MAPS[mapId];
    return {
      width: m?.width || WORLD.WIDTH,
      height: m?.height || WORLD.HEIGHT,
    };
  }

  buildMapEntities(mapId) {
    const s = this.state;
    const m = MAPS[mapId];
    const bounds = this.getMapBounds(mapId);
    s.mapId = mapId;
    s.aliens = [];
    s.pilots = [];
    s.asteroids = [];
    s.boxes = [];
    s.lasers = [];
    s.projectiles = [];
    s.mines = [];
    s.spaceball = null;
    s.dreadnought = null;
    s.leviathan = null;
    s.repairPod = null;
    s.tractorBeams = [];
    s.beacons = [];
    s.beaconController = null;
    s.jumpTimer = 0;
    s.jumpTarget = null;
    s.jumpOrigin = null;
    s.jumpIsHomeCpu = false;
    s.groupIds = [];
    s.inRadiation = false;
    s.radiationTimer = 0;
    s.radiationTick = 0;
    s.nearbyPortal = null;
    s.invasionTimer = 75;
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
    } else {
      s.player.x = bounds.width * 0.5;
      s.player.y = bounds.height * 0.5;
    }

    for (let i = 0; i < m.alienCount; i++) {
      const type = m.aliens[Math.floor(this.rng() * m.aliens.length)];
      this.spawnAlien(type);
    }

    // Dedicated Cubikon nests (with orbiting Protegit guard rings)
    if (m.cubikonSpots) {
      for (const spot of m.cubikonSpots) {
        this.spawnCubikonNest(spot.x, spot.y);
      }
    }

    if (m.battleraySpots) {
      for (const spot of m.battleraySpots) {
        this.spawnBattlerayNest(spot.x, spot.y);
      }
    }

    if (m.dreadnought) {
      this.spawnDreadnought(m.dreadnought);
    }

    if (m.leviathan) {
      this.spawnLeviathan(m.leviathan);
    }

    if (m.mindfireSpot) {
      this.spawnAlien('mindfire', m.mindfireSpot.x, m.mindfireSpot.y);
    }

    if (m.emperorSpot) {
      this.spawnAlien('emperor_kristallon', m.emperorSpot.x, m.emperorSpot.y);
    }

    if (m.beacons) {
      s.beacons = m.beacons.map((b) => ({
        id: b.id,
        name: b.name,
        x: b.x,
        y: b.y,
        owner: null,
        progress: 0,
        contesting: null,
      }));
    }

    // Spawn faction AI pilots on non-gate, non-jackpot maps (Jackpot spawns its own 90 ships)
    if (!m.isGate && !m.isJackpot) {
      this._populateMapPilots(m);
      this._materializeTransitingPilots(mapId);
    }

    if (!m.isGate && !m.isJackpot) {
      const boxCount = m.pvpBoxes ? 24 : 12;
      for (let i = 0; i < boxCount; i++) {
        this.spawnBonusBox();
      }
      // Pirate 5-3 Palladium Fog Field (collectible Palladium -> Galaxy Gate Extra Energy)
      if (m.palladiumField) {
        for (let i = 0; i < 26; i++) {
          this.spawnPalladiumCrystal();
        }
      }
    }

    if (m.isGate) {
      this.startGateWave(1);
    }

    // Galactic GPS multi-sector progression
    if (s.gpsDest) {
      if (s.gpsDest === mapId) {
        this.toast(`🧭 GPS Arrived: ${m.name}!`);
        s.gpsDest = null;
        s.gpsRoute = [];
      } else {
        const nextRoute = this.findMapRoute(mapId, s.gpsDest);
        s.gpsRoute = nextRoute.length > 1 ? nextRoute : [];
        if (!s.gpsRoute.length) s.gpsDest = null;
      }
    }

    // Materialize active Galactic Event spawns when entering the event sector
    if (s.galacticEvent && s.galacticEvent.mapId === mapId && !m.isGate && !m.isJackpot) {
      this._ensureGalacticEventSpawns();
    }
  }

  _populateMapPilots(m) {
    const factions = ['mmo', 'eic', 'vru'];
    if (m.faction) {
      // Home map: 3 defenders of home faction + 3 hostile raiders from other companies (50% PRO, 50% Regular)
      for (let i = 0; i < 3; i++) {
        this.spawnRivalPilot(m.faction, 'defender', undefined, undefined, i % 2 === 0);
      }
      const rivals = factions.filter((f) => f !== m.faction);
      for (let i = 0; i < 3; i++) {
        this.spawnRivalPilot(rivals[i % rivals.length], 'hunter', undefined, undefined, i % 2 === 1);
      }
    } else {
      // Neutral/PvP maps: 6 unique pilots across all 3 companies (exact 3 PRO + 3 Regular)
      for (let i = 0; i < 6; i++) {
        const fac = factions[i % 3];
        this.spawnRivalPilot(fac, i % 2 === 0 ? 'hunter' : 'farmer', undefined, undefined, i % 2 === 0);
      }
    }
    // Promote one hostile PRO rival pilot to a High-Value Ace Bounty Commander
    const hostile = this.state.pilots.find((pl) => pl.faction !== this.state.faction && pl.isPro)
      || this.state.pilots.find((pl) => pl.faction !== this.state.faction);
    if (hostile) {
      hostile.isAceBounty = true;
      hostile.isPro = true;
      hostile.callsign = `☠ [ACE·PRO] ${hostile.baseName || hostile.callsign.split(' ').pop()}`;
      hostile.hp = Math.round(hostile.hp * 1.55);
      hostile.maxHp = hostile.hp;
      hostile.shield = Math.round(hostile.shield * 1.55);
      hostile.maxShield = hostile.shield;
      hostile.credits = 75000;
      hostile.uridium = 750;
      hostile.xp = 12000;
      hostile.honor = 3200;
    }
  }

  spawnRivalPilot(faction, role = 'hunter', x, y, forcePro = null) {
    const bounds = this.getMapBounds();
    const isPro = forcePro !== null ? !!forcePro : (this.nextId % 2 === 0);
    const proShips = ['vengeance', 'spearhead', 'hecate', 'goliath', 'aegis', 'citadel'];
    const regShips = ['phoenix', 'liberator', 'piranha', 'bigboy', 'vengeance', 'hecate'];
    const shipPool = isPro ? proShips : regShips;
    const shipId = shipPool[Math.floor(this.rng() * shipPool.length)];
    const ship = SHIPS.find((x) => x.id === shipId) || SHIPS[2];

    const usedNames = new Set((this.state?.pilots || []).map((p) => p.baseName));
    const availNames = RIVAL_CALLSIGNS.filter((n) => !usedNames.has(n));
    const namePool = availNames.length ? availNames : RIVAL_CALLSIGNS;
    const baseName = namePool[Math.floor(this.rng() * namePool.length)];
    const aiTag = isPro ? 'PRO' : AI_ROLES[Math.floor(this.rng() * AI_ROLES.length)];

    const skinPool = isPro ? ['enforcer', 'bastion', 'venom', 'lightning'] : ['default', 'enforcer', 'bastion'];
    const skinId = skinPool[Math.floor(this.rng() * skinPool.length)];
    const primaryAmmo = isPro
      ? (this.rng() < 0.65 ? 'ucb100' : 'mcb50')
      : (['lcb10', 'mcb25', 'mcb50'][Math.floor(this.rng() * 3)]);
    const formation = isPro
      ? (['arrow', 'moth', 'diamond', 'turtle'][Math.floor(this.rng() * 4)])
      : (this.rng() < 0.5 ? 'standard' : 'arrow');
    const drones = isPro ? (3 + Math.floor(this.rng() * 2)) : Math.floor(this.rng() * 3);

    const sx = x ?? (300 + this.rng() * (bounds.width - 600));
    const sy = y ?? (300 + this.rng() * (bounds.height - 600));
    const hpScale = isPro ? 0.50 : 0.35;
    const shdScale = isPro ? 0.48 : 0.30;
    const pilot = {
      id: `plt_${this.nextId++}`,
      isPilot: true,
      isPro,
      aiTag,
      baseName,
      callsign: isPro ? `★ [${faction.toUpperCase()}·PRO] ${baseName}` : `[${faction.toUpperCase()}·${aiTag}] ${baseName}`,
      faction,
      role,
      shipId: ship.id,
      model: ship.model,
      skinId,
      primaryAmmo,
      activeAmmo: primaryAmmo,
      hasSab: isPro || this.rng() < 0.35,
      hasRsb: isPro,
      hasHellstorm: isPro || this.rng() < 0.35,
      drones,
      formation,
      beamScale: isPro ? 2.15 : 1.15,
      skillName: ship.activeName || 'Shield Surge',
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      angle: this.rng() * Math.PI * 2,
      bank: 0,
      hp: Math.round(ship.hp * hpScale),
      maxHp: Math.round(ship.hp * hpScale),
      shield: Math.round(ship.hp * shdScale),
      maxShield: Math.round(ship.hp * shdScale),
      speed: ship.speed * (isPro ? 1.04 : 0.88),
      dmg: Math.round((125 + ship.laserSlots * 36 + drones * 18) * (isPro ? 1.28 : 0.92)),
      size: 28,
      cfg: 1,
      fireCd: 0.4,
      rocketCd: 2 + this.rng() * 3,
      hellstormCd: 5 + this.rng() * 4,
      rsbCd: 2 + this.rng() * 2,
      invulnCd: isPro ? 10 : 18,
      empCd: isPro ? 12 : 24,
      mineCd: isPro ? 11 : 20,
      bombCd: isPro ? 14 : 24,
      cloakCd: isPro ? 14 : 99,
      abilityCd: isPro ? 4 + this.rng() * 4 : 12 + this.rng() * 6,
      afterburnerTimer: 0,
      fortifyTimer: 0,
      invulnTimer: 0,
      empStunTimer: 0,
      slowTimer: 0,
      killStreak: 0,
      wantedLevel: 0,
      cloakTimer: 0,
      inCombatTimer: 0,
      orbitDir: this.rng() < 0.5 ? 1 : -1,
      orbitSwapCd: (isPro ? 1.8 : 3.2) + this.rng() * 2.5,
      credits: (isPro ? 24000 : 11000) + ship.laserSlots * 4000,
      uridium: (isPro ? 140 : 55) + ship.laserSlots * 25,
      xp: (isPro ? 2600 : 1100) + ship.laserSlots * 500,
      honor: (isPro ? 700 : 300) + ship.laserSlots * 120,
      homeMap: FACTIONS[faction]?.home || '1-1',
      assignedMap: this.state?.mapId || (FACTIONS[faction]?.home || '1-1'),
      aiState: 'routine',
      route: null,
      routeIdx: 0,
    };
    this.state.pilots.push(pilot);
    return pilot;
  }

  spawnPalladiumCrystal() {
    const x = 320 + this.rng() * (WORLD.WIDTH - 640);
    const minY = Math.round(WORLD.HEIGHT * 0.62);
    const y = minY + this.rng() * (WORLD.HEIGHT - minY - 180);
    this.state.boxes.push({
      id: `pal_${this.nextId++}`,
      kind: 'palladium',
      x,
      y,
      size: 18,
    });
  }

  exchangePalladium() {
    const s = this.state;
    const batches = Math.floor((s.palladium || 0) / 15);
    if (batches <= 0) {
      this.toast('Need 15 Palladium for 1 Galaxy Gate Extra Energy (farm in 5-3!)');
      return false;
    }
    s.palladium -= batches * 15;
    s.extraEnergy = (s.extraEnergy || 0) + batches;
    this.toast(`💎 Exchanged ${batches * 15} Palladium → +${batches} Extra Energy!`);
    this.log(`Exchanged ${batches * 15} Palladium for +${batches} GG Energy`, '#c084fc');
    return true;
  }

  _schedulePilotBaseRespawn(deadPilot, diedOnMapId) {
    const s = this.state;
    const homeMap = FACTIONS[deadPilot.faction]?.home || '1-1';
    const assignedMap = deadPilot.assignedMap || diedOnMapId || homeMap;
    const homeDef = MAPS[homeMap];
    const station = homeDef?.station || { x: 630, y: 3270 };
    const route = this.findMapRoute(homeMap, assignedMap);

    // Clone the pilot's identity & build, spawning damaged (25% HP, 0 Shield) at their company's home base to repair!
    const rebuilt = {
      ...deadPilot,
      id: `plt_${this.nextId++}`,
      x: station.x + (this.rng() - 0.5) * 90,
      y: station.y + (this.rng() - 0.5) * 90,
      vx: 0,
      vy: 0,
      hp: Math.max(1, Math.round(deadPilot.maxHp * 0.25)),
      shield: 0,
      inCombatTimer: 0,
      invulnTimer: 0,
      cloakTimer: 0,
      empStunTimer: 0,
      slowTimer: 0,
      afterburnerTimer: 0,
      fortifyTimer: 0,
      homeMap,
      assignedMap,
      route,
      routeIdx: 0,
      aiState: 'repairing_at_base',
    };

    if (s.mapId === homeMap) {
      // Player is currently on this pilot's home base map — materialize visibly at the station repairing!
      s.pilots.push(rebuilt);
      this.log(`🔧 ${rebuilt.callsign} respawned at ${homeMap} Home Base to repair`, FACTIONS[rebuilt.faction]?.color || '#38bdf8');
    } else {
      // Track off-screen repair at home base + multi-sector return route back to assignedMap
      if (!Array.isArray(s.pilotTransit)) s.pilotTransit = [];
      s.pilotTransit.push({
        pilot: rebuilt,
        homeMap,
        assignedMap,
        route,
        routeIdx: 0,
        currentMap: homeMap,
        phase: 'repairing',
        timer: 4.5,
      });
      this.log(`📡 ${rebuilt.callsign} respawned at ${homeMap} base (repairing & returning)`, '#94a3b8');
    }
    return rebuilt;
  }

  _materializeTransitingPilots(mapId) {
    const s = this.state;
    const m = MAPS[mapId];
    if (!m || !Array.isArray(s.pilotTransit) || !s.pilotTransit.length) return;
    for (let i = s.pilotTransit.length - 1; i >= 0; i--) {
      const tr = s.pilotTransit[i];
      if (tr.currentMap !== mapId) continue;
      const pl = tr.pilot;
      if (tr.phase === 'repairing' && m.station) {
        pl.x = m.station.x + (this.rng() - 0.5) * 90;
        pl.y = m.station.y + (this.rng() - 0.5) * 90;
        pl.hp = Math.max(1, Math.round(pl.maxHp * 0.45));
        pl.shield = Math.round(pl.maxShield * 0.2);
        pl.aiState = 'repairing_at_base';
      } else {
        const prevMap = tr.routeIdx > 0 ? tr.route[tr.routeIdx - 1] : null;
        const entryPt = (prevMap && m.portals?.find((pt) => pt.to === prevMap)) || m.portals?.[0];
        pl.x = entryPt ? entryPt.x + (this.rng() - 0.5) * 70 : WORLD.WIDTH * 0.5;
        pl.y = entryPt ? entryPt.y + (this.rng() - 0.5) * 70 : WORLD.HEIGHT * 0.5;
        pl.hp = pl.maxHp;
        pl.shield = pl.maxShield;
        pl.routeIdx = tr.routeIdx;
        pl.aiState = tr.routeIdx >= tr.route.length - 1 ? 'routine' : 'returning_to_portal';
      }
      s.pilots.push(pl);
      s.pilotTransit.splice(i, 1);
    }
  }

  updatePilotTransit(dt) {
    const s = this.state;
    if (!Array.isArray(s.pilotTransit) || !s.pilotTransit.length) return;
    const curMap = MAPS[s.mapId];
    for (let i = s.pilotTransit.length - 1; i >= 0; i--) {
      const tr = s.pilotTransit[i];
      tr.timer -= dt;
      if (tr.timer > 0) continue;

      if (tr.phase === 'repairing') {
        tr.pilot.hp = tr.pilot.maxHp;
        tr.pilot.shield = tr.pilot.maxShield;
        if (tr.routeIdx >= tr.route.length - 1) {
          if (s.mapId === tr.currentMap && curMap && !curMap.isGate && !curMap.isJackpot) {
            const st = curMap.station || { x: 630, y: 3270 };
            tr.pilot.x = st.x + 80;
            tr.pilot.y = st.y - 60;
            tr.pilot.aiState = 'routine';
            s.pilots.push(tr.pilot);
          }
          s.pilotTransit.splice(i, 1);
        } else {
          tr.phase = 'traveling';
          tr.timer = 2.6;
        }
      } else {
        // Jump to next map along route
        const prevMap = tr.currentMap;
        tr.routeIdx += 1;
        tr.currentMap = tr.route[tr.routeIdx];
        if (s.mapId === tr.currentMap && curMap && !curMap.isGate && !curMap.isJackpot) {
          const entryPt = curMap.portals?.find((pt) => pt.to === prevMap) || curMap.portals?.[0];
          const pl = tr.pilot;
          pl.hp = pl.maxHp;
          pl.shield = pl.maxShield;
          pl.x = entryPt ? entryPt.x + (this.rng() - 0.5) * 60 : WORLD.WIDTH * 0.5;
          pl.y = entryPt ? entryPt.y + (this.rng() - 0.5) * 60 : WORLD.HEIGHT * 0.5;
          pl.routeIdx = tr.routeIdx;
          pl.aiState = tr.routeIdx >= tr.route.length - 1 ? 'routine' : 'returning_to_portal';
          s.pilots.push(pl);
          this.emit('instantShield', { x: pl.x, y: pl.y, targetId: pl.id, dur: 0.8 });
          if (pl.aiState === 'routine') {
            this.log(`📡 ${pl.callsign} repaired at ${tr.homeMap} and returned via ${prevMap} gate`, FACTIONS[pl.faction]?.color || '#38bdf8');
          }
          s.pilotTransit.splice(i, 1);
        } else if (tr.routeIdx >= tr.route.length - 1) {
          s.pilotTransit.splice(i, 1);
        } else {
          tr.timer = 2.6;
        }
      }
    }
  }

  spawnBattlerayNest(x, y) {
    const br = this.spawnAlien('battleray', x, y, {
      homeX: x, homeY: y,
      protegitTriggered: false, protegitCd: 0, protegitBudget: 12,
      lastHitTimer: 10, orbitPhase: this.rng() * Math.PI * 2,
    });
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      this.spawnAlien('interceptor', x + Math.cos(ang) * 120, y + Math.sin(ang) * 120, {
        ownerCubikonId: br.id, orbitAngle: ang,
      });
    }
    return br;
  }

  spawnDreadnought(cfg) {
    const offsets = [
      { label: 'Shield Gen · Bow L',   dx: -165, dy: -115 },
      { label: 'Shield Gen · Bow R',   dx: 165,  dy: -115 },
      { label: 'Shield Gen · Stern L', dx: -165, dy: 115 },
      { label: 'Shield Gen · Stern R', dx: 165,  dy: 115 },
    ];
    this.state.dreadnought = {
      id: 'dread_core',
      name: cfg.name,
      x: cfg.x,
      y: cfg.y,
      hp: cfg.hp,
      maxHp: cfg.hp,
      alive: true,
      shieldsDown: false,
      fireCd: 1.5,
      nodes: offsets.map((o, idx) => ({
        id: `dread_node_${idx}`,
        name: o.label,
        x: cfg.x + o.dx,
        y: cfg.y + o.dy,
        hp: cfg.nodeHp,
        maxHp: cfg.nodeHp,
        shield: cfg.nodeShield,
        maxShield: cfg.nodeShield,
        alive: true,
      })),
    };
    this.toast(`⚠ ${cfg.name} detected! Destroy its 4 Shield Generators first!`);
    return this.state.dreadnought;
  }

  spawnLeviathan(cfg) {
    const segCount = cfg.segCount || 6;
    const segments = [];
    for (let i = 0; i < segCount; i++) {
      segments.push({
        id: `lev_seg_${i}`,
        name: `Leviathan Segment ${i + 1}`,
        x: cfg.x - (i + 1) * 58,
        y: cfg.y,
        angle: 0,
        hp: cfg.segHp || 28000,
        maxHp: cfg.segHp || 28000,
        shield: 0,
        maxShield: 0,
        alive: true,
        fireCd: 1.0 + i * 0.45,
      });
    }
    this.state.leviathan = {
      id: 'lev_head',
      name: cfg.name || 'ECLIPSE LEVIATHAN',
      x: cfg.x,
      y: cfg.y,
      homeX: cfg.x,
      homeY: cfg.y,
      angle: 0,
      phase: 0,
      hp: cfg.headHp || 220000,
      maxHp: cfg.headHp || 220000,
      shield: cfg.headShield || 65000,
      maxShield: cfg.headShield || 65000,
      alive: true,
      fireCd: 1.2,
      segments,
    };
    this.toast(`🐉 ${this.state.leviathan.name} emerged! Destroy its armored segments to weaken it!`);
    return this.state.leviathan;
  }

  spawnCubikonNest(x, y) {
    const cubi = this.spawnAlien('cubikon', x, y, {
      homeX: x,
      homeY: y,
      protegitTriggered: false,
      protegitCd: 0,
      protegitBudget: 16,
      lastHitTimer: 10,
      orbitPhase: this.rng() * Math.PI * 2,
    });
    // Spawn 4 initial sentinel Protegits orbiting the Cubikon
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      this.spawnAlien('protegit', x + Math.cos(ang) * 110, y + Math.sin(ang) * 110, {
        ownerCubikonId: cubi.id,
        orbitAngle: ang,
      });
    }
    return cubi;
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
      range: 265,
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
    const s = this.state;
    const next = cfgNum === 2 ? 2 : 1;
    if (next === s.activeConfig) return s.activeConfig;
    if (!s.configShields) s.configShields = { 1: null, 2: null };
    // Save current config's independent shield pool before swapping!
    s.configShields[s.activeConfig] = s.player.shield;
    s.activeConfig = next;
    const newSt = this.getComputedStats();
    const savedShield = s.configShields[next];
    s.player.shield = clamp(savedShield != null ? savedShield : newSt.maxShield, 0, newSt.maxShield);
    this.reclampPlayerVitals(false);
    return s.activeConfig;
  }

  getReserveShieldRatio() {
    const s = this.state;
    const other = s.activeConfig === 1 ? 2 : 1;
    const stO = this.getComputedStats(Date.now(), other);
    if (stO.maxShield <= 0) return 0;
    const cur = s.configShields?.[other] ?? stO.maxShield;
    return clamp(cur / stO.maxShield, 0, 1);
  }

  toggleAutoOrbit() {
    this.state.autoOrbit = !this.state.autoOrbit;
    this.toast(`🔄 Auto-Orbit Kiting: ${this.state.autoOrbit ? 'ON' : 'OFF'}`);
    return this.state.autoOrbit;
  }

  toggleRsbCombo() {
    this.state.rsbCombo = !this.state.rsbCombo;
    this.toast(`⚡ RSB-75 Auto-Combo (x4+x6): ${this.state.rsbCombo ? 'ON' : 'OFF'}`);
    return this.state.rsbCombo;
  }

  toggleGroup() {
    const s = this.state;
    if (!Array.isArray(s.groupIds)) s.groupIds = [];
    // Clean dead/missing IDs
    s.groupIds = s.groupIds.filter((id) => s.pilots.some((pl) => pl.id === id && pl.faction === s.faction));
    if (s.groupIds.length > 0) {
      s.groupIds = [];
      this.toast('👥 Disbanded Allied Squad');
      return [];
    }
    const isFfa = s.event?.type === 'jackpot' && s.event.ffa;
    if (isFfa) {
      this.toast('Cannot form squads during FFA!');
      return [];
    }
    // Recruit up to 2 allied AI pilots in current sector (prioritize Aegis healers & PROs!)
    const allies = s.pilots
      .filter((pl) => pl.faction === s.faction)
      .sort((a, b) => {
        const sa = (a.shipId === 'aegis' ? 100 : 0) + (a.isPro ? 40 : 0);
        const sb = (b.shipId === 'aegis' ? 100 : 0) + (b.isPro ? 40 : 0);
        return sb - sa;
      })
      .slice(0, 2);
    if (!allies.length) {
      this.toast('No allied pilots in this sector to recruit');
      return [];
    }
    s.groupIds = allies.map((a) => a.id);
    this.toast(`👥 Squad formed with ${allies.map((a) => a.baseName || a.callsign).join(' & ')}!`);
    this.log(`Formed allied squad (${allies.length} wingmen)`, FACTIONS[s.faction]?.color || '#4ade80');
    return s.groupIds;
  }

  getGroupMembers() {
    const s = this.state;
    if (!s || !Array.isArray(s.groupIds) || !s.groupIds.length) return [];
    return s.groupIds
      .map((id) => s.pilots.find((pl) => pl.id === id && pl.faction === s.faction))
      .filter(Boolean);
  }

  startHomeJump() {
    const s = this.state;
    const p = s.player;
    const home = FACTIONS[s.faction]?.home || '1-1';
    if (!p.alive) return false;
    if (s.mapId === home) {
      this.toast(`Already at ${home} Home Base!`);
      return false;
    }
    if (p.inCombatTimer > 0) {
      this.toast(`Home Jump blocked in combat (${Math.ceil(p.inCombatTimer)}s)`);
      return false;
    }
    if (s.jumpTimer > 0) return true;
    s.jumpTimer = 5.0;
    s.jumpTarget = home;
    s.jumpOrigin = { x: p.x, y: p.y };
    s.jumpIsHomeCpu = true;
    this.emit('warp', { to: home });
    this.toast(`🏠 Free Home Jump CPU → ${home} (5s — stay out of combat!)`);
    return true;
  }

  // --- Galactic GPS Multi-Sector Autopilot ---

  setGpsDestination(targetMapId) {
    const s = this.state;
    const dest = MAPS[targetMapId];
    if (!dest || dest.isGate) return false;
    if (s.mapId === targetMapId) {
      s.gpsDest = null;
      s.gpsRoute = [];
      this.toast(`🧭 Already in ${dest.name}!`);
      return true;
    }
    const route = this.findMapRoute(s.mapId, targetMapId);
    if (!route || route.length < 2) {
      this.toast(`No portal route to ${dest.name}`);
      return false;
    }
    s.gpsDest = targetMapId;
    s.gpsRoute = route;
    s.autopilot = false;
    s.autoOrbit = false;
    s.waypoint = null;
    this.toast(`🧭 GPS locked → ${dest.name} (${route.length - 1} jump${route.length > 2 ? 's' : ''})`);
    this.log(`GPS route: ${route.join(' → ')}`, '#38bdf8');
    return true;
  }

  cancelGps(silent = false) {
    const s = this.state;
    if (!s.gpsDest && (!s.gpsRoute || !s.gpsRoute.length)) return;
    s.gpsDest = null;
    s.gpsRoute = [];
    if (!silent) this.toast('🧭 GPS disengaged');
  }

  // --- Live Kill Feed & WANTED AI Pilots ---

  pushKillFeed(killer, killerFaction, victim, victimFaction, weapon = '⚡') {
    const s = this.state;
    if (!Array.isArray(s.killFeed)) s.killFeed = [];
    s.killFeed.unshift({
      id: `kf_${this.nextId++}`,
      killer,
      killerFaction,
      victim,
      victimFaction,
      weapon,
      mapId: s.mapId,
      age: 0,
    });
    if (s.killFeed.length > 5) s.killFeed.length = 5;
  }

  // --- Infinite Chain Bounties & HUD Quest Tracker ---

  _rollNextBounty(level = 1, chain = 0, faction = 'mmo') {
    const facIdx = faction === 'mmo' ? 1 : faction === 'eic' ? 2 : 3;
    const scale = 1 + chain * 0.22 + Math.max(0, level - 1) * 0.14;
    const pool = [
      { kind: 'alien', target: 'any', titleEn: `Destroy ${4 + Math.min(6, chain)} Aliens`, titleIt: `Distruggi ${4 + Math.min(6, chain)} Alieni`, goal: 4 + Math.min(6, chain), hint: `${facIdx}-2` },
      { kind: 'box', target: 'any', titleEn: `Collect ${3 + Math.min(5, chain)} Bonus Boxes`, titleIt: `Raccogli ${3 + Math.min(5, chain)} Bonus Box`, goal: 3 + Math.min(5, chain), hint: '4-1' },
      { kind: 'pilot', target: 'any', titleEn: `Eliminate ${2 + Math.min(4, Math.floor(chain / 2))} Rival Pilots`, titleIt: `Affonda ${2 + Math.min(4, Math.floor(chain / 2))} Piloti Nemici`, goal: 2 + Math.min(4, Math.floor(chain / 2)), hint: '4-4' },
      { kind: 'boss', target: 'any', titleEn: 'Destroy 1 Cubikon or Boss', titleIt: 'Distruggi 1 Cubikon o Boss', goal: 1, hint: `${facIdx}-6` },
    ];
    const picked = pool[chain % pool.length];
    return {
      id: `bounty_${chain + 1}`,
      chain: chain + 1,
      kind: picked.kind,
      target: picked.target,
      titleEn: picked.titleEn,
      titleIt: picked.titleIt,
      hint: picked.hint,
      progress: 0,
      goal: picked.goal,
      reward: {
        credits: Math.round(9000 * scale),
        uridium: Math.round(220 * scale),
        xp: Math.round(2800 * scale),
        ee: 3 + Math.min(7, chain),
        disks: (chain + 1) % 3 === 0 ? 2 : 0,
      },
    };
  }

  recordBountyProgress(kind, amount = 1) {
    const s = this.state;
    const b = s?.activeBounty;
    if (!b || b.progress >= b.goal) return;
    if (b.kind !== kind) return;
    b.progress = Math.min(b.goal, b.progress + amount);
    if (b.progress >= b.goal) {
      this.toast(`🎁 Bounty ready to claim: ${b.titleEn}!`);
    }
  }

  claimActiveBounty() {
    const s = this.state;
    const b = s?.activeBounty;
    if (!b || b.progress < b.goal) return false;
    s.credits += b.reward.credits;
    s.uridium += b.reward.uridium;
    s.extraEnergy += b.reward.ee;
    if (b.reward.disks) s.logDisks += b.reward.disks;
    this.addXp(b.reward.xp);
    s.bountyChain = (s.bountyChain || 0) + 1;
    this.emit('levelUp', { level: s.level });
    const dStr = b.reward.disks ? ` · +${b.reward.disks} Disks` : '';
    this.toast(`🎁 Bounty #${b.chain} claimed! +${b.reward.uridium} URI · +${b.reward.ee} EE${dStr}`);
    this.log(`Bounty #${b.chain} complete (+${b.reward.uridium} URI, +${b.reward.ee} EE)`, '#facc15');
    s.activeBounty = this._rollNextBounty(s.level, s.bountyChain, s.faction);
    return true;
  }

  getHudQuestSummary() {
    const s = this.state;
    if (!s) return null;
    const b = s.activeBounty;
    if (b) {
      return {
        source: 'bounty',
        chain: b.chain,
        titleEn: b.titleEn,
        titleIt: b.titleIt,
        progress: b.progress,
        goal: b.goal,
        ready: b.progress >= b.goal,
        hint: b.hint,
        rewardUri: b.reward.uridium,
        rewardEe: b.reward.ee,
      };
    }
    return null;
  }

  // --- Automated Rotating Galactic Events ---

  triggerGalacticEvent(forceType = null) {
    const s = this.state;
    const facIdx = s.faction === 'mmo' ? 1 : s.faction === 'eic' ? 2 : 3;
    const defs = [
      {
        id: 'crazy_cubikon',
        name: 'CRAZY CUBIKON (2.5×)',
        icon: '🧊',
        mapId: `${facIdx}-6`,
        duration: 85,
        rewardMult: 2.5,
        desc: 'Extra Cubikon hives spawned with 2.5× rewards!',
      },
      {
        id: 'spaceball_live',
        name: 'SPACEBALL LIVE',
        icon: '⚽',
        mapId: '4-4',
        duration: 95,
        rewardMult: 1.5,
        desc: 'Push the Spaceball into your faction portal in 4-4!',
      },
      {
        id: 'boss_hunt',
        name: 'EMPEROR BOSS HUNT (2×)',
        icon: '👑',
        mapId: '4-4',
        duration: 85,
        rewardMult: 2.0,
        desc: 'Emperor Kristallon sighted in 4-4 — 2× sector rewards!',
      },
    ];
    const picked = forceType
      ? (defs.find((d) => d.id === forceType) || defs[0])
      : defs[Math.floor(this.rng() * defs.length)];
    s.galacticEvent = {
      ...picked,
      timeLeft: picked.duration,
    };
    s.nextGalacticEventTimer = picked.duration + 55;
    if (s.mapId === picked.mapId) {
      this._ensureGalacticEventSpawns();
    }
    this.toast(`${picked.icon} GALACTIC EVENT: ${picked.name} in ${picked.mapId}!`);
    this.log(`Galactic Event: ${picked.name} (${picked.mapId})`, '#facc15');
    return s.galacticEvent;
  }

  _ensureGalacticEventSpawns() {
    const s = this.state;
    const ev = s.galacticEvent;
    if (!ev || s.mapId !== ev.mapId) return;
    const bounds = this.getMapBounds();
    if (ev.id === 'crazy_cubikon') {
      const cubis = s.aliens.filter((a) => a.typeId === 'cubikon').length;
      if (cubis < 3) {
        this.spawnCubikonNest(bounds.width * 0.35, bounds.height * 0.42);
        this.spawnCubikonNest(bounds.width * 0.65, bounds.height * 0.58);
      }
    } else if (ev.id === 'boss_hunt') {
      if (!s.aliens.some((a) => a.typeId === 'emperor_kristallon')) {
        this.spawnAlien('emperor_kristallon', bounds.width * 0.5, bounds.height * 0.45);
      }
    } else if (ev.id === 'spaceball_live') {
      if (!s.spaceball) {
        s.event = { type: 'spaceball', goals: { mmo: 0, eic: 0, vru: 0 } };
        s.spaceball = { x: bounds.width * 0.5, y: bounds.height * 0.5, vx: 0, vy: 0, hp: 999999 };
      }
    }
  }

  goToGalacticEvent() {
    const s = this.state;
    const ev = s.galacticEvent;
    if (!ev || !s.player.alive) return false;
    if (s.mapId === ev.mapId) {
      this._ensureGalacticEventSpawns();
      const target = s.spaceball
        || s.aliens.find((a) => a.typeId === 'emperor_kristallon' || a.typeId === 'cubikon');
      if (target) {
        s.waypoint = { x: target.x, y: target.y };
        this.toast(`${ev.icon} Heading straight to ${ev.name}!`);
      }
      return true;
    }
    if (s.player.inCombatTimer > 0) {
      return this.setGpsDestination(ev.mapId);
    }
    // Out of combat: fast 3s Event Warp directly into the event sector!
    s.jumpTimer = 3.0;
    s.jumpTarget = ev.mapId;
    s.jumpOrigin = { x: s.player.x, y: s.player.y };
    s.jumpIsHomeCpu = false;
    this.emit('warp', { to: ev.mapId });
    this.toast(`${ev.icon} Event Warp → ${MAPS[ev.mapId]?.name || ev.mapId} (3s)`);
    return true;
  }

  selectAmmo(ammoId) {
    if (AMMO.some((a) => a.id === ammoId)) {
      this.state.ammoId = ammoId;
      if (ammoId === 'rsb75' && this.state.rsbCd <= 0 && (this.state.ammo.rsb75 || 0) > 0) {
        this.state.player.fireCd = 0; // Immediate x6 RSB burst on switch
      }
    }
  }

  buyFormation(formId) {
    const s = this.state;
    const def = DRONE_FORMATIONS[formId];
    if (!def) return false;
    if (s.ownedFormations.includes(formId)) {
      s.droneFormation = formId;
      this.reclampPlayerVitals(false);
      return true;
    }
    if (!this.spend(def.cost, 'uridium')) return false;
    s.ownedFormations.push(formId);
    s.droneFormation = formId;
    this.reclampPlayerVitals(false);
    return true;
  }

  buySkin(skinId) {
    const s = this.state;
    const def = SHIP_SKINS[skinId];
    if (!def) return false;
    if (s.ownedSkins.includes(skinId)) {
      s.skinId = skinId;
      return true;
    }
    if (!this.spend(def.cost, 'uridium')) return false;
    s.ownedSkins.push(skinId);
    s.skinId = skinId;
    return true;
  }

  redeemCode(rawCode) {
    const s = this.state;
    const code = String(rawCode || '').trim().toUpperCase();
    const def = REDEEM_CODES[code];
    if (!def) return { ok: false, reason: 'invalid' };
    if (s.redeemedCodes[code]) return { ok: false, reason: 'used' };
    s.redeemedCodes[code] = true;
    if (def.credits) s.credits += def.credits;
    if (def.uridium) s.uridium += def.uridium;
    if (def.xp) {
      this.addXp(def.xp);
      this.toast(`⭐ Code ${code} redeemed! +1,000,000 EXP (Level ${s.level})`);
      this.log(`Redeemed ${code}: +1,000,000 EXP → Level ${s.level}`, '#facc15');
    } else if (def.immortal) {
      s.immortalMode = true;
      this.reclampPlayerVitals(true);
      this.toast('∞ IMMORTALITY MODE ACTIVATED — You can never die!');
      this.log('Code IMMORTAL activated: Immortality ON', '#facc15');
    } else {
      this.toast(`Code ${code} redeemed! +1B CR & +1B URI`);
      this.log(`Redeemed ${code}: +1,000,000,000 CR & URI`, '#facc15');
    }
    this.emit('levelUp', { level: s.level });
    return { ok: true, def };
  }

  jumpToMap(mapId) {
    const s = this.state;
    const dest = MAPS[mapId];
    if (!dest || dest.isGate || dest.isJackpot) return false;
    if (s.level < dest.reqLevel) {
      this.toast(`Requires Level ${dest.reqLevel}`);
      return false;
    }
    if (!this.spend(50, 'uridium')) return false;
    s.event = null;
    this.emit('warp', { to: dest.id });
    this.buildMapEntities(dest.id);
    this.log(`Jump CPU → ${dest.name}`, '#38bdf8');
    return true;
  }

  placeAuctionBid(itemId) {
    const s = this.state;
    const bidRec = s.auction.bids[itemId];
    if (!bidRec) return false;
    const nextBid = bidRec.amount + 25000;
    if (!this.spend(nextBid, 'credits')) return false;
    bidRec.amount = nextBid;
    bidRec.bidder = s.callsign;
    bidRec.isPlayer = true;
    this.log(`Auction bid: ${nextBid.toLocaleString()} CR on ${itemId}`, '#facc15');
    return true;
  }

  useInstantShield(fromExt = false) {
    const s = this.state;
    const p = s.player;
    if (!p.alive || (!fromExt && s.shieldCd > 0)) return false;
    s.shieldCd = 22;
    p.invulnTimer = 4.0;
    this.emit('instantShield', { x: p.x, y: p.y, targetId: 'player', dur: 4.0 });
    this.toast('🛡️ Instant Shield active (4s)!');
    return true;
  }

  useSmartbomb(fromExt = false) {
    const s = this.state;
    const p = s.player;
    if (!p.alive || (!fromExt && s.bombCd > 0)) return false;
    s.bombCd = 25;
    const mineMult = 1 + (s.skills.mineExpert || 0) * 0.20;
    const rad = Math.round(360 * (1 + (s.skills.mineExpert || 0) * 0.08));
    this.emit('smartbomb', { x: p.x, y: p.y, radius: rad });
    for (const a of [...s.aliens]) {
      if (dist(p.x, p.y, a.x, a.y) <= rad) {
        this.damageAlien(a, Math.max(1, Math.round(a.hp * 0.20 * mineMult)), 'nuke');
      }
    }
    const isFfa = s.event?.type === 'jackpot' && s.event.ffa;
    for (const pl of [...s.pilots]) {
      if ((isFfa || pl.faction !== s.faction) && dist(p.x, p.y, pl.x, pl.y) <= rad) {
        this.damageRivalPilot(pl, Math.max(1, Math.round(pl.hp * 0.20 * mineMult)), 'nuke');
      }
    }
    return true;
  }

  useCloak() {
    const s = this.state;
    const p = s.player;
    if (!p.alive || s.cloakCd > 0) return false;
    s.cloakCd = 20;
    p.cloakTimer = 6.0;
    this.toast('👻 Cloak Field active (6s)');
    return true;
  }

  useRepairBot() {
    const s = this.state;
    const p = s.player;
    const m = MAPS[s.mapId];
    if (!p.alive) return false;
    if (m.station && dist(p.x, p.y, m.station.x, m.station.y) <= 240) {
      const st = this.getComputedStats();
      p.hp = st.maxHp;
      p.shield = st.maxShield;
      this.emit('pickup', { x: p.x, y: p.y });
      return true;
    }
    if (s.repairCd > 0) return false;
    s.repairCd = 16;
    p.repairTimer = 5.0;
    this.toast('🔧 Repair Bot active (+50% HP over 5s)');
    return true;
  }

  useShipAbility() {
    const s = this.state;
    const p = s.player;
    if (!p.alive || s.abilityCd > 0) return false;
    const ship = this.getShipDef();
    const st = this.getComputedStats();
    s.abilityCd = 24;

    if (ship.id === 'vengeance' || ship.id === 'piranha') {
      s.afterburnerTimer = 5.0;
      this.toast(`⚡ ${ship.activeName}! (+45% speed, 5s)`);
    } else if (ship.id === 'aegis') {
      s.repairPod = { x: p.x, y: p.y, faction: s.faction, life: 8.0, radius: 260 };
      this.emit('pickup', { x: p.x, y: p.y });
      this.toast('💚 Aegis Repair Pod deployed (8s AOE Hull & Shield Heal)!');
    } else if (ship.id === 'spearhead') {
      const radius = 440;
      this.emit('empPulse', { x: p.x, y: p.y, radius });
      let hit = 0;
      for (const pl of s.pilots) {
        if (pl.faction !== s.faction && dist(p.x, p.y, pl.x, pl.y) <= radius) {
          pl.cloakTimer = 0;
          pl.invulnTimer = 0;
          pl.empStunTimer = 3.5;
          pl.invulnCd = Math.max(pl.invulnCd, 10);
          pl.bombCd = Math.max(pl.bombCd, 10);
          hit++;
        }
      }
      this.toast(`📡 JAMX Disruption! (${hit} hostiles stripped & scrambled)`);
    } else if (ship.id === 'citadel' || ship.id === 'bigboy') {
      s.fortifyTimer = 6.0;
      p.shield = Math.min(st.maxShield, p.shield + Math.round(st.maxShield * 0.35));
      this.emit('instantShield', { x: p.x, y: p.y, targetId: 'player', dur: 2.0 });
      this.toast(`🛡️ ${ship.activeName}! (-50% damage, 6s)`);
    } else if (ship.id === 'goliath' || ship.id === 'hecate') {
      const tgt = s.aliens.find((a) => a.id === s.targetId) || s.pilots.find((pl) => pl.id === s.targetId);
      if (tgt) {
        const burst = Math.round(st.baseLaserDmg * 5.5);
        if (tgt.shield > 0) tgt.shield = Math.round(tgt.shield * 0.7);
        if (tgt.isPilot) this.damageRivalPilot(tgt, burst, 'nuke', 0.3);
        else this.damageAlien(tgt, burst, 'nuke', 0.3);
        s.lasers.push({ x0: p.x, y0: p.y, x1: tgt.x, y1: tgt.y, color: '#facc15', life: 0.25, scale: 3.2 });
        this.emit('laser', { color: '#facc15', ammoId: 'rsb75', beamScale: 3.2 });
      }
      this.toast(`☢️ ${ship.activeName} fired!`);
    } else {
      p.shield = st.maxShield;
      this.emit('pickup', { x: p.x, y: p.y });
      this.toast(`✨ ${ship.activeName}! Shield 100%`);
    }
    return true;
  }

  tryJumpPortal() {
    const s = this.state;
    const m = MAPS[s.mapId];
    const p = s.player;
    if (s.jumpTimer > 0) return true;
    for (const portal of m.portals) {
      if (dist(p.x, p.y, portal.x, portal.y) <= 135) {
        const dest = MAPS[portal.to];
        if (!dest) return false;
        if (s.level < dest.reqLevel) {
          this.toast(`Requires Level ${dest.reqLevel}`);
          return false;
        }
        s.jumpTimer = 3.0;
        s.jumpTarget = dest.id;
        s.jumpOrigin = { x: portal.x, y: portal.y };
        s.jumpIsHomeCpu = false;
        this.emit('warp', { to: dest.id });
        this.toast(`⬡ Jump sequence started → ${dest.name} (3s)`);
        return true;
      }
    }
    return false;
  }

  repairAtStation() {
    return this.useRepairBot();
  }

  toggleAutoRocket() {
    this.state.autoRocket = !this.state.autoRocket;
    this.toast(this.state.autoRocket ? '🚀 Auto-Rocket CPU: ON' : '🚀 Auto-Rocket CPU: OFF');
    return this.state.autoRocket;
  }

  triggerSectorEvent(kind = null) {
    const s = this.state;
    const m = MAPS[s.mapId];
    if (!m || m.isGate || m.isJackpot) return null;
    const pick = kind || (this.rng() < 0.55 ? 'invasion' : 'boxRain');
    if (pick === 'invasion') {
      const ex = WORLD.WIDTH * 0.25 + this.rng() * WORLD.WIDTH * 0.5;
      const ey = WORLD.HEIGHT * 0.25 + this.rng() * WORLD.HEIGHT * 0.5;
      this.spawnAlien('emperor_kristallon', ex, ey);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        this.spawnAlien('kristallin', ex + Math.cos(a) * 120, ey + Math.sin(a) * 120);
      }
      this.emit('pulsar', { x: ex, y: ey });
      this.toast('👑 INVASION ALERT: Emperor Kristallon warped into the sector!');
      this.log(`Invasion: Emperor Kristallon in ${s.mapId}!`, '#facc15');
      return 'invasion';
    }
    for (let i = 0; i < 10; i++) {
      s.boxes.push({
        id: `box_${this.nextId++}`,
        kind: 'pirateBootyBox',
        x: 320 + this.rng() * (WORLD.WIDTH - 640),
        y: 320 + this.rng() * (WORLD.HEIGHT - 640),
        size: 20,
      });
    }
    this.toast('🌠 BONUS BOX RAIN: 10 Golden Booty Boxes dropped in sector!');
    this.log(`Bonus Box Rain in ${s.mapId}!`, '#38bdf8');
    return 'boxRain';
  }

  quickAttack() {
    const s = this.state;
    const p = s.player;
    if (!p.alive) return null;
    const m = MAPS[s.mapId];
    const isFfa = s.event?.type === 'jackpot' && s.event.ffa;

    let best = null;
    let bestDist = Infinity;

    const consider = (id, x, y, label) => {
      const d = dist(p.x, p.y, x, y);
      if (d < bestDist) {
        bestDist = d;
        best = { id, label, dist: d };
      }
    };

    for (const pl of s.pilots) {
      if (!isFfa && pl.faction === s.faction) continue;
      if (pl.cloakTimer > 0) continue;
      if (this.isInPeaceZone(pl.x, pl.y, pl.faction, m)) continue;
      consider(pl.id, pl.x, pl.y, pl.callsign);
    }

    for (const a of s.aliens) {
      consider(a.id, a.x, a.y, a.name);
    }

    if (s.dreadnought?.alive) {
      const dn = s.dreadnought;
      if (!dn.shieldsDown) {
        for (const nd of dn.nodes) {
          if (nd.alive) consider(nd.id, nd.x, nd.y, nd.name);
        }
      } else {
        consider(dn.id, dn.x, dn.y, dn.name);
      }
    }

    if (s.leviathan?.alive) {
      const lv = s.leviathan;
      const aliveSegs = lv.segments.filter((sg) => sg.alive);
      if (aliveSegs.length > 0) {
        for (const sg of aliveSegs) consider(sg.id, sg.x, sg.y, sg.name);
      } else {
        consider(lv.id, lv.x, lv.y, lv.name);
      }
    }

    if (!best) {
      this.toast('🎯 No hostile targets nearby');
      return null;
    }

    const changed = s.targetId !== best.id;
    s.targetId = best.id;
    s.autoFire = true;
    if (changed) {
      this.toast(`🎯 Locked: ${best.label}`);
    }
    return best;
  }

  fireEmp(fromExt = false) {
    const s = this.state;
    const p = s.player;
    if (!p.alive || (!fromExt && s.empCd > 0)) return false;
    s.empCd = 22;
    const radius = 400;
    this.emit('empPulse', { x: p.x, y: p.y, radius });
    for (const pl of s.pilots) {
      if (dist(p.x, p.y, pl.x, pl.y) <= radius) {
        pl.empStunTimer = 3.0;
        pl.cloakTimer = 0;
      }
    }
    this.toast('EMP-01 Pulse! Enemy locks scrambled');
    return true;
  }

  dropMine(kind = 'acm01', ownerFaction = null, x = null, y = null, isPlayer = true) {
    const s = this.state;
    const p = s.player;
    if (isPlayer) {
      if (!p.alive || s.mineCd > 0) return false;
      s.mineCd = 6.0;
    }
    s.mines.push({
      id: `mine_${this.nextId++}`,
      kind,
      faction: ownerFaction || s.faction,
      isPlayer,
      x: x ?? p.x,
      y: y ?? p.y,
      armTimer: 0.9,
      life: 25,
    });
    this.emit('pickup', { x: x ?? p.x, y: y ?? p.y });
    return true;
  }

  buyPet() {
    const s = this.state;
    if (s.pet.owned) return true;
    if (!this.spend(5000, 'uridium')) return false;
    s.pet.owned = true;
    s.pet.x = s.player.x + 50;
    s.pet.y = s.player.y + 50;
    s.pet.hp = s.pet.maxHp;
    this.toast('P.E.T. 10 Activated!');
    return true;
  }

  setPetGear(gear) {
    const s = this.state;
    if (!s.pet.owned || !PET_GEARS.some((g) => g.id === gear)) return false;
    s.pet.gear = gear;
    return true;
  }

  upgradeSkill(skillId) {
    const s = this.state;
    const def = PILOT_SKILLS.find((x) => x.id === skillId);
    if (!def) return false;
    const cur = s.skills[skillId] || 0;
    if (cur >= def.max || s.logDisks < def.costDisks) return false;
    s.logDisks -= def.costDisks;
    s.skills[skillId] = cur + 1;
    this.reclampPlayerVitals(false);
    return true;
  }

  buyDroneDesign(designId) {
    const s = this.state;
    const def = DRONE_DESIGNS[designId];
    if (!def) return false;
    if (s.ownedDroneDesigns.includes(designId)) {
      s.droneDesign = designId;
      this.reclampPlayerVitals(false);
      return true;
    }
    if (!this.spend(def.cost, 'uridium')) return false;
    s.ownedDroneDesigns.push(designId);
    s.droneDesign = designId;
    this.reclampPlayerVitals(false);
    return true;
  }

  buildCbs() {
    const s = this.state;
    if (s.cbs.built) return true;
    if (!this.spend(100000, 'credits')) return false;
    s.cbs.built = true;
    s.cbs.faction = s.faction;
    s.cbs.hp = s.cbs.maxHp;
    this.toast('Clan Battle Station built in Sector 4-4!');
    this.log(`CBS constructed for ${s.faction.toUpperCase()} in 4-4`, '#facc15');
    return true;
  }

  upgradeCbsModule(mod) {
    const s = this.state;
    if (!s.cbs.built || s.cbs.modules[mod] == null) return false;
    const lvl = s.cbs.modules[mod];
    if (lvl >= 5) return false;
    if (!this.spend(35000 * lvl, 'credits')) return false;
    s.cbs.modules[mod] = lvl + 1;
    return true;
  }

  startSpaceball() {
    const s = this.state;
    this.buildMapEntities('4-4');
    s.event = { type: 'spaceball', goals: { mmo: 0, eic: 0, vru: 0 } };
    s.spaceball = { x: WORLD.WIDTH * 0.5, y: WORLD.HEIGHT * 0.5, vx: 0, vy: 0, hp: 999999 };
    this.toast('SPACEBALL EVENT! Push the ball into your faction portal in 4-4!');
    this.log('Spaceball spawned in 4-4!', '#facc15');
    return true;
  }

  fireRocket() {
    const s = this.state;
    const p = s.player;
    if (!p.alive || s.rocketCd > 0) return false;
    const count = s.rockets[s.rocketId] || 0;
    if (count <= 0) return false;
    const isFfa = s.event?.type === 'jackpot' && s.event.ffa;
    const target = s.aliens.find((a) => a.id === s.targetId)
      || s.pilots.find((pl) => pl.id === s.targetId && (isFfa || pl.faction !== s.faction));
    if (!target) return false;
    const def = ROCKETS[s.rocketId];
    if (dist(p.x, p.y, target.x, target.y) > 480) return false;

    s.rockets[s.rocketId] = count - 1;
    s.rocketCd = def.cd;
    p.cloakTimer = 0;
    const baseAng = Math.atan2(target.y - p.y, target.x - p.x);
    s.projectiles.push({
      id: `rkt_${this.nextId++}`,
      x: p.x,
      y: p.y,
      vx: Math.cos(baseAng) * 260,
      vy: Math.sin(baseAng) * 260,
      targetId: target.id,
      speed: 270,
      dmg: def.dmg,
      shieldDrain: 0,
      color: def.color,
      life: 3.5,
      trail: [],
    });
    this.emit('rocket', { x: p.x, y: p.y });
    return true;
  }

  selectLauncherAmmo(id) {
    if (!LAUNCHER_ROCKETS[id]) return false;
    this.state.launcherId = id;
    return true;
  }

  buyLauncherAmmo(id) {
    const def = LAUNCHER_ROCKETS[id];
    if (!def || !this.spend(def.cost, def.cur)) return false;
    this.state.launcherAmmo[id] = (this.state.launcherAmmo[id] || 0) + def.pack;
    return true;
  }

  fireHellstorm() {
    const s = this.state;
    const p = s.player;
    if (!p.alive || s.launcherLoaded <= 0) return false;
    const isFfa = s.event?.type === 'jackpot' && s.event.ffa;
    const dn = s.dreadnought?.alive ? s.dreadnought : null;
    const lv = s.leviathan?.alive ? s.leviathan : null;
    const target = (dn && s.targetId === dn.id ? dn : null)
      || (dn ? dn.nodes.find((n) => n.alive && n.id === s.targetId) : null)
      || (lv && s.targetId === lv.id ? lv : null)
      || (lv ? lv.segments.find((sg) => sg.alive && sg.id === s.targetId) : null)
      || s.aliens.find((a) => a.id === s.targetId)
      || s.pilots.find((pl) => pl.id === s.targetId && (isFfa || pl.faction !== s.faction));
    if (!target) return false;
    if (dist(p.x, p.y, target.x, target.y) > 540) return false;

    const def = LAUNCHER_ROCKETS[s.launcherId] || LAUNCHER_ROCKETS.hstrm01;
    const count = s.launcherLoaded;
    s.launcherLoaded = 0;
    s.launcherReloadTimer = 0;
    p.cloakTimer = 0;

    const baseAng = Math.atan2(target.y - p.y, target.x - p.x);
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) * 0.34;
      const launchAng = baseAng + spread;
      s.projectiles.push({
        id: `hst_${this.nextId++}`,
        x: p.x,
        y: p.y,
        vx: Math.cos(launchAng) * 240,
        vy: Math.sin(launchAng) * 240,
        targetId: target.id,
        speed: 310,
        dmg: def.dmg,
        shieldDrain: def.shieldDrain || 0,
        isHellstorm: true,
        color: def.color,
        life: 4.0,
        trail: [],
      });
    }
    this.emit('rocket', { x: p.x, y: p.y, salvo: count });
    this.toast(`🔥 HST-2 Hellstorm! ${count}× ${def.name.split(' ')[0]} salvo!`);
    return true;
  }

  respawnPlayer() {
    const s = this.state;
    const home = FACTIONS[s.faction].home;
    s.event = null;
    this.buildMapEntities(home);
    this.reclampPlayerVitals(true);
    this.toast(`🏠 Respawned at ${home} Home Base — Hull & Shields repaired!`);
    this.log(`Respawned at ${home} Home Base with full repairs.`, FACTIONS[s.faction]?.color || '#38bdf8');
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
    const prevMaxShd = kind === 'shields' ? this.getComputedStats().maxShield : 0;
    cfg[kind].push(itemId);
    if (kind === 'shields' && (s.player.inCombatTimer || 0) <= 0) {
      const nextMaxShd = this.getComputedStats().maxShield;
      s.player.shield = Math.min(nextMaxShd, s.player.shield + Math.max(0, nextMaxShd - prevMaxShd));
    }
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

  startGalaxyGate(gateId = 'alpha') {
    const g = GALAXY_GATES[gateId] || GALAXY_GATES.alpha;
    this.state.gateId = g.id;
    this.state.event = { type: 'gate', gateId: g.id };
    this.buildMapEntities('gg-alpha');
    return true;
  }

  enterBuiltGate(gateId) {
    const s = this.state;
    const g = GALAXY_GATES[gateId];
    if (!g) return false;
    const gm = s.gateMaterializer;
    if ((gm.built[gateId] || 0) <= 0) {
      this.toast(`Build ${g.name} first using the Gate Machine!`);
      return false;
    }
    gm.built[gateId] -= 1;
    return this.startGalaxyGate(gateId);
  }

  spinGateMachine(gateId = null, count = 1, useUridium = true) {
    const s = this.state;
    const gm = s.gateMaterializer;
    const targetId = GALAXY_GATES[gateId] ? gateId : (gm.selectedGate || 'alpha');
    gm.selectedGate = targetId;
    const g = GALAXY_GATES[targetId];
    const results = [];
    let piecesGained = 0;
    let gatesBuilt = 0;

    for (let i = 0; i < count; i++) {
      if (s.extraEnergy > 0) {
        s.extraEnergy -= 1;
      } else if (useUridium && this.spend(100, 'uridium')) {
        // Paid 100 URI for spin
      } else {
        break;
      }

      const r = this.rng();
      let label = '';
      let kind = 'loot';
      if (r < 0.52) {
        const gain = gm.multiplier || 1;
        gm.multiplier = 1;
        gm.parts[targetId] = (gm.parts[targetId] || 0) + gain;
        piecesGained += gain;
        label = gain > 1 ? `🧩 +${gain} ${g.id.toUpperCase()} Parts (×${gain}!)` : `🧩 +1 ${g.id.toUpperCase()} Part`;
        kind = 'part';
        while (gm.parts[targetId] >= g.parts) {
          gm.parts[targetId] -= g.parts;
          gm.built[targetId] = (gm.built[targetId] || 0) + 1;
          gatesBuilt += 1;
          this.toast(`🌀 ${g.name} BUILT & READY TO ENTER!`);
          this.log(`Built ${g.name} in Gate Materializer!`, '#facc15');
          this.emit('levelUp', { level: s.level });
        }
      } else if (r < 0.64) {
        gm.multiplier = Math.min(5, (gm.multiplier || 1) + 1);
        s.ammo.ucb100 = (s.ammo.ucb100 || 0) + 250;
        label = `⚡ Duplicate → ×${gm.multiplier} Mult + 250 UCB-100`;
        kind = 'mult';
      } else if (r < 0.76) {
        s.ammo.rsb75 = (s.ammo.rsb75 || 0) + 35;
        label = '🔥 +35 RSB-75 (×6)';
      } else if (r < 0.86) {
        s.ammo.ucb100 = (s.ammo.ucb100 || 0) + 120;
        label = '💎 +120 UCB-100 (×4)';
      } else if (r < 0.92) {
        s.rockets.plt2021 = (s.rockets.plt2021 || 0) + 15;
        label = '🚀 +15 PLT-2021 Rockets';
      } else if (r < 0.97) {
        s.logDisks += 2;
        label = '💿 +2 Log-Disks';
      } else {
        s.uridium += 1500;
        s.credits += 50000;
        label = '🎰 JACKPOT! +1,500 URI & +50k CR';
        kind = 'jackpot';
      }
      results.push({ label, kind });
      gm.lastSpins.unshift({ label, kind });
      if (gm.lastSpins.length > 8) gm.lastSpins.pop();
    }

    if (results.length > 0) {
      this.emit('jackpotSpin', { count: results.length, gatesBuilt });
    } else {
      this.toast('Need Extra Energy or 100 Uridium to spin!');
    }
    return { spins: results.length, piecesGained, gatesBuilt, results };
  }

  startGateWave(waveNum) {
    const s = this.state;
    s.gateWave = waveNum;
    const g = GALAXY_GATES[s.gateId] || GALAXY_GATES.alpha;
    const waveList = GATE_WAVE_SETS[g.waveSet] || GATE_WAVES;
    const def = waveList.find((w) => w.wave === waveNum);
    if (!def) return;
    for (const sp of def.spawns) {
      for (let i = 0; i < sp.count; i++) {
        const ang = (i / Math.max(1, sp.count)) * Math.PI * 2 + this.rng() * 0.5;
        const rad = 520 + this.rng() * 220;
        const a = this.spawnAlien(sp.type, WORLD.WIDTH * 0.5 + Math.cos(ang) * rad, WORLD.HEIGHT * 0.5 + Math.sin(ang) * rad, { gateWave: waveNum });
        a.hp = Math.round(a.hp * g.scale);
        a.maxHp = a.hp;
        a.shield = Math.round(a.shield * g.scale);
        a.maxShield = a.shield;
        a.dmg = Math.round(a.dmg * (0.8 + g.scale * 0.25));
      }
    }
    if (def.spawnLeviathan) {
      this.spawnLeviathan({ name: 'KRONOS LEVIATHAN', x: 1850, y: 1250, headHp: 260000, headShield: 80000, segCount: 6, segHp: 32000 });
    }
  }

  startJackpot() {
    const s = this.state;
    this.buildMapEntities('jackpot');
    const bounds = this.getMapBounds('jackpot');
    s.event = {
      type: 'jackpot',
      ffa: false,
      won: false,
      zoneCenter: { x: bounds.width * 0.5, y: bounds.height * 0.5 },
      zoneRadius: Math.round(Math.hypot(bounds.width * 0.5, bounds.height * 0.5)),
      zoneMinRadius: 560,
      stormTick: 0,
    };
    const spawns = {
      mmo: { x: 900, y: bounds.height - 900 },
      eic: { x: bounds.width * 0.5, y: 800 },
      vru: { x: bounds.width - 900, y: bounds.height - 900 },
    };
    // Place player in their company's corner
    const pHome = spawns[s.faction];
    s.player.x = pHome.x;
    s.player.y = pHome.y;

    for (const fac of ['mmo', 'eic', 'vru']) {
      const count = fac === s.faction ? 29 : 30;
      const base = spawns[fac];
      for (let i = 0; i < count; i++) {
        const ang = (i / Math.max(1, count)) * Math.PI * 2;
        const rad = 140 + (i % 5) * 90;
        this.spawnRivalPilot(
          fac,
          i % 2 === 0 ? 'hunter' : 'farmer',
          clamp(base.x + Math.cos(ang) * rad, 200, bounds.width - 200),
          clamp(base.y + Math.sin(ang) * rad, 200, bounds.height - 200),
          i % 2 === 0
        );
      }
    }
    this.toast('JACKPOT ARENA: 30v30v30 Started!');
    this.log('Jackpot Arena: 90 ships deployed!', '#facc15');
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

    for (let i = this.toasts.length - 1; i >= 0; i--) {
      this.toasts[i].life -= dt;
      if (this.toasts[i].life <= 0) this.toasts.splice(i, 1);
    }

    if (s.skylabLevel > 0) {
      s.skylabTimer += dt;
      if (s.skylabTimer >= 2.0) {
        s.skylabTimer -= 2.0;
        const rate = SKYLAB[s.skylabLevel - 1]?.rate || 0;
        s.credits += Math.round(rate * 0.5);
      }
    }

    // Auction timer tick
    this._tickAuction(dt);

    s.rocketCd = Math.max(0, s.rocketCd - dt);
    s.cloakCd = Math.max(0, s.cloakCd - dt);
    s.repairCd = Math.max(0, s.repairCd - dt);
    s.shieldCd = Math.max(0, s.shieldCd - dt);
    s.bombCd = Math.max(0, s.bombCd - dt);
    s.rsbCd = Math.max(0, s.rsbCd - dt);
    s.empCd = Math.max(0, s.empCd - dt);
    s.mineCd = Math.max(0, s.mineCd - dt);
    s.abilityCd = Math.max(0, s.abilityCd - dt);
    s.afterburnerTimer = Math.max(0, s.afterburnerTimer - dt);
    s.fortifyTimer = Math.max(0, s.fortifyTimer - dt);
    s.empLockTimer = Math.max(0, s.empLockTimer - dt);
    s.slowTimer = Math.max(0, s.slowTimer - dt);
    s.lowHpAlertCd = Math.max(0, (s.lowHpAlertCd || 0) - dt);
    p.fireCd = Math.max(0, p.fireCd - dt);

    // Decay Live Kill Feed entries after 12s
    if (Array.isArray(s.killFeed) && s.killFeed.length) {
      for (let i = s.killFeed.length - 1; i >= 0; i--) {
        s.killFeed[i].age += dt;
        if (s.killFeed[i].age >= 12) s.killFeed.splice(i, 1);
      }
    }

    // Rotating Galactic Events ticker
    if (s.galacticEvent) {
      s.galacticEvent.timeLeft -= dt;
      if (s.galacticEvent.timeLeft <= 0) {
        this.log(`Galactic Event ended: ${s.galacticEvent.name}`, '#94a3b8');
        s.galacticEvent = null;
      }
    } else if (!MAPS[s.mapId]?.isGate && !MAPS[s.mapId]?.isJackpot) {
      s.nextGalacticEventTimer = (s.nextGalacticEventTimer ?? 55) - dt;
      if (s.nextGalacticEventTimer <= 0) {
        this.triggerGalacticEvent();
      }
    }

    // Critical hull audio pulse (<25% HP)
    if (p.alive && st.maxHp > 0 && p.hp / st.maxHp < 0.25 && s.lowHpAlertCd <= 0) {
      s.lowHpAlertCd = 2.0;
      this.emit('lowHp', { ratio: p.hp / st.maxHp });
    }

    // HST-2 Hellstorm 5-rocket auto-loader
    if (p.alive && s.launcherLoaded < s.launcherMax && (s.launcherAmmo[s.launcherId] || 0) > 0) {
      s.launcherReloadTimer += dt;
      if (s.launcherReloadTimer >= 1.2) {
        s.launcherReloadTimer -= 1.2;
        s.launcherAmmo[s.launcherId] -= 1;
        s.launcherLoaded += 1;
      }
    }

    // Aegis Repair Pod Buoy AOE healing
    if (s.repairPod) {
      s.repairPod.life -= dt;
      if (p.alive && dist(p.x, p.y, s.repairPod.x, s.repairPod.y) <= s.repairPod.radius) {
        p.hp = Math.min(st.maxHp, p.hp + st.maxHp * 0.09 * dt);
        p.shield = Math.min(st.maxShield, p.shield + st.maxShield * 0.09 * dt);
      }
      for (const pl of s.pilots) {
        if (pl.faction === s.repairPod.faction && dist(pl.x, pl.y, s.repairPod.x, s.repairPod.y) <= s.repairPod.radius) {
          pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.09 * dt);
          pl.shield = Math.min(pl.maxShield, pl.shield + pl.maxShield * 0.09 * dt);
        }
      }
      if (s.repairPod.life <= 0) s.repairPod = null;
    }

    // Portal Jump (3s) & Free Home Jump CPU (5s) countdown
    if (s.jumpTimer > 0 && s.jumpTarget && s.jumpOrigin) {
      const movedAway = dist(p.x, p.y, s.jumpOrigin.x, s.jumpOrigin.y) > 190;
      const combatAbort = s.jumpIsHomeCpu && p.inCombatTimer > 0;
      if (!p.alive || movedAway || combatAbort) {
        s.jumpTimer = 0;
        s.jumpTarget = null;
        s.jumpOrigin = null;
        s.jumpIsHomeCpu = false;
        this.toast(combatAbort ? 'Home Jump cancelled (under attack!)' : 'Jump cancelled (left warp zone)');
      } else {
        s.jumpTimer -= dt;
        if (s.jumpTimer <= 0) {
          const destId = s.jumpTarget;
          s.jumpTimer = 0;
          s.jumpTarget = null;
          s.jumpOrigin = null;
          s.jumpIsHomeCpu = false;
          if (destId === 'jackpot') {
            this.startJackpot();
            return;
          }
          s.event = null;
          this.buildMapEntities(destId);
          return;
        }
      }
    }
    p.inCombatTimer = Math.max(0, p.inCombatTimer - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.cloakTimer = Math.max(0, p.cloakTimer - dt);

    if (p.repairTimer > 0 && p.alive) {
      p.repairTimer = Math.max(0, p.repairTimer - dt);
      p.hp = Math.min(st.maxHp, p.hp + st.maxHp * 0.1 * dt);
    }

    if (p.alive && p.inCombatTimer <= 0) {
      if (p.shield < st.maxShield) {
        p.shield = Math.min(st.maxShield, p.shield + st.shieldRegen * dt);
      }
      // Inactive Config reserve shield slowly recharges out of combat (classic DarkOrbit dual-config!)
      const otherCfg = s.activeConfig === 1 ? 2 : 1;
      const stOther = this.getComputedStats(now, otherCfg);
      if (s.configShields && stOther.maxShield > 0) {
        const curOther = s.configShields[otherCfg] ?? stOther.maxShield;
        if (curOther < stOther.maxShield) {
          s.configShields[otherCfg] = Math.min(stOther.maxShield, curOther + stOther.shieldRegen * 0.55 * dt);
        }
      }
    }
    if (s.configShields) s.configShields[s.activeConfig] = p.shield;

    if (p.alive) {
      let mx = input.moveX || 0;
      let my = input.moveY || 0;
      if (Math.hypot(mx, my) > 0.05) {
        s.waypoint = null;
        s.autopilot = false;
        s.autoOrbit = false;
        if (s.gpsDest) this.cancelGps(true);
      } else if (s.gpsDest && Array.isArray(s.gpsRoute) && s.gpsRoute.length > 1 && s.jumpTimer <= 0) {
        // Galactic GPS Multi-Sector Autopilot: fly to next portal & jump automatically!
        const nextMapId = s.gpsRoute[1];
        const nextPortal = (m.portals || []).find((pt) => pt.to === nextMapId);
        if (nextPortal) {
          const dxP = nextPortal.x - p.x;
          const dyP = nextPortal.y - p.y;
          const dP = Math.hypot(dxP, dyP);
          if (dP <= 115) {
            this.tryJumpPortal();
          } else {
            mx = dxP / dP;
            my = dyP / dP;
            if (p.energy > 45) input = { ...input, boost: true };
          }
        } else {
          this.cancelGps(true);
        }
      } else if (s.autopilot) {
        this._runAutopilot(st);
      }

      // Auto-Orbit / Kiting around locked target at optimal laser distance!
      if (s.autoOrbit && Math.hypot(mx, my) <= 0.05 && !s.waypoint && s.targetId) {
        const dn = s.dreadnought?.alive ? s.dreadnought : null;
        const lv = s.leviathan?.alive ? s.leviathan : null;
        const orbitTgt = (dn && s.targetId === dn.id ? dn : null)
          || (dn ? dn.nodes.find((n) => n.alive && n.id === s.targetId) : null)
          || (lv && s.targetId === lv.id ? lv : null)
          || (lv ? lv.segments.find((sg) => sg.alive && sg.id === s.targetId) : null)
          || s.aliens.find((a) => a.id === s.targetId)
          || s.pilots.find((pl) => pl.id === s.targetId);
        if (orbitTgt) {
          const isGiant = orbitTgt.id === 'dread_core' || orbitTgt.id?.startsWith('dread_node') || orbitTgt.id === 'lev_head' || orbitTgt.id?.startsWith('lev_seg');
          const idealR = Math.max(245, st.maxRange - 45 + (isGiant ? 115 : 0));
          const dxT = orbitTgt.x - p.x;
          const dyT = orbitTgt.y - p.y;
          const dT = Math.hypot(dxT, dyT) || 1;
          const angTo = Math.atan2(dyT, dxT);
          let moveAng = angTo + Math.PI * 0.5;
          if (dT > idealR + 30) moveAng = angTo + Math.PI * 0.22;
          else if (dT < idealR - 30) moveAng = angTo + Math.PI * 0.78;
          mx = Math.cos(moveAng);
          my = Math.sin(moveAng);
        }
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

      const bounds = this.getMapBounds();
      if (m.vortices) {
        for (const v of m.vortices) {
          const dx = v.x - p.x;
          const dy = v.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d < v.r && d > 20) {
            const pull = (v.pull / (d * d)) * 42;
            p.x += (dx / d) * pull * dt;
            p.y += (dy / d) * pull * dt;
          }
        }
      }
      p.x = clamp(p.x, 40, bounds.width - 40);
      p.y = clamp(p.y, 40, bounds.height - 40);

      // Classic DarkOrbit Radiation Zone near map edges
      const nearEdge = !m.isGate && !m.isJackpot && (
        p.x < 85 || p.x > bounds.width - 85 || p.y < 85 || p.y > bounds.height - 85
      );
      if (nearEdge) {
        s.inRadiation = true;
        s.radiationTimer += dt;
        s.radiationTick += dt;
        if (s.radiationTick >= 1.0) {
          s.radiationTick -= 1.0;
          const baseRad = Math.max(450, Math.round(st.maxHp * 0.05));
          const radDmg = baseRad * (1 + Math.floor(s.radiationTimer / 2));
          this.damagePlayer(radDmg);
        }
      } else {
        s.inRadiation = false;
        s.radiationTimer = 0;
        s.radiationTick = 0;
      }

      // Portal proximity check for HUD jump prompt
      s.nearbyPortal = (m.portals || []).find((pt) => dist(p.x, p.y, pt.x, pt.y) <= 140) || null;

      // Rapid Home Base Station docking repair + stationary out-of-combat auto-repair
      p.inPeaceZone = this.isInPeaceZone(p.x, p.y, s.faction, m);
      const atHomeStation = !!(m.hasSafeZone && m.faction === s.faction && m.station && dist(p.x, p.y, m.station.x, m.station.y) <= 240);
      const isStopped = len <= 0.05 && !s.waypoint && Math.hypot(p.vx, p.vy) < 8;
      if (atHomeStation && (p.hp < st.maxHp || p.shield < st.maxShield)) {
        p.autoRepairing = true;
        p.hp = Math.min(st.maxHp, p.hp + st.maxHp * 0.42 * dt);
        p.shield = Math.min(st.maxShield, p.shield + st.maxShield * 0.50 * dt);
      } else if (isStopped && !s.inRadiation && p.inCombatTimer <= 0 && p.hp < st.maxHp) {
        p.autoRepairing = true;
        p.hp = Math.min(st.maxHp, p.hp + st.maxHp * 0.065 * dt);
      } else {
        p.autoRepairing = false;
      }
    }

    // Magnetic Tractor Beam pulls nearby Bonus Boxes smoothly into your ship!
    s.tractorBeams = [];
    for (let i = s.boxes.length - 1; i >= 0; i--) {
      const b = s.boxes[i];
      if (!p.alive) continue;
      const bd = dist(p.x, p.y, b.x, b.y);
      if (bd < 42) {
        s.boxes.splice(i, 1);
        this.collectBox(b);
        if (!m.isGate && !m.isJackpot && b.kind !== 'palladium') this.spawnBonusBox();
      } else if (bd < 145) {
        const pull = Math.min(bd, 280 * dt);
        b.x += ((p.x - b.x) / bd) * pull;
        b.y += ((p.y - b.y) / bd) * pull;
        s.tractorBeams.push({ x0: p.x, y0: p.y, x1: b.x, y1: b.y });
      }
    }

    // Player auto-fire & target-facing alignment (ship always faces target while attacking!)
    if (p.alive && s.autoFire && s.targetId && s.empLockTimer <= 0) {
      const isFfa = s.event?.type === 'jackpot' && s.event.ffa;
      const isBall = s.targetId === 'spaceball' && s.spaceball;
      const dn = s.dreadnought && s.dreadnought.alive ? s.dreadnought : null;
      const targetNode = dn ? dn.nodes.find((n) => n.alive && n.id === s.targetId) : null;
      const isDreadCore = dn && s.targetId === dn.id;
      const lv = s.leviathan && s.leviathan.alive ? s.leviathan : null;
      const targetLevSeg = lv ? lv.segments.find((sg) => sg.alive && sg.id === s.targetId) : null;
      const isLevHead = lv && s.targetId === lv.id;
      const targetAlien = (!isBall && !targetNode && !isDreadCore && !targetLevSeg && !isLevHead) ? s.aliens.find((a) => a.id === s.targetId) : null;
      const targetPilot = (!isBall && !targetNode && !isDreadCore && !targetLevSeg && !isLevHead && !targetAlien) ? s.pilots.find((pl) => pl.id === s.targetId && (isFfa || pl.faction !== s.faction)) : null;
      const tgt = isBall ? s.spaceball : (targetNode || (isDreadCore ? dn : null) || targetLevSeg || (isLevHead ? lv : null) || targetAlien || targetPilot);
      const effRange = (targetNode || isDreadCore || targetLevSeg || isLevHead) ? st.maxRange + 130 : st.maxRange;
      if (!tgt) {
        s.targetId = null;
        s.autoFire = false;
      } else {
        // Rotate ship nose toward the enemy/alien being attacked!
        const aimAngle = Math.atan2(tgt.y - p.y, tgt.x - p.x);
        let aimDiff = aimAngle - p.angle;
        while (aimDiff > Math.PI) aimDiff -= Math.PI * 2;
        while (aimDiff < -Math.PI) aimDiff += Math.PI * 2;
        p.angle += aimDiff * Math.min(1, dt * 18);

        if (!p.inPeaceZone && dist(p.x, p.y, tgt.x, tgt.y) <= effRange) {
          if (s.autoRocket && s.rocketCd <= 0) {
            this.fireRocket();
          }
          if (s.autoRocket && s.launcherLoaded >= s.launcherMax) {
            this.fireHellstorm();
          }
          if (p.fireCd <= 0) {
            p.fireCd = 1 / st.fireRate;
            p.cloakTimer = 0;
            if (isBall) {
              this.hitSpaceball(s.faction, st.baseLaserDmg);
            } else if (targetNode) {
              this.fireLaserAtDreadNode(targetNode, st);
            } else if (isDreadCore) {
              this.fireLaserAtDreadCore(dn, st);
            } else if (targetLevSeg) {
              this.fireLaserAtLeviathan(targetLevSeg, st, false);
            } else if (isLevHead) {
              this.fireLaserAtLeviathan(lv, st, true);
            } else if (targetPilot) {
              this.fireLaserAtRival(targetPilot, st);
            } else {
              this.fireLaserAtAlien(targetAlien, st);
            }
          }
        }
      }
    }

    if (s.streakTimer > 0) {
      s.streakTimer = Math.max(0, s.streakTimer - dt);
      if (s.streakTimer === 0) s.killStreak = 0;
    }
    if (s.streakBanner) {
      s.streakBanner.timer -= dt;
      if (s.streakBanner.timer <= 0) s.streakBanner = null;
    }

    s.droneAngle += dt * 1.4;
    this.updateDreadnought(dt);
    this.updateLeviathan(dt);
    this.updateBeacons(dt);
    this.updatePet(dt);
    this.updateMines(dt);
    this.updateCbs(dt);
    this.updateSpaceball(dt);
    this.updateAliens(dt, m);
    this.updatePilotTransit(dt);
    this.updateRivalPilots(dt, m);
    this.updateProjectiles(dt);

    for (let i = s.lasers.length - 1; i >= 0; i--) {
      s.lasers[i].life -= dt;
      if (s.lasers[i].life <= 0) s.lasers.splice(i, 1);
    }

    this.updateEvents(dt);

    // Dynamic Sector Invasions & Golden Box Rain in battle & upper contested sectors
    if (['4-1', '4-2', '4-3', '4-4', '4-5', '1-5', '2-5', '3-5'].includes(s.mapId)) {
      s.invasionTimer = (s.invasionTimer ?? 75) - dt;
      if (s.invasionTimer <= 0) {
        s.invasionTimer = 95;
        this.triggerSectorEvent();
      }
    }

    // 4-4 Pulsar & Void Archon
    if (s.mapId === '4-4') {
      const bhX = m.blackHole?.x || WORLD.WIDTH * 0.5;
      const bhY = m.blackHole?.y || WORLD.HEIGHT * 0.5;
      s.archonTimer -= dt;
      if (s.archonTimer <= 0) {
        s.archonTimer = 240;
        this.spawnAlien('singularitas', bhX + 360, bhY - 240, { name: 'Void Archon' });
        this.toast('Void Archon appeared in 4-4!');
        this.log('Void Archon detected in Sector 4-4!', '#f43f5e');
      }
      s.pulsarTimer -= dt;
      if (s.pulsarTimer <= 0) {
        s.pulsarTimer = 90;
        this.emit('pulsar', { x: bhX, y: bhY });
        for (let i = 0; i < 3; i++) {
          const ang = this.rng() * Math.PI * 2;
          s.boxes.push({
            id: `box_${this.nextId++}`,
            kind: 'pirateBootyBox',
            x: bhX + Math.cos(ang) * 260,
            y: bhY + Math.sin(ang) * 260,
            size: 20,
          });
        }
        this.toast('Black Hole Pulsar! Booty Boxes surfaced in 4-4');
      }
    }
  }

  _tickAuction(dt) {
    const auc = this.state.auction;
    auc.timeLeft -= dt;
    if (auc.timeLeft <= 0) {
      auc.timeLeft = 60;
      for (const item of AUCTION_ITEMS) {
        const rec = auc.bids[item.id];
        if (rec.isPlayer) {
          if (item.kind === 'ship') {
            if (!this.state.ownedShips.includes(item.itemId)) this.state.ownedShips.push(item.itemId);
          } else if (item.kind === 'drone') {
            if (this.state.drones < DRONE_DEF.max) this.state.drones += 1;
          } else {
            this.state.inventory[item.kind][item.itemId] = (this.state.inventory[item.kind][item.itemId] || 0) + 1;
          }
          this.toast(`Auction won: ${item.name}!`);
          this.log(`Auction won: ${item.name}`, '#4ade80');
        }
        rec.amount = item.startBid;
        rec.bidder = 'AI_Broker';
        rec.isPlayer = false;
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

  _consumeAmmoAndCalcDmg(st, isPve = false) {
    const s = this.state;
    let ammo = AMMO.find((a) => a.id === s.ammoId) || AMMO[0];
    // Optional PRO RSB-75 Auto-Combo: seamlessly weaves x6 RSB burst every 3s while keeping primary ammo!
    if (s.rsbCombo && s.rsbCd <= 0 && (s.ammo.rsb75 || 0) > 0 && ammo.id !== 'rsb75') {
      ammo = AMMO.find((a) => a.id === 'rsb75') || ammo;
    } else if (ammo.id === 'rsb75' && s.rsbCd > 0) {
      ammo = ['ucb100', 'mcb50', 'mcb25', 'lcb10']
        .map((id) => AMMO.find((a) => a.id === id))
        .find((a) => a && (s.ammo[a.id] || 0) > 0) || AMMO[0];
    }
    if ((s.ammo[ammo.id] || 0) <= 0 && ammo.id !== 'lcb10') {
      s.ammoId = 'lcb10';
      ammo = AMMO[0];
      this.toast('Switched to LCB-10');
    }
    if ((s.ammo[ammo.id] || 0) > 0) s.ammo[ammo.id] -= 1;
    if (ammo.id === 'rsb75') s.rsbCd = ammo.cd || 3.0;
    const pveMult = isPve ? (1 + (s.skills.alienHunter || 0) * 0.12) : 1.0;
    const dmg = Math.round((st.baseLaserDmg * ammo.mult + s.drones * Math.round(DRONE_DEF.dmg * 0.6)) * pveMult);
    return { ammo, dmg };
  }

  _getSectorRewardMult() {
    const s = this.state;
    const beaconMult = s.beaconController && s.beaconController === s.faction ? 1.25 : 1.0;
    const evMult = s.galacticEvent && s.galacticEvent.mapId === s.mapId ? (s.galacticEvent.rewardMult || 1.0) : 1.0;
    return beaconMult * evMult;
  }

  registerKill(customTitle = null, customColor = '#facc15') {
    const s = this.state;
    s.killStreak = (s.killStreak || 0) + 1;
    s.streakTimer = 12.0;
    const bonusHonor = Math.min(5, s.killStreak - 1) * 40;
    if (bonusHonor > 0) s.honor += bonusHonor;

    let title = customTitle;
    let color = customColor;
    if (!title) {
      if (s.killStreak === 2) { title = 'DOUBLE KILL'; color = '#38bdf8'; }
      else if (s.killStreak === 3) { title = 'TRIPLE KILL'; color = '#4ade80'; }
      else if (s.killStreak === 5) { title = 'RAMPAGE!'; color = '#facc15'; }
      else if (s.killStreak === 8) { title = 'UNSTOPPABLE!'; color = '#fb923c'; }
      else if (s.killStreak >= 12 && s.killStreak % 4 === 0) { title = 'GODLIKE!'; color = '#f43f5e'; }
    }
    if (title) {
      s.streakBanner = {
        title,
        sub: `${s.killStreak}× STREAK${bonusHonor > 0 ? ` · +${bonusHonor} HONOR` : ''}`,
        color,
        timer: 2.6,
      };
      this.emit('streak', { count: s.killStreak, title });
    }
  }

  fireLaserAtLeviathan(part, st, isHead) {
    const s = this.state;
    const p = s.player;
    const { ammo, dmg } = this._consumeAmmoAndCalcDmg(st, true);
    s.lasers.push({ x0: p.x, y0: p.y, x1: part.x, y1: part.y, color: ammo.color, life: 0.14, scale: st.beamScale, isPlayer: true });
    this.emit('laser', { color: ammo.color, ammoId: ammo.id, beamScale: st.beamScale });
    this.damageLeviathanPart(part, dmg, isHead);
  }

  damageLeviathanPart(part, rawDmg, isHead = false) {
    const s = this.state;
    const lv = s.leviathan;
    if (!lv || !lv.alive || !part.alive) return;
    let eff = rawDmg;
    if (isHead) {
      const aliveSegs = lv.segments.filter((sg) => sg.alive).length;
      if (aliveSegs > 0) eff = Math.round(rawDmg * 0.5);
      if (lv.shield > 0) {
        const abs = Math.min(lv.shield, Math.round(eff * 0.65));
        lv.shield -= abs;
        eff -= abs;
      }
      lv.hp -= eff;
      this.emit('dmgNum', { x: lv.x, y: lv.y, amount: rawDmg, color: aliveSegs > 0 ? '#c084fc' : '#facc15' });
      if (lv.hp <= 0) {
        lv.hp = 0;
        lv.alive = false;
        for (const sg of lv.segments) sg.alive = false;
        if (s.targetId === lv.id || s.targetId?.startsWith('lev_seg_')) {
          s.targetId = null;
          s.autoFire = false;
        }
        s.credits += 350000;
        s.uridium += 3500;
        s.logDisks += 10;
        s.extraEnergy += 12;
        this.addXp(55000);
        this.emit('smartbomb', { x: lv.x, y: lv.y, radius: 420 });
        this.registerKill('🐉 LEVIATHAN SLAYER!', '#c084fc');
        this.toast(`🏆 ${lv.name} SLAIN! +350k CR · +3,500 URI · +12 Extra Energy!`);
        this.log(`Slain ${lv.name} (+3,500 URI, +12 Energy)`, '#c084fc');
      }
    } else {
      part.hp -= eff;
      this.emit('dmgNum', { x: part.x, y: part.y, amount: rawDmg, color: '#38bdf8' });
      if (part.hp <= 0) {
        part.hp = 0;
        part.alive = false;
        if (s.targetId === part.id) s.targetId = null;
        s.credits += 18000;
        s.uridium += 180;
        s.extraEnergy += 2;
        s.boxes.push({ id: `box_${this.nextId++}`, kind: 'pirateBootyBox', x: part.x, y: part.y, size: 20 });
        this.emit('explosion', { x: part.x, y: part.y, size: 44 });
        const rem = lv.segments.filter((sg) => sg.alive).length;
        this.toast(rem === 0 ? `🔥 ALL SEGMENTS DESTROYED — ${lv.name} HEAD EXPOSED!` : `💥 ${part.name} destroyed! (${rem} left)`);
      }
    }
  }

  updateLeviathan(dt) {
    const s = this.state;
    const lv = s.leviathan;
    const p = s.player;
    if (!lv || !lv.alive) return;

    lv.phase += dt * 0.55;
    const targetX = lv.homeX + Math.sin(lv.phase) * 520;
    const targetY = lv.homeY + Math.sin(lv.phase * 2) * 320;
    const dx = targetX - lv.x;
    const dy = targetY - lv.y;
    const d = Math.hypot(dx, dy);
    if (d > 4) {
      const spd = 72;
      lv.angle = Math.atan2(dy, dx);
      lv.x += (dx / d) * spd * dt;
      lv.y += (dy / d) * spd * dt;
    }

    // Articulated kinematic spine chain: each segment follows the previous node smoothly
    let leadX = lv.x;
    let leadY = lv.y;
    for (let i = 0; i < lv.segments.length; i++) {
      const sg = lv.segments[i];
      const sdx = leadX - sg.x;
      const sdy = leadY - sg.y;
      const sd = Math.hypot(sdx, sdy) || 1;
      const desiredSpacing = 58;
      sg.angle = Math.atan2(sdy, sdx);
      if (sd > desiredSpacing) {
        sg.x = leadX - (sdx / sd) * desiredSpacing;
        sg.y = leadY - (sdy / sd) * desiredSpacing;
      }
      leadX = sg.x;
      leadY = sg.y;

      if (sg.alive && p.alive && !p.inPeaceZone && p.cloakTimer <= 0) {
        sg.fireCd -= dt;
        if (sg.fireCd <= 0 && dist(sg.x, sg.y, p.x, p.y) < 340) {
          sg.fireCd = 2.4;
          s.lasers.push({ x0: sg.x, y0: sg.y, x1: p.x, y1: p.y, color: '#38bdf8', life: 0.16, scale: 1.5 });
          this.damagePlayer(240);
        }
      }
    }

    // Head plasma breath
    if (p.alive && !p.inPeaceZone && p.cloakTimer <= 0) {
      lv.fireCd -= dt;
      if (lv.fireCd <= 0 && dist(lv.x, lv.y, p.x, p.y) < 380) {
        lv.fireCd = 1.8;
        s.lasers.push({ x0: lv.x, y0: lv.y, x1: p.x, y1: p.y, color: '#f43f5e', life: 0.22, scale: 2.6 });
        this.damagePlayer(520);
      }
    }
  }

  updateBeacons(dt) {
    const s = this.state;
    if (!s.beacons || s.beacons.length === 0) {
      s.beaconController = null;
      return;
    }
    const p = s.player;
    const ownedCounts = { mmo: 0, eic: 0, vru: 0 };

    for (const b of s.beacons) {
      const near = { mmo: 0, eic: 0, vru: 0 };
      if (p.alive && dist(p.x, p.y, b.x, b.y) <= 220) near[s.faction]++;
      for (const pl of s.pilots) {
        if (dist(pl.x, pl.y, b.x, b.y) <= 220) near[pl.faction] = (near[pl.faction] || 0) + 1;
      }
      const entries = Object.entries(near).filter(([, c]) => c > 0).sort((a, c) => c[1] - a[1]);
      if (entries.length === 1 || (entries.length > 1 && entries[0][1] > entries[1][1])) {
        const capFac = entries[0][0];
        b.contesting = capFac;
        const rate = 22 * entries[0][1];
        if (!b.owner || b.owner === capFac) {
          b.progress = Math.min(100, b.progress + rate * dt);
          if (b.progress >= 100 && b.owner !== capFac) {
            b.owner = capFac;
            this.log(`${capFac.toUpperCase()} captured ${b.name}!`, FACTIONS[capFac]?.color || '#38bdf8');
            if (capFac === s.faction) {
              s.credits += 15000;
              s.uridium += 100;
              this.toast(`🚩 Captured ${b.name}! (+15k CR, +100 URI)`);
            }
          }
        } else {
          b.progress = Math.max(0, b.progress - rate * dt);
          if (b.progress <= 0) {
            b.owner = null;
          }
        }
      } else {
        b.contesting = null;
      }
      if (b.owner) ownedCounts[b.owner] = (ownedCounts[b.owner] || 0) + 1;
    }

    let ctrl = null;
    for (const [fac, cnt] of Object.entries(ownedCounts)) {
      if (cnt >= 2) ctrl = fac;
    }
    s.beaconController = ctrl;
  }

  fireLaserAtDreadNode(node, st) {
    const s = this.state;
    const p = s.player;
    const { ammo, dmg } = this._consumeAmmoAndCalcDmg(st, true);
    s.lasers.push({ x0: p.x, y0: p.y, x1: node.x, y1: node.y, color: ammo.color, life: 0.14, scale: st.beamScale, isPlayer: true });
    this.emit('laser', { color: ammo.color, ammoId: ammo.id, beamScale: st.beamScale });
    this.damageDreadNode(node, dmg);
  }

  damageDreadNode(node, rawDmg) {
    const s = this.state;
    const dn = s.dreadnought;
    if (!dn || !node.alive) return;
    let rem = rawDmg;
    if (node.shield > 0) {
      const abs = Math.min(node.shield, Math.round(rem * 0.7));
      node.shield -= abs;
      rem -= abs;
    }
    node.hp -= rem;
    this.emit('dmgNum', { x: node.x, y: node.y, amount: rawDmg, color: '#38bdf8' });
    if (node.hp <= 0) {
      node.hp = 0;
      node.alive = false;
      if (s.targetId === node.id) { s.targetId = null; s.autoFire = false; }
      this.emit('explosion', { x: node.x, y: node.y, size: 46 });
      const left = dn.nodes.filter((n) => n.alive).length;
      if (left === 0) {
        dn.shieldsDown = true;
        this.emit('empPulse', { x: dn.x, y: dn.y, radius: 420 });
        this.toast(`⚡ ${dn.name} SHIELDS DOWN! Attack the Core!`);
        this.log(`${dn.name} shields collapsed! Core vulnerable!`, '#facc15');
      } else {
        this.toast(`Shield Generator destroyed! (${left} remaining)`);
      }
    }
  }

  fireLaserAtDreadCore(dn, st) {
    const s = this.state;
    const p = s.player;
    const { ammo, dmg } = this._consumeAmmoAndCalcDmg(st, true);
    s.lasers.push({ x0: p.x, y0: p.y, x1: dn.x, y1: dn.y, color: ammo.color, life: 0.14, scale: st.beamScale, isPlayer: true });
    this.emit('laser', { color: ammo.color, ammoId: ammo.id, beamScale: st.beamScale });
    if (!dn.shieldsDown) {
      this.emit('dmgNum', { x: dn.x, y: dn.y, amount: '🛡 SHIELDED', color: '#38bdf8' });
      this.toast('Destroy all 4 Shield Generators first!');
      return;
    }
    dn.hp -= dmg;
    this.emit('dmgNum', { x: dn.x, y: dn.y, amount: dmg, color: '#facc15' });
    if (dn.hp <= 0) {
      dn.hp = 0;
      dn.alive = false;
      if (s.targetId === dn.id) { s.targetId = null; s.autoFire = false; }
      s.credits += 250000;
      s.uridium += 6000;
      s.logDisks += 12;
      this.addXp(35000);
      this.emit('smartbomb', { x: dn.x, y: dn.y, radius: 520 });
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        s.boxes.push({ id: `box_${this.nextId++}`, kind: 'pirateBootyBox', x: dn.x + Math.cos(ang) * 90, y: dn.y + Math.sin(ang) * 90, size: 22 });
      }
      this.toast(`🏆 ${dn.name} DESTROYED! +250k CR, +6,000 URI, +12 Disks!`);
      this.log(`Destroyed ${dn.name}! +6,000 Uridium`, '#facc15');
    }
  }

  updateDreadnought(dt) {
    const s = this.state;
    const dn = s.dreadnought;
    const p = s.player;
    if (!dn || !dn.alive || !p.alive || p.cloakTimer > 0) return;
    dn.fireCd = Math.max(0, dn.fireCd - dt);
    const d = dist(dn.x, dn.y, p.x, p.y);
    if (d < 520 && dn.fireCd <= 0) {
      dn.fireCd = dn.shieldsDown ? 1.0 : 1.45;
      s.lasers.push({ x0: dn.x, y0: dn.y, x1: p.x, y1: p.y, color: '#f43f5e', life: 0.22, scale: 2.8 });
      this.damagePlayer(dn.shieldsDown ? 680 : 480);
    }
  }

  toggleAutoRetaliate() {
    this.state.autoRetaliate = !this.state.autoRetaliate;
    this.toast(`🎯 Auto-Retaliate: ${this.state.autoRetaliate ? 'ON' : 'OFF'}`);
    return this.state.autoRetaliate;
  }

  getSectorFactionCounts() {
    const s = this.state;
    const counts = { mmo: 0, eic: 0, vru: 0, total: 0 };
    if (!s) return counts;
    if (s.player?.alive && counts[s.faction] != null) {
      counts[s.faction] += 1;
      counts.total += 1;
    }
    for (const pl of s.pilots || []) {
      if (counts[pl.faction] != null) {
        counts[pl.faction] += 1;
        counts.total += 1;
      }
    }
    return counts;
  }

  getNearbyTargets(limit = 6, maxDist = 1100) {
    const s = this.state;
    const p = s?.player;
    if (!p) return [];
    const isFfa = s.event?.type === 'jackpot' && s.event.ffa;
    const out = [];
    if (s.dreadnought?.alive) {
      const dn = s.dreadnought;
      for (const nd of dn.nodes) {
        const d = dist(p.x, p.y, nd.x, nd.y);
        if (nd.alive && d <= maxDist) out.push({ id: nd.id, name: `⚡ ${nd.name}`, kind: 'boss', hp: nd.hp, maxHp: nd.maxHp, shield: nd.shield, maxShield: nd.maxShield, d });
      }
      const dd = dist(p.x, p.y, dn.x, dn.y);
      if (dd <= maxDist) out.push({ id: dn.id, name: `🛡 ${dn.name}`, kind: 'boss', hp: dn.hp, maxHp: dn.maxHp, shield: 0, maxShield: 0, d: dd });
    }
    if (s.leviathan?.alive) {
      const lv = s.leviathan;
      const dl = dist(p.x, p.y, lv.x, lv.y);
      if (dl <= maxDist) out.push({ id: lv.id, name: `🐉 ${lv.name}`, kind: 'boss', hp: lv.hp, maxHp: lv.maxHp, shield: lv.shield, maxShield: lv.maxShield, d: dl });
    }
    for (const pl of s.pilots) {
      // Radar ONLY displays hostile enemy pilots (never allies, unless Jackpot FFA!) within close range
      if (!isFfa && pl.faction === s.faction) continue;
      if (pl.cloakTimer > 0) continue;
      const dp = dist(p.x, p.y, pl.x, pl.y);
      if (dp > maxDist) continue;
      out.push({
        id: pl.id,
        name: pl.callsign,
        kind: pl.isAceBounty ? 'ace' : 'pilot',
        faction: pl.faction,
        hp: pl.hp,
        maxHp: pl.maxHp,
        shield: pl.shield,
        maxShield: pl.maxShield,
        d: dp,
      });
    }
    for (const a of s.aliens) {
      const da = dist(p.x, p.y, a.x, a.y);
      if (da > maxDist) continue;
      out.push({
        id: a.id,
        name: a.name,
        kind: a.isBoss ? 'boss' : 'alien',
        hp: a.hp,
        maxHp: a.maxHp,
        shield: a.shield,
        maxShield: a.maxShield,
        d: da,
      });
    }
    out.sort((a, b) => a.d - b.d);
    return out.slice(0, limit);
  }

  _emitPlayerLasers(tx, ty, color, beamScale) {
    const s = this.state;
    const p = s.player;
    const cfg = s.configs[s.activeConfig] || { lasers: ['lf1'] };
    const count = cfg.lasers.length;
    const perpX = -Math.sin(p.angle);
    const perpY = Math.cos(p.angle);
    const fwdX = Math.cos(p.angle) * 18;
    const fwdY = Math.sin(p.angle) * 18;
    const offsets = count >= 5 ? [-17, -8, 8, 17] : count >= 2 ? [-11, 11] : [0];
    for (const off of offsets) {
      const x0 = p.x + fwdX + perpX * off;
      const y0 = p.y + fwdY + perpY * off;
      s.lasers.push({
        x0,
        y0,
        x1: tx,
        y1: ty,
        color,
        life: 0.14,
        scale: beamScale,
        isPlayer: true,
      });
    }
    this.emit('muzzleFlash', { x: p.x + fwdX, y: p.y + fwdY, angle: p.angle, color });
  }

  fireLaserAtAlien(alien, st) {
    const s = this.state;
    const p = s.player;
    const { ammo, dmg } = this._consumeAmmoAndCalcDmg(st, true);
    if (ammo.leech > 0 && alien.shield > 0) {
      const drained = Math.min(alien.shield, Math.round(dmg * ammo.leech));
      alien.shield -= drained;
      p.shield = Math.min(st.maxShield, p.shield + drained);
    }
    this.damageAlien(alien, dmg, 'laser', st.shieldBypass);
    this._emitPlayerLasers(alien.x, alien.y, ammo.color, st.beamScale);
    this.emit('laser', { color: ammo.color, ammoId: ammo.id, beamScale: st.beamScale });
  }

  fireLaserAtRival(rival, st) {
    const s = this.state;
    const p = s.player;
    const { ammo, dmg } = this._consumeAmmoAndCalcDmg(st);
    if (ammo.leech > 0 && rival.shield > 0) {
      const drained = Math.min(rival.shield, Math.round(dmg * ammo.leech));
      rival.shield -= drained;
      p.shield = Math.min(st.maxShield, p.shield + drained);
    }
    this.damageRivalPilot(rival, dmg, 'laser', st.shieldBypass);
    this._emitPlayerLasers(rival.x, rival.y, ammo.color, st.beamScale);
    this.emit('laser', { color: ammo.color, ammoId: ammo.id, beamScale: st.beamScale });
  }

  damageAlien(alien, rawDmg, src = 'laser', bypass = 0) {
    const s = this.state;
    let rem = rawDmg;
    let absorbed = 0;
    const hadShield = alien.shield > 0;
    if (alien.shield > 0) {
      const absorbRatio = clamp(0.7 - bypass, 0.2, 0.7);
      absorbed = Math.min(alien.shield, Math.round(rem * absorbRatio));
      alien.shield -= absorbed;
      rem -= absorbed;
      if (hadShield && alien.shield <= 0) {
        this.emit('shieldBreak', { x: alien.x, y: alien.y, size: alien.size || 28 });
      }
    }
    alien.hp -= rem;
    alien.lastHitTimer = 0;
    const isCrit = rawDmg >= 900 || src === 'rocket' || src === 'nuke';
    if (isCrit) this.emit('shake', { intensity: src === 'nuke' ? 0.55 : 0.18 });
    this.emit('impact', { x: alien.x, y: alien.y, shieldHit: absorbed > 0, size: alien.size || 26 });
    this.emit('dmgNum', { x: alien.x, y: alien.y, amount: rawDmg, color: '#ff2e2e', isCrit });

    // Authentic DarkOrbit Cubikon & Pirate Battleray swarm mechanics
    if ((alien.typeId === 'cubikon' || alien.typeId === 'battleray') && alien.hp > 0) {
      const childType = alien.typeId === 'battleray' ? 'interceptor' : 'protegit';
      const maxSwarm = alien.typeId === 'battleray' ? 6 : 8;
      const mySwarm = s.aliens.filter((x) => x.typeId === childType && x.ownerCubikonId === alien.id);
      if (!alien.protegitTriggered) {
        alien.protegitTriggered = true;
        const burst = Math.max(0, maxSwarm - mySwarm.length);
        for (let i = 0; i < burst; i++) {
          const ang = (i / Math.max(1, burst)) * Math.PI * 2;
          this.spawnAlien(childType, alien.x + Math.cos(ang) * 95, alien.y + Math.sin(ang) * 95, {
            ownerCubikonId: alien.id,
            orbitAngle: ang,
          });
        }
        alien.protegitCd = 8.0;
        this.toast(`${alien.name} launched ${childType} swarm!`);
      } else if (mySwarm.length < maxSwarm && (alien.protegitCd || 0) <= 0 && (alien.protegitBudget ?? 12) > 0) {
        alien.protegitCd = 7.0;
        const addCount = Math.min(3, maxSwarm - mySwarm.length, alien.protegitBudget ?? 12);
        alien.protegitBudget = (alien.protegitBudget ?? 12) - addCount;
        for (let i = 0; i < addCount; i++) {
          const ang = this.rng() * Math.PI * 2;
          this.spawnAlien(childType, alien.x + Math.cos(ang) * 90, alien.y + Math.sin(ang) * 90, {
            ownerCubikonId: alien.id,
            orbitAngle: ang,
          });
        }
      }
    }

    // Ice Meteoroid splits into freezing Icy shards when damaged!
    const aDef = ALIENS[alien.typeId];
    if (aDef?.splitsIcy && alien.hp > 0 && !alien.icySpawned) {
      alien.icySpawned = true;
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        this.spawnAlien('icy', alien.x + Math.cos(ang) * 85, alien.y + Math.sin(ang) * 85);
      }
      this.toast('❄️ Ice Meteoroid fractured into freezing Icy shards!');
    }

    if (alien.hp <= 0) {
      const idx = s.aliens.indexOf(alien);
      if (idx >= 0) s.aliens.splice(idx, 1);
      if (s.targetId === alien.id) {
        s.targetId = null;
        s.autoFire = false;
      }
      const def = ALIENS[alien.typeId] || ALIENS.streuner;
      const ship = this.getShipDef();
      const bonus = (ship.ability === 'reward+15' ? 1.15 : 1.0) * this._getSectorRewardMult();
      s.credits += Math.round(def.credits * bonus);
      s.uridium += Math.round(def.uridium * bonus);
      s.honor += def.honor;
      this.addXp(Math.round(def.xp * this._getSectorRewardMult()));
      this.registerKill();
      s.questProgress.kill[def.id] = (s.questProgress.kill[def.id] || 0) + 1;
      this.recordBountyProgress('alien', 1);
      if (def.isBoss || def.id === 'cubikon' || def.id === 'battleray') {
        this.recordBountyProgress('boss', 1);
        this.emit('shake', { intensity: 0.75 });
      }
      this.checkQuests();
      this.emit('explosion', { x: alien.x, y: alien.y, size: alien.size });

      // Barracuda pirate kamikaze explosion on death
      if (def.kamikaze && s.player.alive && dist(alien.x, alien.y, s.player.x, s.player.y) < 160) {
        this.emit('smartbomb', { x: alien.x, y: alien.y, radius: 160 });
        this.damagePlayer(Math.max(1, Math.round(s.player.hp * 0.16)));
      }

      if (alien.typeId === 'cubikon' || alien.typeId === 'battleray') {
        s.logDisks += 2;
        s.extraEnergy += 3;
        for (let k = 0; k < 3; k++) {
          const ang = (k / 3) * Math.PI * 2;
          s.boxes.push({ id: `box_${this.nextId++}`, kind: 'pirateBootyBox', x: alien.x + Math.cos(ang) * 35, y: alien.y + Math.sin(ang) * 35, size: 20 });
        }
        this.toast('Cubikon destroyed! 3 Booty Boxes + 3 Energy dropped!');
        this.log('Cubikon hive destroyed! +420 URI', '#f472b6');
      } else if (def.isUber || def.isBoss || def.splitsIcy) {
        s.logDisks += def.isBoss ? 6 : 2;
        s.extraEnergy += def.isBoss ? 8 : 3;
        for (let k = 0; k < (def.isBoss ? 4 : 2); k++) {
          const ang = (k / 4) * Math.PI * 2;
          s.boxes.push({ id: `box_${this.nextId++}`, kind: 'pirateBootyBox', x: alien.x + Math.cos(ang) * 38, y: alien.y + Math.sin(ang) * 38, size: 20 });
        }
        if (def.isBoss) this.registerKill(`👑 ${def.name} SLAIN!`, '#facc15');
        this.toast(`${def.name} destroyed! +${def.isBoss ? 8 : 3} Extra Energy!`);
      } else if (this.rng() < 0.45) {
        s.boxes.push({ id: `box_${this.nextId++}`, kind: 'cargoBox', x: alien.x, y: alien.y, size: 20 });
      }

      const m = MAPS[s.mapId];
      if (alien.typeId === 'cubikon' && !m.isGate && !m.isJackpot && alien.homeX != null) {
        // Respawn Cubikon nest after kill on regular maps
        this.spawnCubikonNest(alien.homeX, alien.homeY);
      } else if (!m.isGate && !def.isBoss && alien.typeId !== 'protegit' && m.aliens.length) {
        const nextType = m.aliens[Math.floor(this.rng() * m.aliens.length)];
        this.spawnAlien(nextType);
      }
    }
  }

  damageRivalPilot(rival, rawDmg, src = 'laser', bypass = 0) {
    const s = this.state;
    const m = MAPS[s.mapId];
    if (rival.invulnTimer > 0 || this.isInPeaceZone(rival.x, rival.y, rival.faction, m)) {
      this.emit('dmgNum', { x: rival.x, y: rival.y, amount: 0, color: '#38bdf8' });
      return;
    }
    if (rival.fortifyTimer > 0) rawDmg = Math.round(rawDmg * 0.5);
    let rem = rawDmg;
    const hadShield = rival.shield > 0;
    if (rival.shield > 0) {
      const absorbRatio = clamp(0.75 - bypass, 0.25, 0.75);
      const absorbed = Math.min(rival.shield, Math.round(rem * absorbRatio));
      rival.shield -= absorbed;
      rem -= absorbed;
      if (hadShield && rival.shield <= 0) {
        this.emit('shieldBreak', { x: rival.x, y: rival.y, size: 30 });
      }
    }
    rival.hp -= rem;
    const isCrit = rawDmg >= 900 || src === 'rocket' || src === 'nuke';
    if (isCrit) this.emit('shake', { intensity: 0.22 });
    this.emit('impact', { x: rival.x, y: rival.y, shieldHit: rival.shield > 0, size: 28 });
    this.emit('dmgNum', { x: rival.x, y: rival.y, amount: rawDmg, color: '#ff2e2e', isCrit });

    if (rival.hp <= 0) {
      const idx = s.pilots.indexOf(rival);
      if (idx >= 0) s.pilots.splice(idx, 1);
      if (s.targetId === rival.id) {
        s.targetId = null;
        s.autoFire = false;
      }
      const secBonus = this._getSectorRewardMult();
      s.credits += Math.round(rival.credits * secBonus);
      s.uridium += Math.round(rival.uridium * secBonus);
      s.honor += rival.honor;
      s.wanted = Math.min(5, s.wanted + 1);
      s.sectorControl[s.faction] = Math.min(80, (s.sectorControl[s.faction] || 33) + 6);
      this.addXp(Math.round(rival.xp * secBonus));
      this.recordBountyProgress('pilot', 1);
      this.pushKillFeed(
        s.callsign,
        s.faction,
        rival.baseName || rival.callsign,
        rival.faction,
        src === 'rocket' ? '🚀' : src === 'nuke' ? '☢️' : '⚡',
      );
      if (rival.wantedLevel > 0) {
        const wUri = 250 * rival.wantedLevel;
        const wCr = 15000 * rival.wantedLevel;
        s.uridium += wUri;
        s.credits += wCr;
        this.toast(`☠️ WANTED ★${rival.wantedLevel} BOUNTY! +${wUri} URI & +${wCr.toLocaleString()} CR`);
        this.log(`Claimed WANTED ★${rival.wantedLevel} bounty on ${rival.baseName || rival.callsign}!`, '#f43f5e');
      }
      if (rival.isAceBounty) {
        s.logDisks += 3;
        s.extraEnergy += 5;
        this.registerKill('🎯 ACE BOUNTY CLAIMED!', '#facc15');
        this.toast(`🏆 ACE BOUNTY! ${rival.callsign} (+75k CR · +750 URI · +5 Energy)`);
        this.log(`Claimed Ace Bounty: ${rival.callsign} (+750 URI)`, '#facc15');
      } else {
        this.registerKill();
        this.toast(`Bounty! Destroyed ${rival.callsign} (+${rival.uridium} URI)`);
        this.log(`Destroyed ${rival.callsign} (+${rival.uridium} URI)`, '#4ade80');
      }
      this.emit('explosion', { x: rival.x, y: rival.y, size: 36 });

      const m = MAPS[s.mapId];
      if (!m.isGate && !m.isJackpot) {
        this._schedulePilotBaseRespawn(rival, s.mapId);
      }
    }
  }

  damagePlayer(rawDmg, attacker = null) {
    const s = this.state;
    const p = s.player;
    const m = MAPS[s.mapId];
    if (!p.alive || p.invulnTimer > 0 || this.isInPeaceZone(p.x, p.y, s.faction, m)) return;

    const ship = this.getShipDef();
    if (ship.ability === 'alienRes35') rawDmg = Math.round(rawDmg * 0.65);
    if (ship.ability === 'alienRes50') rawDmg = Math.round(rawDmg * 0.50);
    if (s.fortifyTimer > 0) rawDmg = Math.round(rawDmg * 0.50);

    const st = this.getComputedStats();
    p.inCombatTimer = 5.0;
    let rem = rawDmg;
    let absorbed = 0;
    if (p.shield > 0) {
      const hadShield = p.shield > 0;
      absorbed = Math.min(p.shield, Math.round(rem * st.shieldAbsorb));
      p.shield -= absorbed;
      rem -= absorbed;
      this.emit('shieldHit', { x: p.x, y: p.y });
      if (hadShield && p.shield <= 0) {
        this.emit('shieldBreak', { x: p.x, y: p.y, size: 32 });
        this.emit('shake', { intensity: 0.45 });
      }
    }
    p.hp -= rem;
    if (rawDmg >= 650) this.emit('shake', { intensity: 0.30 });
    this.emit('impact', { x: p.x, y: p.y, shieldHit: absorbed > 0, size: 28 });
    this.emit('dmgNum', { x: p.x, y: p.y, amount: rawDmg, color: '#ff2e2e', isCrit: rawDmg >= 650 });

    // Optional Auto-Retaliate: auto-lock attacker if player currently has no locked target
    if (s.autoRetaliate && !s.targetId && attacker && attacker.id && s.empLockTimer <= 0 && p.hp > 0) {
      s.targetId = attacker.id;
      s.autoFire = true;
    }

    // IMMORTAL mode: instantly restore full HP & Shield whenever HP reaches <= 1
    if (s.immortalMode && p.hp <= 1) {
      p.hp = st.maxHp;
      p.shield = st.maxShield;
      p.alive = true;
      this.emit('instantShield', { x: p.x, y: p.y, targetId: 'player', dur: 1.0 });
      this.emit('dmgNum', { x: p.x, y: p.y - 16, amount: '∞ RESTORED', color: '#facc15' });
      return;
    }

    if (p.hp <= 0) {
      p.hp = 0;
      p.alive = false;
      s.autoFire = false;
      s.autopilot = false;
      this.emit('explosion', { x: p.x, y: p.y, size: 42 });
      this.log('Ship destroyed in combat!', '#ef4444');
    }
  }

  collectBox(box) {
    const s = this.state;
    if (box.kind === 'palladium') {
      s.palladium = (s.palladium || 0) + 1;
      if (MAPS[s.mapId]?.palladiumField) {
        this.spawnPalladiumCrystal();
      }
      this.emit('pickup', { x: box.x, y: box.y });
      return;
    }
    s.questProgress.box += 1;
    this.recordBountyProgress('box', 1);
    if (box.kind === 'pirateBootyBox') {
      s.uridium += 25 + Math.floor(this.rng() * 35);
      s.credits += 2500;
      s.extraEnergy += 2;
    } else if (box.kind === 'cargoBox') {
      s.credits += 1800;
      s.uridium += 6;
    } else {
      s.credits += 600 + Math.floor(this.rng() * 900);
      if (this.rng() < 0.35) s.uridium += 8 + Math.floor(this.rng() * 12);
      if (this.rng() < 0.5) s.extraEnergy += 1;
    }
    this.checkQuests();
    this.emit('pickup', { x: box.x, y: box.y });
  }

  addXp(amount) {
    const s = this.state;
    const startLvl = s.level;
    s.xp += amount;
    while (s.xp >= xpForLevel(s.level)) {
      s.xp -= xpForLevel(s.level);
      s.level += 1;
      s.uridium += 50 * s.level;
    }
    if (s.level > startLvl) {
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

  updateAliens(dt, m) {
    const s = this.state;
    const p = s.player;
    const bounds = this.getMapBounds();
    for (const a of s.aliens) {
      a.fireCd = Math.max(0, a.fireCd - dt);
      a.attackAnim = Math.max(0, a.attackAnim - dt);
      if (a.protegitCd > 0) a.protegitCd = Math.max(0, a.protegitCd - dt);
      if (a.lastHitTimer != null) a.lastHitTimer += dt;

      // Cubikon slow hover patrol + out-of-combat shield regen (classic DarkOrbit)
      if (a.typeId === 'cubikon') {
        a.orbitPhase = (a.orbitPhase || 0) + dt * 0.35;
        if (a.homeX != null) {
          a.x = a.homeX + Math.cos(a.orbitPhase) * 90;
          a.y = a.homeY + Math.sin(a.orbitPhase) * 90;
        }
        if ((a.lastHitTimer ?? 10) > 5.0 && a.shield < a.maxShield) {
          a.shield = Math.min(a.maxShield, a.shield + 900 * dt);
        }
        const dP = dist(a.x, a.y, p.x, p.y);
        if (a.protegitTriggered && p.alive && p.cloakTimer <= 0 && dP <= 295 && a.fireCd <= 0) {
          a.fireCd = 1.6;
          a.attackAnim = 0.4;
          s.lasers.push({ x0: a.x, y0: a.y, x1: p.x, y1: p.y, color: '#f472b6', life: 0.16 });
          this.damagePlayer(a.dmg, a);
        }
        continue;
      }

      // Protegit orbits its Cubikon when idle, aggressively swarms attackers when Cubikon is engaged
      if (a.typeId === 'protegit' && a.ownerCubikonId) {
        const owner = s.aliens.find((x) => x.id === a.ownerCubikonId);
        const dP = dist(a.x, a.y, p.x, p.y);
        const canSee = p.alive && p.cloakTimer <= 0 && !this.isInPeaceZone(p.x, p.y, s.faction, m);
        if (owner && !owner.protegitTriggered && dP > 240) {
          a.orbitAngle = (a.orbitAngle || 0) + dt * 1.4;
          const tx = owner.x + Math.cos(a.orbitAngle) * 115;
          const ty = owner.y + Math.sin(a.orbitAngle) * 115;
          a.angle = Math.atan2(ty - a.y, tx - a.x);
          a.x += (tx - a.x) * Math.min(1, dt * 4);
          a.y += (ty - a.y) * Math.min(1, dt * 4);
          continue;
        }
        if (canSee && (dP < 520 || (owner && owner.protegitTriggered && dP < 680))) {
          const ang = Math.atan2(p.y - a.y, p.x - a.x);
          a.angle = ang;
          if (dP > 170) {
            a.x += Math.cos(ang) * a.speed * dt;
            a.y += Math.sin(ang) * a.speed * dt;
          }
          if (dP <= 230 && a.fireCd <= 0) {
            a.fireCd = 0.85;
            a.attackAnim = 0.3;
            s.lasers.push({ x0: a.x, y0: a.y, x1: p.x, y1: p.y, color: '#f472b6', life: 0.12 });
            this.damagePlayer(a.dmg, a);
          }
          continue;
        }
      }

      const d = dist(a.x, a.y, p.x, p.y);
      const canSeePlayer = p.alive && p.cloakTimer <= 0 && !this.isInPeaceZone(p.x, p.y, s.faction, m);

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
          const beamCol = ALIENS[a.typeId]?.isBlacklight ? '#22d3ee' : ALIENS[a.typeId]?.splitsIcy ? '#7dd3fc' : '#f43f5e';
          s.lasers.push({ x0: a.x, y0: a.y, x1: p.x, y1: p.y, color: beamCol, life: 0.14 });
          this.damagePlayer(a.dmg, a);
          if (ALIENS[a.typeId]?.slows) s.slowTimer = Math.max(s.slowTimer, 2.5);
        }
        // Blacklight / Emperor periodic dodgeable shockwave pulse (260 radius -> kite outside!)
        if (ALIENS[a.typeId]?.shockwave) {
          a.shockCd = Math.max(0, (a.shockCd ?? 6) - dt);
          if (a.shockCd <= 0 && d <= 280) {
            a.shockCd = 9.0;
            this.emit('empPulse', { x: a.x, y: a.y, radius: 260 });
            if (d <= 260) this.damagePlayer(450, a);
          }
        }
      } else {
        a.x += Math.cos(a.angle) * a.speed * 0.35 * dt;
        a.y += Math.sin(a.angle) * a.speed * 0.35 * dt;
        if (a.x < 120 || a.x > bounds.width - 120 || a.y < 120 || a.y > bounds.height - 120) {
          a.angle += Math.PI * 0.75;
          a.x = clamp(a.x, 120, bounds.width - 120);
          a.y = clamp(a.y, 120, bounds.height - 120);
        }
      }
    }
  }

  updateRivalPilots(dt, m) {
    const s = this.state;
    const p = s.player;
    const bounds = this.getMapBounds();
    const isJackpot = s.event?.type === 'jackpot';
    const isFfa = isJackpot && s.event.ffa;
    const playerSafe = this.isInPeaceZone(p.x, p.y, s.faction, m);

    // Squad Focus-Fire: each company shares a priority target when clustered
    const factionFocus = {};
    if (!isFfa) {
      for (const fac of ['mmo', 'eic', 'vru']) {
        const enemy = s.pilots.find((o) => o.faction !== fac);
        if (enemy) factionFocus[fac] = enemy.id;
      }
    }

    for (const pl of [...s.pilots]) {
      if (!s.pilots.includes(pl)) continue;
      pl.fireCd = Math.max(0, pl.fireCd - dt);
      pl.rocketCd = Math.max(0, pl.rocketCd - dt);
      pl.hellstormCd = Math.max(0, (pl.hellstormCd || 0) - dt);
      pl.rsbCd = Math.max(0, (pl.rsbCd || 0) - dt);
      pl.invulnCd = Math.max(0, pl.invulnCd - dt);
      pl.empCd = Math.max(0, (pl.empCd || 0) - dt);
      pl.mineCd = Math.max(0, (pl.mineCd || 0) - dt);
      pl.bombCd = Math.max(0, pl.bombCd - dt);
      pl.cloakCd = Math.max(0, (pl.cloakCd || 0) - dt);
      pl.abilityCd = Math.max(0, (pl.abilityCd || 0) - dt);
      pl.afterburnerTimer = Math.max(0, (pl.afterburnerTimer || 0) - dt);
      pl.fortifyTimer = Math.max(0, (pl.fortifyTimer || 0) - dt);
      pl.invulnTimer = Math.max(0, pl.invulnTimer - dt);
      pl.empStunTimer = Math.max(0, (pl.empStunTimer || 0) - dt);
      pl.slowTimer = Math.max(0, (pl.slowTimer || 0) - dt);
      pl.cloakTimer = Math.max(0, pl.cloakTimer - dt);
      pl.inCombatTimer = Math.max(0, pl.inCombatTimer - dt);
      pl.orbitSwapCd -= dt;
      if (pl.orbitSwapCd <= 0) {
        pl.orbitSwapCd = (pl.isPro ? 1.8 : 3.2) + this.rng() * 2.4;
        pl.orbitDir *= -1;
      }

      // Shield regen (boosted by Diamond formation for PRO pilots!) + cloaked self-repair
      const formDef = DRONE_FORMATIONS[pl.formation] || DRONE_FORMATIONS.standard;
      if ((pl.inCombatTimer <= 0 || formDef.shdRegen > 0) && pl.shield < pl.maxShield) {
        const reg = (pl.inCombatTimer <= 0 ? 55 : 0) + (formDef.shdRegen || 0);
        pl.shield = Math.min(pl.maxShield, pl.shield + reg * dt);
      }
      if (pl.cloakTimer > 0 && pl.hp < pl.maxHp) {
        pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.08 * dt);
      }

      // === HOME BASE REPAIR & PORTAL RETURN ROUTINE ===
      if (!isJackpot && pl.aiState === 'repairing_at_base') {
        const stPos = m.station || { x: 630, y: 3270 };
        const dSt = dist(pl.x, pl.y, stPos.x, stPos.y);
        if (dSt > 85) {
          const angSt = Math.atan2(stPos.y - pl.y, stPos.x - pl.x);
          pl.angle = angSt;
          pl.x += Math.cos(angSt) * pl.speed * 0.9 * dt;
          pl.y += Math.sin(angSt) * pl.speed * 0.9 * dt;
        }
        pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.24 * dt);
        pl.shield = Math.min(pl.maxShield, pl.shield + pl.maxShield * 0.30 * dt);
        if (pl.hp >= pl.maxHp && pl.shield >= pl.maxShield) {
          if (!pl.assignedMap || pl.assignedMap === s.mapId) {
            pl.aiState = 'routine';
          } else {
            pl.route = this.findMapRoute(s.mapId, pl.assignedMap);
            pl.routeIdx = 0;
            pl.aiState = pl.route.length > 1 ? 'returning_to_portal' : 'routine';
          }
        }
        continue;
      }

      if (!isJackpot && pl.aiState === 'returning_to_portal') {
        const nextMap = pl.route?.[pl.routeIdx + 1];
        const gate = nextMap ? m.portals?.find((pt) => pt.to === nextMap) : null;
        if (!gate || !nextMap) {
          pl.aiState = 'routine';
        } else {
          const angG = Math.atan2(gate.y - pl.y, gate.x - pl.x);
          pl.angle = angG;
          pl.x += Math.cos(angG) * pl.speed * 1.05 * dt;
          pl.y += Math.sin(angG) * pl.speed * 1.05 * dt;
          if (dist(pl.x, pl.y, gate.x, gate.y) < 58) {
            // Jump out of this sector toward assignedMap!
            const idx = s.pilots.indexOf(pl);
            if (idx >= 0) s.pilots.splice(idx, 1);
            if (s.targetId === pl.id) {
              s.targetId = null;
              s.autoFire = false;
            }
            if (!Array.isArray(s.pilotTransit)) s.pilotTransit = [];
            s.pilotTransit.push({
              pilot: pl,
              homeMap: pl.homeMap || FACTIONS[pl.faction]?.home || '1-1',
              assignedMap: pl.assignedMap,
              route: pl.route,
              routeIdx: pl.routeIdx + 1,
              currentMap: nextMap,
              phase: 'traveling',
              timer: 2.6,
            });
            continue;
          }
          continue;
        }
      }

      // PRO dynamic drone formation switching (Turtle/Diamond defensively, Moth/Arrow offensively)
      if (pl.isPro) {
        if (pl.hp < pl.maxHp * 0.50 || pl.shield < pl.maxShield * 0.30) {
          pl.formation = pl.shield < pl.maxShield * 0.25 ? 'diamond' : 'turtle';
        } else {
          pl.formation = pl.shipId === 'goliath' || pl.shipId === 'vengeance' ? 'moth' : 'arrow';
        }
      }

      // Smart defensive Instant Shield (PROs react earlier & tighter)
      if (pl.hp < pl.maxHp * (pl.isPro ? 0.50 : 0.38) && pl.invulnCd <= 0) {
        pl.invulnCd = pl.isPro ? 18 : 26;
        pl.invulnTimer = 3.5;
        this.emit('instantShield', { x: pl.x, y: pl.y, targetId: pl.id, dur: 3.5 });
      }
      // Smart defensive EMP-01 (PROs break player/enemy locks aggressively!)
      if (pl.hp < pl.maxHp * (pl.isPro ? 0.42 : 0.30) && pl.empCd <= 0 && dist(pl.x, pl.y, p.x, p.y) < 380) {
        pl.empCd = pl.isPro ? 20 : 28;
        this.emit('empPulse', { x: pl.x, y: pl.y, radius: 380 });
        if (s.targetId === pl.id && (isFfa || pl.faction !== s.faction)) {
          s.targetId = null;
          s.autoFire = false;
          s.empLockTimer = 2.0;
          this.toast(`${pl.callsign} used EMP-01! Lock lost`);
        }
      }
      // PRO tactical Cloak escape & self-repair at low HP
      if (pl.isPro && !isJackpot && pl.hp < pl.maxHp * 0.25 && pl.cloakCd <= 0) {
        pl.cloakCd = 24;
        pl.cloakTimer = 5.0;
      }
      // Drop slowing mine when fleeing
      if (pl.hp < pl.maxHp * 0.32 && pl.mineCd <= 0 && dist(pl.x, pl.y, p.x, p.y) < 320 && (isFfa || pl.faction !== s.faction)) {
        pl.mineCd = 16;
        this.dropMine('slm01', pl.faction, pl.x, pl.y, false);
      }

      // Allied Aegis ships actively heal injured teammates AND the player!
      if (pl.shipId === 'aegis' && pl.abilityCd <= 0 && !isFfa) {
        const playerNeedsHeal = pl.faction === s.faction && p.alive && p.hp < (s.playerMaxHpHint || 4000) * 0.78 && dist(pl.x, pl.y, p.x, p.y) < 380;
        const allyNeedsHeal = s.pilots.find((o) => o.id !== pl.id && o.faction === pl.faction && o.hp < o.maxHp * 0.72 && dist(pl.x, pl.y, o.x, o.y) < 380);
        if (playerNeedsHeal) {
          pl.abilityCd = pl.isPro ? 12 : 18;
          const st = this.getComputedStats();
          p.hp = Math.min(st.maxHp, p.hp + Math.round(st.maxHp * 0.14));
          p.shield = Math.min(st.maxShield, p.shield + Math.round(st.maxShield * 0.14));
          s.lasers.push({ x0: pl.x, y0: pl.y, x1: p.x, y1: p.y, color: '#4ade80', life: 0.35, scale: 2.2 });
          this.toast(`💚 ${pl.callsign} healed your ship!`);
        } else if (allyNeedsHeal) {
          pl.abilityCd = pl.isPro ? 12 : 18;
          allyNeedsHeal.hp = Math.min(allyNeedsHeal.maxHp, allyNeedsHeal.hp + Math.round(allyNeedsHeal.maxHp * 0.18));
          allyNeedsHeal.shield = Math.min(allyNeedsHeal.maxShield, allyNeedsHeal.shield + Math.round(allyNeedsHeal.maxShield * 0.18));
          s.lasers.push({ x0: pl.x, y0: pl.y, x1: allyNeedsHeal.x, y1: allyNeedsHeal.y, color: '#4ade80', life: 0.35, scale: 2.0 });
        }
      }

      // Find best hostile target (enemy AI pilots or player)
      let bestTarget = null;
      let bestScore = Infinity;
      const searchRange = isJackpot ? 9999 : (pl.isPro ? 780 : 580);
      const isAlly = !isFfa && pl.faction === s.faction;

      if (p.alive && !playerSafe && p.cloakTimer <= 0 && !isAlly) {
        const dp = dist(pl.x, pl.y, p.x, p.y);
        if (dp < searchRange || (s.wanted >= 2 && dp < 950)) {
          bestTarget = { isPlayer: true, x: p.x, y: p.y, hp: p.hp, shield: p.shield, d: dp };
          bestScore = dp * (0.7 + (p.hp / 10000) * 0.3);
        }
      }

      let nearbyEnemies = (bestTarget && bestTarget.d < 320) ? 1 : 0;
      for (const other of s.pilots) {
        if (other.id === pl.id) continue;
        if (!isFfa && other.faction === pl.faction) continue;
        if (other.cloakTimer > 0) continue;
        if (this.isInPeaceZone(other.x, other.y, other.faction, m)) continue;
        const doDist = dist(pl.x, pl.y, other.x, other.y);
        if (doDist < 320) nearbyEnemies++;
        if (doDist < searchRange) {
          let score = doDist * (0.75 + (other.hp / other.maxHp) * 0.35);
          if (factionFocus[pl.faction] === other.id) score *= 0.65;
          // Allied pilots focus-fire the player's locked enemy target!
          if (isAlly && s.targetId === other.id) score *= 0.4;
          if (score < bestScore) {
            bestScore = score;
            bestTarget = { isPlayer: false, ref: other, x: other.x, y: other.y, hp: other.hp, shield: other.shield, d: doDist };
          }
        }
      }

      // Dynamic Config 1 (Fight) vs Config 2 (Chase / Kite / Escape)
      pl.cfg = (pl.hp < pl.maxHp * 0.30 || pl.cloakTimer > 0 || (pl.isPro && bestTarget && bestTarget.d > 290)) ? 2 : 1;
      const moveSpd = pl.speed
        * (pl.cfg === 2 ? 1.28 : 1.0)
        * (formDef.spdMult || 1.0)
        * (pl.afterburnerTimer > 0 ? 1.45 : 1.0)
        * (pl.slowTimer > 0 ? 0.5 : 1.0);

      // Ship-specific Active Special Skills!
      if (pl.abilityCd <= 0 && bestTarget && bestTarget.d < 420) {
        if (pl.shipId === 'vengeance' || pl.shipId === 'piranha') {
          pl.abilityCd = pl.isPro ? 18 : 26;
          pl.afterburnerTimer = 4.5;
        } else if ((pl.shipId === 'citadel' || pl.shipId === 'bigboy') && pl.hp < pl.maxHp * 0.72) {
          pl.abilityCd = pl.isPro ? 20 : 28;
          pl.fortifyTimer = 5.0;
          pl.shield = Math.min(pl.maxShield, pl.shield + Math.round(pl.maxShield * 0.30));
          this.emit('instantShield', { x: pl.x, y: pl.y, targetId: pl.id, dur: 2.0 });
        } else if (pl.shipId === 'spearhead' && bestTarget.d < 380) {
          pl.abilityCd = pl.isPro ? 18 : 26;
          this.emit('empPulse', { x: pl.x, y: pl.y, radius: 360 });
          if (bestTarget.ref) {
            bestTarget.ref.cloakTimer = 0;
            bestTarget.ref.invulnTimer = 0;
            bestTarget.ref.empStunTimer = 3.0;
          } else if (bestTarget.isPlayer) {
            p.cloakTimer = 0;
          }
        } else if ((pl.shipId === 'goliath' || pl.shipId === 'hecate') && bestTarget.d < 350 && !this.isInPeaceZone(pl.x, pl.y, pl.faction, m)) {
          pl.abilityCd = pl.isPro ? 18 : 26;
          const burst = Math.round(pl.dmg * 2.4);
          s.lasers.push({ x0: pl.x, y0: pl.y, x1: bestTarget.x, y1: bestTarget.y, color: '#facc15', life: 0.25, scale: 2.8 });
          if (bestTarget.isPlayer) this.damagePlayer(burst, pl);
          else if (bestTarget.ref) this._damageAiVsAi(bestTarget.ref, burst, pl);
        }
      }

      // Smartbomb (20% remaining HP) when surrounded by >= 2 enemies!
      if (nearbyEnemies >= 2 && pl.bombCd <= 0) {
        pl.bombCd = pl.isPro ? 20 : 28;
        this.emit('smartbomb', { x: pl.x, y: pl.y, radius: 320 });
        if (p.alive && !playerSafe && !isAlly && dist(pl.x, pl.y, p.x, p.y) <= 320) {
          this.damagePlayer(Math.max(1, Math.round(p.hp * 0.20)), pl);
        }
        for (const other of [...s.pilots]) {
          if (other.id !== pl.id && (isFfa || other.faction !== pl.faction) && dist(pl.x, pl.y, other.x, other.y) <= 320) {
            this._damageAiVsAi(other, Math.max(1, Math.round(other.hp * 0.20)), pl);
          }
        }
      }

      if (bestTarget) {
        const angTo = Math.atan2(bestTarget.y - pl.y, bestTarget.x - pl.x);
        const idealDist = pl.isPro ? 265 : 220;
        if ((pl.hp < pl.maxHp * 0.24 || pl.cloakTimer > 0) && !isJackpot) {
          const fleeAng = angTo + Math.PI;
          pl.angle = fleeAng;
          pl.x += Math.cos(fleeAng) * moveSpd * dt;
          pl.y += Math.sin(fleeAng) * moveSpd * dt;
        } else if (bestTarget.d > idealDist + 35) {
          pl.angle = angTo;
          pl.x += Math.cos(angTo) * moveSpd * dt;
          pl.y += Math.sin(angTo) * moveSpd * dt;
        } else if (pl.isPro && bestTarget.d < idealDist - 55) {
          // PRO kiting: strafe-back away to keep optimal laser spacing!
          const kiteAng = angTo + Math.PI * 0.72 * pl.orbitDir;
          pl.x += Math.cos(kiteAng) * moveSpd * 0.92 * dt;
          pl.y += Math.sin(kiteAng) * moveSpd * 0.92 * dt;
          pl.angle = angTo; // keep nose pointed at target!
        } else {
          const orbitAng = angTo + (Math.PI / 2) * pl.orbitDir;
          pl.x += Math.cos(orbitAng) * moveSpd * 0.88 * dt;
          pl.y += Math.sin(orbitAng) * moveSpd * 0.88 * dt;
          pl.angle = angTo; // face target while orbiting!
        }

        const fireRange = pl.isPro ? 360 : 325;
        if (bestTarget.d <= fireRange && pl.fireCd <= 0 && pl.cloakTimer <= 0 && (pl.empStunTimer || 0) <= 0 && !this.isInPeaceZone(pl.x, pl.y, pl.faction, m)) {
          pl.fireCd = pl.isPro ? 0.65 : 0.88;
          pl.inCombatTimer = 4.0;

          // Choose ammo dynamically based on player skill & tactical state!
          let ammoId = pl.primaryAmmo || 'mcb25';
          if (pl.hasRsb && (pl.rsbCd || 0) <= 0) {
            ammoId = 'rsb75';
            pl.rsbCd = 3.2;
          } else if (pl.hasSab && pl.shield < pl.maxShield * 0.42 && (bestTarget.shield || 0) > 200) {
            ammoId = 'sab50';
          }
          pl.activeAmmo = ammoId;
          const ammoDef = AMMO.find((a) => a.id === ammoId) || AMMO[1];
          const ammoMult = ammoId === 'rsb75' ? 2.15 : ammoId === 'ucb100' ? 1.35 : ammoId === 'mcb50' ? 1.15 : ammoId === 'sab50' ? 0.95 : 0.85;
          let shotDmg = Math.round(pl.dmg * ammoMult * (formDef.dmgMult || 1.0));
          const bypass = formDef.bypass || 0;

          // SAB-50 drains shield back to the pilot!
          if (ammoDef.leech > 0) {
            const drained = Math.min(bestTarget.shield || 0, Math.round(shotDmg * ammoDef.leech));
            if (drained > 0) {
              if (bestTarget.isPlayer) p.shield = Math.max(0, p.shield - drained);
              else if (bestTarget.ref) bestTarget.ref.shield = Math.max(0, bestTarget.ref.shield - drained);
              pl.shield = Math.min(pl.maxShield, pl.shield + drained);
            }
          }

          // PRO pilots fire twin wingtip laser beams in their actual ammo color!
          if (pl.isPro) {
            const px = -Math.sin(pl.angle) * 9;
            const py = Math.cos(pl.angle) * 9;
            s.lasers.push({ x0: pl.x + px, y0: pl.y + py, x1: bestTarget.x, y1: bestTarget.y, color: ammoDef.color, life: 0.14, scale: pl.beamScale });
            s.lasers.push({ x0: pl.x - px, y0: pl.y - py, x1: bestTarget.x, y1: bestTarget.y, color: ammoDef.color, life: 0.14, scale: pl.beamScale });
          } else {
            s.lasers.push({ x0: pl.x, y0: pl.y, x1: bestTarget.x, y1: bestTarget.y, color: ammoDef.color, life: 0.14, scale: pl.beamScale });
          }

          if (pl.rocketCd <= 0) {
            pl.rocketCd = pl.isPro ? 3.8 : 5.2;
            shotDmg += pl.isPro ? 360 : 200;
          }
          if (pl.hasHellstorm && pl.hellstormCd <= 0) {
            pl.hellstormCd = pl.isPro ? 9.5 : 14;
            shotDmg += pl.isPro ? 750 : 420;
          }

          if (bestTarget.isPlayer) {
            this.damagePlayer(shotDmg, pl);
          } else if (bestTarget.ref) {
            this._damageAiVsAi(bestTarget.ref, shotDmg, pl, bypass);
          }
        }
      // Allies help attack player's locked alien/boss; Grouped Squadmates actively escort & focus-fire!
      } else {
        const isGroupMate = isAlly && Array.isArray(s.groupIds) && s.groupIds.includes(pl.id);
        const playerAlienTgt = isAlly && s.targetId ? s.aliens.find((a) => a.id === s.targetId && dist(pl.x, pl.y, a.x, a.y) < (isGroupMate ? 1200 : 620)) : null;
        const nearAlien = playerAlienTgt || s.aliens.find((a) => dist(pl.x, pl.y, a.x, a.y) < 340);
        if (isGroupMate && p.alive && !playerAlienTgt && dist(pl.x, pl.y, p.x, p.y) > 340) {
          const fang = Math.atan2(p.y - pl.y, p.x - pl.x);
          pl.angle = fang;
          pl.x += Math.cos(fang) * moveSpd * 0.98 * dt;
          pl.y += Math.sin(fang) * moveSpd * 0.98 * dt;
        } else if (nearAlien) {
          const ang = Math.atan2(nearAlien.y - pl.y, nearAlien.x - pl.x);
          pl.angle = ang;
          if (dist(pl.x, pl.y, nearAlien.x, nearAlien.y) > 210) {
            pl.x += Math.cos(ang) * moveSpd * 0.78 * dt;
            pl.y += Math.sin(ang) * moveSpd * 0.78 * dt;
          }
          if (pl.fireCd <= 0 && pl.cloakTimer <= 0) {
            pl.fireCd = pl.isPro ? 0.72 : 1.0;
            const ammoDef = AMMO.find((a) => a.id === (pl.primaryAmmo || 'mcb25')) || AMMO[1];
            s.lasers.push({ x0: pl.x, y0: pl.y, x1: nearAlien.x, y1: nearAlien.y, color: ammoDef.color, life: 0.13, scale: pl.beamScale });
            this.damageAlien(nearAlien, Math.round(pl.dmg * (pl.isPro ? 0.95 : 0.65)), 'laser');
          }
        } else {
          const targetBeacon = s.beacons?.find((b) => b.owner !== pl.faction);
          if (targetBeacon) {
            const bang = Math.atan2(targetBeacon.y - pl.y, targetBeacon.x - pl.x);
            pl.angle = bang;
            if (dist(pl.x, pl.y, targetBeacon.x, targetBeacon.y) > 95) {
              pl.x += Math.cos(bang) * moveSpd * 0.72 * dt;
              pl.y += Math.sin(bang) * moveSpd * 0.72 * dt;
            }
          } else {
            pl.x += Math.cos(pl.angle) * moveSpd * 0.55 * dt;
            pl.y += Math.sin(pl.angle) * moveSpd * 0.55 * dt;
          }
        }
      }

      // Jackpot Arena shrinking radiation storm pulls AI pilots smoothly inward toward the final showdown!
      if (isJackpot && s.event?.zoneCenter && s.event.zoneRadius) {
        const zc = s.event.zoneCenter;
        const dZone = dist(pl.x, pl.y, zc.x, zc.y);
        if (dZone > s.event.zoneRadius - 180) {
          const inAng = Math.atan2(zc.y - pl.y, zc.x - pl.x);
          pl.x += Math.cos(inAng) * moveSpd * 1.1 * dt;
          pl.y += Math.sin(inAng) * moveSpd * 1.1 * dt;
        }
      }

      if (pl.x < 120 || pl.x > bounds.width - 120 || pl.y < 120 || pl.y > bounds.height - 120) {
        pl.angle += Math.PI * 0.75;
        pl.x = clamp(pl.x, 120, bounds.width - 120);
        pl.y = clamp(pl.y, 120, bounds.height - 120);
      }
    }
  }

  _damageAiVsAi(target, rawDmg, attacker, bypass = 0) {
    const s = this.state;
    if (target.invulnTimer > 0) return;
    if (target.fortifyTimer > 0) rawDmg = Math.round(rawDmg * 0.5);
    target.inCombatTimer = 4.0;
    let rem = rawDmg;
    if (target.shield > 0) {
      const absorbRatio = clamp(0.72 - bypass, 0.25, 0.78);
      const abs = Math.min(target.shield, Math.round(rem * absorbRatio));
      target.shield -= abs;
      rem -= abs;
    }
    target.hp -= rem;
    if (target.hp <= 0) {
      const idx = s.pilots.indexOf(target);
      if (idx >= 0) s.pilots.splice(idx, 1);
      if (s.targetId === target.id) {
        s.targetId = null;
        s.autoFire = false;
      }
      if (attacker && attacker.isPilot) {
        attacker.killStreak = (attacker.killStreak || 0) + 1;
        const prevW = attacker.wantedLevel || 0;
        const nextW = attacker.killStreak >= 5 ? 3 : attacker.killStreak >= 3 ? 2 : attacker.killStreak >= 2 ? 1 : 0;
        attacker.wantedLevel = nextW;
        this.pushKillFeed(
          attacker.baseName || attacker.callsign,
          attacker.faction,
          target.baseName || target.callsign,
          target.faction,
          '⚡',
        );
        if (nextW > prevW) {
          attacker.callsign = `☠ ★${nextW} [${attacker.faction.toUpperCase()}] ${attacker.baseName || 'Ace'}`;
          this.log(`☠️ ${attacker.baseName || attacker.callsign} is now WANTED ★${nextW} (+${250 * nextW} URI bounty)!`, '#f43f5e');
        }
      }
      this.emit('explosion', { x: target.x, y: target.y, size: 34 });
      const m = MAPS[s.mapId];
      if (!m.isGate && !m.isJackpot) {
        this._schedulePilotBaseRespawn(target, s.mapId);
      }
    }
  }

  updateProjectiles(dt) {
    const s = this.state;
    const dn = s.dreadnought?.alive ? s.dreadnought : null;
    const lv = s.leviathan?.alive ? s.leviathan : null;
    for (let i = s.projectiles.length - 1; i >= 0; i--) {
      const pr = s.projectiles[i];
      pr.life -= dt;
      const tgt = (dn && pr.targetId === dn.id ? dn : null)
        || (dn ? dn.nodes.find((n) => n.alive && n.id === pr.targetId) : null)
        || (lv && pr.targetId === lv.id ? lv : null)
        || (lv ? lv.segments.find((sg) => sg.alive && sg.id === pr.targetId) : null)
        || s.aliens.find((a) => a.id === pr.targetId)
        || s.pilots.find((pl) => pl.id === pr.targetId);
      if (!tgt || pr.life <= 0) {
        s.projectiles.splice(i, 1);
        continue;
      }
      const dx = tgt.x - pr.x;
      const dy = tgt.y - pr.y;
      const d = Math.hypot(dx, dy);
      if (d < 28) {
        if (pr.shieldDrain > 0 && tgt.shield > 0) {
          const drained = Math.min(tgt.shield, pr.shieldDrain);
          tgt.shield -= drained;
          const st = this.getComputedStats();
          s.player.shield = Math.min(st.maxShield, s.player.shield + Math.round(drained * 0.45));
        }
        if (dn && tgt.id === dn.id) this.fireLaserAtDreadCore(dn, this.getComputedStats());
        else if (dn && tgt.id?.startsWith('dread_node')) this.damageDreadNode(tgt, pr.dmg);
        else if (lv && tgt.id === lv.id) this.damageLeviathanPart(lv, pr.dmg, true);
        else if (lv && tgt.id?.startsWith('lev_seg')) this.damageLeviathanPart(tgt, pr.dmg, false);
        else if (tgt.isPilot) this.damageRivalPilot(tgt, pr.dmg, 'rocket');
        else this.damageAlien(tgt, pr.dmg, 'rocket');
        s.projectiles.splice(i, 1);
      } else {
        // Curved homing missile steering for dramatic Hellstorm arcs!
        const desiredVx = (dx / d) * pr.speed;
        const desiredVy = (dy / d) * pr.speed;
        const turn = Math.min(1, dt * (pr.isHellstorm ? 5.2 : 8.0));
        pr.vx = (pr.vx ?? desiredVx) + (desiredVx - (pr.vx ?? desiredVx)) * turn;
        pr.vy = (pr.vy ?? desiredVy) + (desiredVy - (pr.vy ?? desiredVy)) * turn;
        const spd = Math.hypot(pr.vx, pr.vy) || 1;
        pr.vx = (pr.vx / spd) * pr.speed;
        pr.vy = (pr.vy / spd) * pr.speed;
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        if (!pr.trail) pr.trail = [];
        pr.trail.push({ x: pr.x, y: pr.y });
        if (pr.trail.length > 8) pr.trail.shift();
      }
    }
  }

  updateEvents(dt) {
    const s = this.state;
    if (s.mapId === 'gg-alpha' && s.aliens.length === 0 && !s.leviathan?.alive && s.gateWave > 0) {
      const g = GALAXY_GATES[s.gateId] || GALAXY_GATES.alpha;
      const waveList = GATE_WAVE_SETS[g.waveSet] || GATE_WAVES;
      if (s.gateWave < waveList.length) {
        const nextWave = s.gateWave + 1;
        this.toast(`Wave ${s.gateWave} cleared!`);
        this.startGateWave(nextWave);
      } else if (s.gateWave === waveList.length) {
        s.gateWave = 0;
        s.credits += g.rewardCr;
        s.uridium += g.rewardUri;
        s.logDisks += g.disks;
        s.extraEnergy += 8;
        if (g.unlockDesign && !s.ownedDroneDesigns.includes(g.unlockDesign)) {
          s.ownedDroneDesigns.push(g.unlockDesign);
          this.toast(`Unlocked ${g.unlockDesign.toUpperCase()} Drone Design!`);
        }
        s.questProgress.gate += 1;
        this.checkQuests();
        this.toast(`${g.name} conquered! +${g.rewardUri} URI, +${g.disks} Disks & +8 Energy`);
      }
    }

    if (s.event?.type === 'jackpot' && !s.event.won) {
      // Shrinking Radiation Storm circle converges remaining ships toward center for the final showdown!
      if (s.event.zoneCenter && s.event.zoneRadius != null) {
        s.event.zoneRadius = Math.max(s.event.zoneMinRadius || 560, s.event.zoneRadius - 24 * dt);
        s.event.stormTick = (s.event.stormTick || 0) + dt;
        const zc = s.event.zoneCenter;
        const pOut = s.player.alive && dist(s.player.x, s.player.y, zc.x, zc.y) > s.event.zoneRadius;
        if (pOut) s.inRadiation = true;
        if (s.event.stormTick >= 1.0) {
          s.event.stormTick -= 1.0;
          if (pOut) {
            const st = this.getComputedStats();
            this.damagePlayer(Math.max(800, Math.round(st.maxHp * 0.06)));
          }
          for (const pl of [...s.pilots]) {
            if (dist(pl.x, pl.y, zc.x, zc.y) > s.event.zoneRadius) {
              this._damageAiVsAi(pl, Math.max(600, Math.round(pl.maxHp * 0.06)), null);
            }
          }
        }
      }

      const aliveFactions = new Set();
      if (s.player.alive) aliveFactions.add(s.faction);
      for (const pl of s.pilots) aliveFactions.add(pl.faction);

      if (!s.event.ffa && aliveFactions.size <= 1) {
        s.event.ffa = true;
        this.toast('LAST COMPANY STANDING — ALL VS ALL!');
        this.log('Jackpot Phase 2: FREE FOR ALL!', '#f43f5e');
      }

      if (s.event.ffa && s.player.alive && s.pilots.length === 0) {
        s.event.won = true;
        s.credits += 500000;
        s.uridium += 25000;
        s.logDisks += 10;
        this.emit('levelUp', { level: s.level });
        this.toast('JACKPOT WINNER! +500k CR, +25k URI, +10 Disks');
        this.log('JACKPOT VICTORY! +25,000 Uridium', '#facc15');
      }
    }
  }

  _spaceballGoals() {
    const pts = MAPS['4-4']?.portals || [];
    const findPt = (to, fallback) => pts.find((pt) => pt.to === to) || fallback;
    return {
      mmo: findPt('4-1', { x: 540, y: 570 }),
      eic: findPt('4-2', { x: 540, y: 1950 }),
      vru: findPt('4-3', { x: 540, y: 3330 }),
    };
  }

  hitSpaceball(factionId, power = 100) {
    const s = this.state;
    const sb = s.spaceball;
    if (!sb) return;
    const goals = this._spaceballGoals();
    const g = goals[factionId] || goals.mmo;
    const ang = Math.atan2(g.y - sb.y, g.x - sb.x);
    sb.vx += Math.cos(ang) * Math.min(40, 10 + power * 0.02);
    sb.vy += Math.sin(ang) * Math.min(40, 10 + power * 0.02);
    s.lasers.push({ x0: s.player.x, y0: s.player.y, x1: sb.x, y1: sb.y, color: '#facc15', life: 0.14 });
    this.emit('laser', { color: '#facc15' });
  }

  updateSpaceball(dt) {
    const s = this.state;
    const sb = s.spaceball;
    if (!sb || s.event?.type !== 'spaceball') return;
    sb.x = clamp(sb.x + sb.vx * dt, 100, WORLD.WIDTH - 100);
    sb.y = clamp(sb.y + sb.vy * dt, 100, WORLD.HEIGHT - 100);
    sb.vx *= 0.94;
    sb.vy *= 0.94;

    const goals = this._spaceballGoals();
    for (const [fac, pt] of Object.entries(goals)) {
      if (dist(sb.x, sb.y, pt.x, pt.y) < 110) {
        s.event.goals[fac] = (s.event.goals[fac] || 0) + 1;
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2;
          s.boxes.push({ id: `box_${this.nextId++}`, kind: 'pirateBootyBox', x: pt.x + Math.cos(ang) * 90, y: pt.y + Math.sin(ang) * 90, size: 20 });
        }
        if (fac === s.faction) {
          s.uridium += 1500;
          s.ammo.rsb75 = (s.ammo.rsb75 || 0) + 60;
          this.toast('SPACEBALL GOAL! +1,500 URI & +60 RSB-75!');
        } else {
          this.toast(`${fac.toUpperCase()} scored Spaceball Goal!`);
        }
        sb.x = WORLD.WIDTH * 0.5;
        sb.y = WORLD.HEIGHT * 0.5;
        sb.vx = 0;
        sb.vy = 0;
        break;
      }
    }
  }

  updatePet(dt) {
    const s = this.state;
    const pet = s.pet;
    const p = s.player;
    if (!pet.owned || !p.alive) return;
    pet.fireCd = Math.max(0, pet.fireCd - dt);
    pet.kamikazeCd = Math.max(0, pet.kamikazeCd - dt);
    if (pet.respawnTimer > 0) {
      pet.respawnTimer = Math.max(0, pet.respawnTimer - dt);
      if (pet.respawnTimer <= 0) {
        pet.hp = pet.maxHp;
        pet.x = p.x + 50;
        pet.y = p.y + 50;
      }
      return;
    }

    if (pet.gear === 'looter' && s.boxes.length > 0) {
      let near = null;
      let bestD = 520;
      for (const b of s.boxes) {
        const d = dist(pet.x, pet.y, b.x, b.y);
        if (d < bestD) { bestD = d; near = b; }
      }
      if (near) {
        const ang = Math.atan2(near.y - pet.y, near.x - pet.x);
        pet.angle = ang;
        pet.x += Math.cos(ang) * 145 * dt;
        pet.y += Math.sin(ang) * 145 * dt;
        if (bestD < 26) {
          const idx = s.boxes.indexOf(near);
          if (idx >= 0) s.boxes.splice(idx, 1);
          this.collectBox(near);
        }
        return;
      }
    }

    if (pet.gear === 'kamikaze' && pet.kamikazeCd <= 0) {
      const tgt = s.aliens.find((a) => a.id === s.targetId) || s.aliens.find((a) => dist(p.x, p.y, a.x, a.y) < 420);
      if (tgt) {
        const ang = Math.atan2(tgt.y - pet.y, tgt.x - pet.x);
        pet.angle = ang;
        pet.x += Math.cos(ang) * 190 * dt;
        pet.y += Math.sin(ang) * 190 * dt;
        if (dist(pet.x, pet.y, tgt.x, tgt.y) < 35) {
          const dmg = 3500 + pet.level * 400;
          this.emit('smartbomb', { x: pet.x, y: pet.y, radius: 260 });
          for (const a of [...s.aliens]) {
            if (dist(pet.x, pet.y, a.x, a.y) <= 260) this.damageAlien(a, dmg, 'nuke');
          }
          pet.kamikazeCd = 18;
          pet.respawnTimer = 10;
          pet.xp += 120;
          if (pet.xp >= pet.level * 300 && pet.level < 15) {
            pet.level++;
            pet.maxHp += 500;
          }
          this.toast(`P.E.T. Kamikaze! ${dmg} AOE DMG`);
        }
        return;
      }
    }

    // Default Guard orbit around player
    const ox = p.x + Math.cos(p.angle + 2.3) * 68;
    const oy = p.y + Math.sin(p.angle + 2.3) * 68;
    pet.x += (ox - pet.x) * Math.min(1, dt * 5);
    pet.y += (oy - pet.y) * Math.min(1, dt * 5);
    pet.angle = p.angle;
    if (pet.fireCd <= 0 && s.aliens.length) {
      const tgt = s.aliens.find((a) => dist(pet.x, pet.y, a.x, a.y) < 320);
      if (tgt) {
        pet.fireCd = 0.65;
        s.lasers.push({ x0: pet.x, y0: pet.y, x1: tgt.x, y1: tgt.y, color: '#f59e0b', life: 0.12 });
        this.damageAlien(tgt, 90 + pet.level * 22, 'laser');
      }
    }
  }

  updateMines(dt) {
    const s = this.state;
    const mineMult = 1 + (s.skills.mineExpert || 0) * 0.20;
    for (let i = s.mines.length - 1; i >= 0; i--) {
      const mn = s.mines[i];
      mn.life -= dt;
      mn.armTimer = Math.max(0, mn.armTimer - dt);
      if (mn.life <= 0) { s.mines.splice(i, 1); continue; }
      if (mn.armTimer > 0) continue;

      let tripped = false;
      if (!mn.isPlayer && s.player.alive && dist(mn.x, mn.y, s.player.x, s.player.y) < 44) {
        tripped = true;
        if (mn.kind === 'slm01') s.slowTimer = 4.0;
        else this.damagePlayer(Math.max(1, Math.round(s.player.hp * 0.15)));
      }
      if (!tripped && mn.isPlayer) {
        const hitAlien = s.aliens.find((a) => dist(mn.x, mn.y, a.x, a.y) < 48);
        const hitPilot = !hitAlien ? s.pilots.find((pl) => pl.faction !== mn.faction && dist(mn.x, mn.y, pl.x, pl.y) < 48) : null;
        if (hitAlien || hitPilot) {
          tripped = true;
          for (const a of [...s.aliens]) {
            if (dist(mn.x, mn.y, a.x, a.y) <= 180) this.damageAlien(a, Math.max(1, Math.round(a.hp * 0.15 * mineMult)), 'nuke');
          }
          for (const pl of [...s.pilots]) {
            if (pl.faction !== mn.faction && dist(mn.x, mn.y, pl.x, pl.y) <= 180) {
              if (mn.kind === 'slm01') pl.slowTimer = 4.0;
              else this.damageRivalPilot(pl, Math.max(1, Math.round(pl.hp * 0.15 * mineMult)), 'nuke');
            }
          }
        }
      }
      if (tripped) {
        this.emit('explosion', { x: mn.x, y: mn.y, size: 32 });
        s.mines.splice(i, 1);
      }
    }
  }

  updateCbs(dt) {
    const s = this.state;
    const cbs = s.cbs;
    if (!cbs.built || s.mapId !== '4-4') return;
    cbs.fireCd = Math.max(0, cbs.fireCd - dt);
    const p = s.player;
    if (p.alive && cbs.faction === s.faction && dist(p.x, p.y, cbs.x, cbs.y) < 280) {
      const st = this.getComputedStats();
      p.shield = Math.min(st.maxShield, p.shield + (120 * cbs.modules.repair) * dt);
    }
    if (cbs.fireCd <= 0) {
      const host = s.pilots.find((pl) => pl.faction !== cbs.faction && dist(cbs.x, cbs.y, pl.x, pl.y) < 420)
        || s.aliens.find((a) => dist(cbs.x, cbs.y, a.x, a.y) < 420);
      if (host) {
        cbs.fireCd = Math.max(0.35, 1.1 - cbs.modules.laser * 0.12);
        const dmg = 260 * cbs.modules.laser;
        s.lasers.push({ x0: cbs.x, y0: cbs.y, x1: host.x, y1: host.y, color: FACTIONS[cbs.faction].color, life: 0.16 });
        if (host.isPilot) this.damageRivalPilot(host, dmg, 'laser');
        else this.damageAlien(host, dmg, 'laser');
      }
    }
  }
}
