/**
 * Ship command systems: twin shield pools, auto-orbit, Flare combo, squad, radar,
 * navigator, home jump, chain bounties, kill feed, live events and the arena storm.
 * The methods are mixed into GameEngine.
 */
import { ALIENS, FACTIONS, MAPS, factionName, mapCode } from './data.js';
import { clamp, dist } from './ai.js';

const SQUAD_MAX = 2;
const EVENT_GAP = 100; // seconds of quiet between two live events
const FEED_LIFE = 12;
const HOME_JUMP = 5;
const EVENT_JUMP = 3;

const companyIndex = (faction) => ({ mmo: 1, eic: 2, vru: 3 }[faction] || 1);

const LIVE_EVENTS = [
  { id: 'brood', icon: '🧊', map: (n) => `${n}-6`, duration: 85, rewardMult: 2.5 },
  { id: 'comet', icon: '☄️', map: () => '4-4', duration: 95, rewardMult: 1.5 },
  { id: 'empress', icon: '👑', map: () => '4-4', duration: 85, rewardMult: 2 },
];

const BOUNTY_KINDS = [
  { kind: 'alien', goal: (c) => 4 + Math.min(6, c), hint: (n) => `${n}-2` },
  { kind: 'box', goal: (c) => 3 + Math.min(5, c), hint: () => '4-1' },
  { kind: 'pilot', goal: (c) => 2 + Math.min(4, Math.floor(c / 2)), hint: () => '4-4' },
  { kind: 'boss', goal: () => 1, hint: (n) => `${n}-6` },
];

/** Fields a new pilot starts with; also fills saves that predate these systems. */
export function commandState(faction, level = 1, saved = {}) {
  const chain = saved.bountyChain || 0;
  const known = BOUNTY_KINDS.some((b) => b.kind === saved.activeBounty?.kind) && saved.activeBounty.goal > 0;
  return {
    autoRetaliate: saved.autoRetaliate !== false,
    rsbCombo: !!saved.rsbCombo,
    autoOrbit: false,
    configShields: { 1: null, 2: null },
    groupIds: [],
    gpsDest: null,
    gpsRoute: [],
    killFeed: [],
    jumpIsHome: false,
    returnFireId: null,
    liveEvent: null,
    liveEventCd: EVENT_GAP,
    lowHpCd: 0,
    bountyChain: chain,
    activeBounty: known ? saved.activeBounty : rollBounty(level, chain, faction),
  };
}

export function rollBounty(level, chain, faction) {
  const n = companyIndex(faction);
  // Never point a beginner at a sector that is still locked
  const open = BOUNTY_KINDS.filter((b) => (MAPS[b.hint(n)]?.reqLevel || 1) <= level);
  const pick = (open.length ? open : [BOUNTY_KINDS[0]])[chain % Math.max(1, open.length)];
  const scale = 1 + chain * 0.22 + Math.max(0, level - 1) * 0.14;
  return {
    chain: chain + 1,
    kind: pick.kind,
    hint: pick.hint(n),
    progress: 0,
    goal: pick.goal(chain),
    reward: {
      credits: Math.round(9000 * scale),
      uridium: Math.round(220 * scale),
      xp: Math.round(2800 * scale),
      ee: 3 + Math.min(7, chain),
      disks: (chain + 1) % 3 === 0 ? 2 : 0,
    },
  };
}

/** Straight course to a point that bends around the black hole instead of crossing it. */
export function safeCourse(m, x, y, tx, ty) {
  const direct = Math.atan2(ty - y, tx - x);
  const bh = m.blackHole;
  if (!bh) return direct;
  const keep = bh.horizon + 420;
  const d = dist(x, y, bh.x, bh.y) || 1;
  const toHole = Math.atan2(bh.y - y, bh.x - x);
  let off = direct - toHole;
  while (off > Math.PI) off -= Math.PI * 2;
  while (off < -Math.PI) off += Math.PI * 2;
  const side = off >= 0 ? 1 : -1;
  if (d < keep) return Math.abs(off) > 1.9 ? direct : toHole + side * 1.9;
  const clear = Math.asin(keep / d);
  if (Math.abs(off) >= clear || dist(x, y, tx, ty) < d) return direct;
  return toHole + side * clear;
}

export const commandMethods = {
  // --- Twin shield pools: each configuration keeps its own charge ---

  switchConfig(cfgNum) {
    const s = this.state;
    const next = cfgNum === 2 ? 2 : 1;
    if (next === s.activeConfig) return next;
    s.configShields[s.activeConfig] = s.player.shield;
    s.activeConfig = next;
    const max = this.getComputedStats().maxShield;
    s.player.shield = clamp(s.configShields[next] ?? max, 0, max);
    this.reclampPlayerVitals(false);
    return next;
  },

  getReserveShieldRatio() {
    const s = this.state;
    const other = s.activeConfig === 1 ? 2 : 1;
    const max = this.getComputedStats(Date.now(), other).maxShield;
    return max > 0 ? clamp((s.configShields[other] ?? max) / max, 0, 1) : null; // no shield fitted there
  },

  _rechargeReserve(dt, now) {
    const s = this.state;
    const other = s.activeConfig === 1 ? 2 : 1;
    if (s.configShields[other] == null || s.player.inCombatTimer > 0) return;
    const st = this.getComputedStats(now, other);
    s.configShields[other] = Math.min(st.maxShield, s.configShields[other] + st.shieldRegen * 0.55 * dt);
  },

  // --- Toggles ---

  _toggle(key, label) {
    const s = this.state;
    s[key] = !s[key];
    this.toast(`${this.tr(label)}: ${this.tr(s[key] ? 'on' : 'off')}`);
    return s[key];
  },
  toggleAutoOrbit() { return this._toggle('autoOrbit', 'autoOrbit'); },
  toggleRsbCombo() { return this._toggle('rsbCombo', 'flareCombo'); },
  toggleAutoRetaliate() { return this._toggle('autoRetaliate', 'retaliate'); },

  /** The unit behind the current lock, whatever its kind. */
  getLockedUnit() {
    const s = this.state;
    const id = s.targetId;
    if (!id) return null;
    const dn = s.dreadnought?.alive ? s.dreadnought : null;
    const lv = s.leviathan?.alive ? s.leviathan : null;
    if (dn) {
      if (dn.id === id) return dn;
      const node = dn.nodes.find((n) => n.alive && n.id === id);
      if (node) return node;
    }
    if (lv) {
      if (lv.id === id) return lv;
      const seg = lv.segments.find((g) => g.alive && g.id === id);
      if (seg) return seg;
    }
    return s.aliens.find((a) => a.id === id) || s.pilots.find((p) => p.id === id) || null;
  },

  /** Heading that circles the locked target just inside laser range, or null. */
  _orbitHeading(st) {
    const t = this.getLockedUnit();
    if (!t) return null;
    const p = this.state.player;
    const giant = /^(dread|lev)_/.test(t.id);
    const m = MAPS[this.state.mapId];
    const b = this.getMapBounds();
    const zone = this.state.event?.zone;
    // Safety first: leave the map edge, the gravity well and the storm before circling again
    if (p.x < 170 || p.y < 170 || p.x > b.width - 170 || p.y > b.height - 170) return Math.atan2(b.height / 2 - p.y, b.width / 2 - p.x);
    if (zone && dist(p.x, p.y, zone.x, zone.y) > zone.r - 80) return Math.atan2(zone.y - p.y, zone.x - p.x);
    if (m.blackHole && dist(p.x, p.y, m.blackHole.x, m.blackHole.y) < m.blackHole.horizon + 260) return Math.atan2(p.y - m.blackHole.y, p.x - m.blackHole.x);
    const ideal = Math.max(245, st.maxRange - 45 + (giant ? 115 : 0));
    const d = dist(p.x, p.y, t.x, t.y);
    const to = Math.atan2(t.y - p.y, t.x - p.x);
    return to + Math.PI * (d > ideal + 30 ? 0.22 : d < ideal - 30 ? 0.78 : 0.5);
  },

  // --- Squad ---

  getGroupMembers() {
    const s = this.state;
    return s.groupIds.map((id) => s.pilots.find((p) => p.id === id && p.faction === s.faction)).filter(Boolean);
  },

  toggleGroup() {
    const s = this.state;
    if (this.getGroupMembers().length) {
      s.groupIds = [];
      this.toast(this.tr('squadOff'));
      return [];
    }
    s.groupIds = [];
    if (s.event?.type === 'jackpot' && s.event.ffa) {
      this.toast(this.tr('squadFfa'));
      return [];
    }
    const worth = (p) => (p.shipId === 'aegis' ? 100 : 0) + (p.isPro ? 40 : 0);
    const allies = s.pilots
      .filter((p) => p.faction === s.faction && !p.ward && p.aiState !== 'repairing_at_base' && p.aiState !== 'returning_to_portal')
      .sort((a, b) => worth(b) - worth(a))
      .slice(0, SQUAD_MAX);
    if (!allies.length) {
      this.toast(this.tr('squadNone'));
      return [];
    }
    s.groupIds = allies.map((p) => p.id);
    this.toast(this.tr('squadOn', { names: allies.map((p) => p.baseName).join(' & ') }));
    return s.groupIds;
  },

  // --- Radar ---

  getSectorFactionCounts() {
    const s = this.state;
    const counts = { mmo: 0, eic: 0, vru: 0 };
    if (s.player.alive) counts[s.faction] += 1;
    for (const p of s.pilots) if (counts[p.faction] != null && !p.ward) counts[p.faction] += 1;
    return counts;
  },

  /** Closest hostile units, nearest first. Allies and cloaked pilots stay out. */
  getNearbyTargets(limit = 6, range = 1100) {
    const s = this.state;
    const p = s.player;
    const ffa = s.event?.type === 'jackpot' && s.event.ffa;
    const out = [];
    const add = (u, name, kind) => {
      const d = dist(p.x, p.y, u.x, u.y);
      if (d <= range) out.push({ id: u.id, name, kind, hp: u.hp, maxHp: u.maxHp, d });
    };
    if (s.dreadnought?.alive) {
      for (const n of s.dreadnought.nodes) if (n.alive) add(n, n.name, 'boss');
      add(s.dreadnought, s.dreadnought.name, 'boss');
    }
    if (s.leviathan?.alive) add(s.leviathan, s.leviathan.name, 'boss');
    for (const o of s.pilots) {
      if ((!ffa && o.faction === s.faction) || o.cloakTimer > 0) continue;
      add(o, o.callsign, o.isAceBounty || o.wantedLevel ? 'ace' : 'pilot');
    }
    for (const a of s.aliens) add(a, a.name, ALIENS[a.typeId]?.isBoss ? 'boss' : 'alien');
    return out.sort((a, b) => a.d - b.d).slice(0, limit);
  },

  // --- Home jump ---

  startHomeJump() {
    const s = this.state;
    const p = s.player;
    const home = FACTIONS[s.faction]?.home || '1-1';
    if (!p.alive) return false;
    if (s.mapId === home) { this.toast(this.tr('homeAlready')); return false; }
    if (p.inCombatTimer > 0) { this.toast(this.tr('homeCombat', { n: Math.ceil(p.inCombatTimer) })); return false; }
    if (s.jumpTimer > 0) return true;
    this._holdCourse();
    this._startJump(home, HOME_JUMP, true);
    this.toast(this.tr('homeStart', { map: mapCode(home) }));
    return true;
  },

  /** A jump away from a portal needs a ship that stays put. */
  _holdCourse() {
    this.cancelGps(true);
    Object.assign(this.state, { waypoint: null, autopilot: false, autoOrbit: false });
  },

  _startJump(mapId, secs, isHome = false) {
    const s = this.state;
    s.jumpTimer = secs;
    s.jumpTarget = mapId;
    s.jumpOrigin = { x: s.player.x, y: s.player.y };
    s.jumpIsHome = isHome;
    this.emit('warp', { to: mapId });
  },

  // --- Navigator: flies through several sectors on its own ---

  setGpsDestination(mapId) {
    const s = this.state;
    const dest = MAPS[mapId];
    if (!dest || dest.isGate || dest.isJackpot) return false;
    if (s.mapId === mapId) { this.cancelGps(true); this.toast(this.tr('navHere')); return true; }
    if (s.level < dest.reqLevel) { this.toast(this.tr('navLevel', { n: dest.reqLevel })); return false; }
    const route = this.findMapRoute(s.mapId, mapId, s.level);
    const linked = route.every((id, i) => !i || MAPS[route[i - 1]].portals?.some((pt) => pt.to === id));
    if (!linked || route.length < 2) { this.toast(this.tr('navNone', { map: dest.name })); return false; }
    Object.assign(s, { gpsDest: mapId, gpsRoute: route, autopilot: false, autoOrbit: false, autoFire: false, waypoint: null });
    this.toast(this.tr('navOn', { map: dest.name, n: route.length - 1 }));
    return true;
  },

  cancelGps(silent = false) {
    const s = this.state;
    if (!s.gpsDest) return;
    s.gpsDest = null;
    s.gpsRoute = [];
    if (!silent) this.toast(this.tr('navOff'));
  },

  _gpsArrived(mapId) {
    const s = this.state;
    if (!s.gpsDest) return;
    if (s.gpsDest === mapId) {
      this.toast(this.tr('navDone', { map: MAPS[mapId].name }));
      this.cancelGps(true);
    } else {
      const dest = s.gpsDest;
      this.cancelGps(true);
      const route = this.findMapRoute(mapId, dest, s.level);
      if (MAPS[mapId].portals?.some((pt) => pt.to === route[1])) { s.gpsDest = dest; s.gpsRoute = route; }
    }
  },

  /** Course for this frame, or null when the navigator has nothing to do. */
  _gpsHeading(m) {
    const s = this.state;
    const p = s.player;
    const gate = m.portals?.find((pt) => pt.to === s.gpsRoute[1]);
    if (!gate) { this.cancelGps(); return null; }
    if (dist(p.x, p.y, gate.x, gate.y) <= 115) {
      if (!this.tryJumpPortal()) this.cancelGps();
      return null;
    }
    return safeCourse(m, p.x, p.y, gate.x, gate.y);
  },

  // --- Kill feed and wanted pilots ---

  pushKillFeed(killer, killerFaction, victim, victimFaction, weapon = '⚡') {
    const s = this.state;
    s.killFeed.unshift({ killer, killerFaction, victim, victimFaction, weapon, age: 0 });
    s.killFeed.length = Math.min(5, s.killFeed.length);
  },

  _pilotKill(attacker, target) {
    if (!attacker?.isPilot) return;
    attacker.killStreak = (attacker.killStreak || 0) + 1;
    const k = attacker.killStreak;
    const level = k >= 5 ? 3 : k >= 3 ? 2 : k >= 2 ? 1 : 0;
    this.pushKillFeed(attacker.baseName, attacker.faction, target.baseName, target.faction);
    if (level > (attacker.wantedLevel || 0)) {
      attacker.wantedLevel = level;
      attacker.cleanCallsign ||= attacker.callsign;
      attacker.callsign = `☠ ★${level} [${factionName(attacker.faction)}] ${attacker.baseName}`;
      if (attacker.faction !== this.state.faction && this.state.event?.type !== 'jackpot') {
        this.log(this.tr('wantedNow', { name: attacker.baseName, n: level, lum: 250 * level }), '#f43f5e');
      }
    }
  },

  _claimWanted(rival) {
    if (!rival.wantedLevel) return;
    const lum = 250 * rival.wantedLevel;
    const cr = 15000 * rival.wantedLevel;
    this.state.uridium += lum;
    this.state.credits += cr;
    this.toast(this.tr('wantedPaid', { n: rival.wantedLevel, lum, cr: cr.toLocaleString() }));
  },

  // --- Chain bounties ---

  recordBountyProgress(kind) {
    const b = this.state.activeBounty;
    if (!b || b.kind !== kind || b.progress >= b.goal) return;
    b.progress += 1;
    if (b.progress >= b.goal) this.toast(this.tr('bountyReady'));
  },

  claimActiveBounty() {
    const s = this.state;
    const b = s.activeBounty;
    if (!b || b.progress < b.goal) return false;
    s.credits += b.reward.credits;
    s.uridium += b.reward.uridium;
    s.extraEnergy += b.reward.ee;
    s.logDisks += b.reward.disks;
    this.addXp(b.reward.xp);
    s.bountyChain += 1;
    this.toast(this.tr('bountyPaid', { n: b.chain, lum: b.reward.uridium, ee: b.reward.ee }));
    s.activeBounty = rollBounty(s.level, s.bountyChain, s.faction);
    return true;
  },

  // --- Live events ---

  triggerLiveEvent(forceId = null) {
    const s = this.state;
    const n = companyIndex(s.faction);
    const pool = LIVE_EVENTS.filter((e) => (forceId ? e.id === forceId : (MAPS[e.map(n)]?.reqLevel || 1) <= s.level));
    s.liveEventCd = EVENT_GAP;
    if (!pool.length) return null;
    const pick = pool[Math.floor(this.rng() * pool.length)];
    s.liveEvent = { id: pick.id, icon: pick.icon, mapId: pick.map(n), rewardMult: pick.rewardMult, timeLeft: pick.duration };
    this._populateLiveEvent();
    this.toast(`${pick.icon} ${this.tr(`live_${pick.id}`)} · ${mapCode(s.liveEvent.mapId)}`);
    return s.liveEvent;
  },

  _populateLiveEvent() {
    const s = this.state;
    const ev = s.liveEvent;
    if (!ev || s.mapId !== ev.mapId) return;
    const b = this.getMapBounds();
    if (ev.id === 'brood' && !ev.placed) {
      this.spawnCubikonNest(b.width * 0.35, b.height * 0.42);
      this.spawnCubikonNest(b.width * 0.65, b.height * 0.58);
    } else if (ev.id === 'empress' && !ev.placed) {
      this.spawnAlien('emperor_kristallon', b.width * 0.5, b.height * 0.2);
    } else if (ev.id === 'comet' && !s.spaceball) {
      s.event = { type: 'spaceball', goals: { mmo: 0, eic: 0, vru: 0 } };
      s.spaceball = { x: b.width * 0.5, y: b.height * 0.2, vx: 0, vy: 0, hp: 999999 };
    }
    ev.placed = true;
  },

  joinLiveEvent() {
    const s = this.state;
    const ev = s.liveEvent;
    const p = s.player;
    const here = MAPS[s.mapId];
    if (!ev || !p.alive || here.isGate || here.isJackpot) return false;
    if (s.mapId === ev.mapId) {
      const t = (ev.id === 'comet' && s.spaceball)
        || s.aliens.find((a) => a.typeId === (ev.id === 'empress' ? 'emperor_kristallon' : 'cubikon'));
      if (t) s.waypoint = { x: t.x, y: t.y };
      return !!t;
    }
    if (s.level < MAPS[ev.mapId].reqLevel) { this.toast(this.tr('navLevel', { n: MAPS[ev.mapId].reqLevel })); return false; }
    if (p.inCombatTimer > 0) return this.setGpsDestination(ev.mapId);
    if (s.jumpTimer > 0) return true;
    this._holdCourse();
    this._startJump(ev.mapId, EVENT_JUMP);
    return true;
  },

  // --- Arena storm ---

  _startStorm(bounds) {
    const s = this.state;
    s.event.zone = { x: bounds.width / 2, y: bounds.height / 2, r: Math.hypot(bounds.width, bounds.height) / 2, min: 560, tick: 0 };
  },

  _updateStorm(dt) {
    const s = this.state;
    const z = s.event?.type === 'jackpot' && !s.event.won ? s.event.zone : null;
    if (!z) return;
    z.r = Math.max(z.min, z.r - 24 * dt);
    z.tick += dt;
    const p = s.player;
    const caught = p.alive && dist(p.x, p.y, z.x, z.y) > z.r;
    if (caught) s.inRadiation = true;
    if (z.tick < 1) return;
    z.tick -= 1;
    if (caught) this.damagePlayer(Math.round(this.getComputedStats().maxHp * 0.06));
    for (const o of [...s.pilots]) {
      if (dist(o.x, o.y, z.x, z.y) > z.r) this._damageAiVsAi(o, Math.round(o.maxHp * 0.06), null);
    }
  },

  /** Clocks that run every frame. */
  _tickCommand(dt, st) {
    const s = this.state;
    const p = s.player;
    const m = MAPS[s.mapId];
    s.killFeed = s.killFeed.filter((k) => (k.age += dt) < FEED_LIFE);
    if (s.liveEvent) {
      s.liveEvent.timeLeft -= dt;
      // The hunt ends with its prey, so it cannot be farmed by leaving and coming back
      if (s.liveEvent.id === 'empress' && s.liveEvent.placed && s.mapId === s.liveEvent.mapId
        && !s.aliens.some((a) => a.typeId === 'emperor_kristallon')) s.liveEvent.timeLeft = 0;
      if (s.liveEvent.timeLeft <= 0) {
        if (s.liveEvent.id === 'comet' && s.event?.type === 'spaceball') {
          s.event = null;
          s.spaceball = null;
          if (s.targetId === 'spaceball') { s.targetId = null; s.autoFire = false; }
        }
        s.liveEvent = null;
      }
    } else if (!m.isGate && !m.isJackpot && !this.storyQuiet()) {
      s.liveEventCd -= dt;
      if (s.liveEventCd <= 0) this.triggerLiveEvent();
    }
    // A lock taken by return fire is let go once the attacker is left behind
    if (s.returnFireId) {
      const foe = s.targetId === s.returnFireId ? this.getLockedUnit() : null;
      if (!foe) s.returnFireId = null;
      else if (!s.autoOrbit && dist(p.x, p.y, foe.x, foe.y) > st.maxRange + 200) {
        s.returnFireId = null;
        s.targetId = null;
        s.autoFire = false;
      }
    }
    s.lowHpCd = Math.max(0, s.lowHpCd - dt);
    if (p.alive && p.hp < st.maxHp * 0.25 && s.lowHpCd <= 0) {
      s.lowHpCd = 2;
      this.emit('lowHp');
    }
  },
};
