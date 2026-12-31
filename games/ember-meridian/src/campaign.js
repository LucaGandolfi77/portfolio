/**
 * Runs the story: one step at a time, always restartable. A step has three phases:
 *   go    the pilot still has to reach the sector and the mark
 *   live  enemies, convoys and pods are in play
 *   wait  a short pause after a failure, then back to `go`
 * Only chapter and step are saved. Everything in play is rebuilt, so dying, leaving or
 * reloading simply starts the current step again.
 */
import { ALIENS, FACTIONS, MAPS, SHIPS } from './data.js';
import { clamp, dist, steer } from './ai.js';
import { makeElite } from './encounters.js';
import { CHAPTERS, GUIDE, SPEAKERS } from './story.js';
import { getLang } from './i18n.js';

const REACH = 420;
const RETRY = 4;
const WAVE_GAP = 26;
const SAY_TIME = 9;

export const tx = (o) => (o ? (getLang() === 'it' ? o.it : o.en) : '');

export function campaignState(saved = null) {
  return {
    on: !!saved?.on,
    guide: !!saved?.guide,
    ch: clamp(Math.floor(saved?.ch) || 0, 0, 6),
    step: Math.max(0, Math.floor(saved?.step) || 0),
  };
}

export const campaignMethods = {
  /** Called by the interface: new pilots start with the lessons, older saves go straight to chapter one. */
  startCampaign(guide = true) {
    const s = this.state;
    s.campaign = campaignState({ on: true, guide });
    this._missionReset();
    if (!guide) return;
    // The lessons take place in a calm corner
    const m = MAPS[s.mapId];
    const b = this.getMapBounds();
    const near = GUIDE.steps.filter((x) => x.at).map((x) => [x.at[0] * b.width, x.at[1] * b.height]);
    s.aliens = s.aliens.filter((a) => !near.some(([x, y]) => dist(a.x, a.y, x, y) < 900) && dist(a.x, a.y, m.station.x, m.station.y) > 1100);
  },

  skipGuide() {
    const s = this.state;
    if (!s.campaign.guide) return;
    this._clearMission();
    s.campaign.guide = false;
    s.campaign.step = 0;
    if (!Object.keys(s.mods.owned).length) this.gainModule('prism', true);
    this._missionReset();
  },

  currentChapter() {
    const c = this.state?.campaign;
    if (!c?.on) return null;
    return c.guide ? GUIDE : CHAPTERS[this.state.faction]?.[c.ch] || null;
  },
  currentStep() {
    const ch = this.currentChapter();
    return ch ? ch.steps[this.state.campaign.step] || ch.steps[0] : null;
  },

  /** Lessons and set pieces are not interrupted by ambushes, skirmishes or live events. */
  storyQuiet() {
    const s = this.state;
    return !!(s.campaign?.on && (s.campaign.guide || s.mission?.phase === 'live'));
  },

  /** Rival pilots leave the pilot alone in the sector where the current chapter takes place. */
  storyTruce() {
    const s = this.state;
    return !!s.campaign?.on && s.mapId === this.missionMap() && s.level >= (this.currentChapter()?.level || 99);
  },

  /** Packs that happen to live where a chapter is set move elsewhere, while nobody is looking. */
  _clearMarks() {
    const s = this.state;
    const ch = this.currentChapter();
    if (!ch || s.campaign.guide || s.mapId !== this.missionMap()) return;
    const marks = ch.steps.filter((x) => x.at).map((x) => this._point(x.at));
    const moved = new Map();
    for (const a of s.aliens) {
      if (a.mission || a.mode !== 'idle' || a.typeId === 'cubikon' || a.ownerCubikonId || a.homeX == null) continue;
      if (dist(a.x, a.y, s.player.x, s.player.y) < 1100 || !marks.some((k) => dist(a.homeX, a.homeY, k.x, k.y) < 850)) continue;
      const key = a.packId || a.id;
      if (!moved.has(key)) {
        let spot = null;
        for (let i = 0; i < 12 && !spot; i++) {
          const q = this.freeSpot(MAPS[s.mapId]);
          if (dist(q.x, q.y, s.player.x, s.player.y) > 1100 && !marks.some((k) => dist(q.x, q.y, k.x, k.y) < 850)) spot = q;
        }
        moved.set(key, spot);
      }
      const to = moved.get(key);
      if (!to) continue;
      a.x += to.x - a.homeX; a.y += to.y - a.homeY;
      a.homeX = to.x; a.homeY = to.y;
      a.wander = null;
    }
  },

  radio(text, who = this.state.faction) {
    this.state.radio = { who: SPEAKERS[who] ? who : 'mmo', text, t: SAY_TIME };
    this.emit('radio');
  },

  /** Sector entry, death, load and step changes all land here. */
  _missionReset(quiet = false) {
    const s = this.state;
    const heard = s.mission?.heard;
    s.mission = { phase: 'go', t: 0, units: [], count: 0, goal: 0, mark: null, wave: 0, from: null, heard: null };
    const step = this.currentStep();
    if (!step) return;
    const key = `${this.currentChapter().id}:${s.campaign.step}`;
    s.mission.heard = key;
    this._clearMarks();
    if (heard !== key && !quiet) this.radio(step.say);
  },

  _clearMission() {
    const s = this.state;
    s.aliens = s.aliens.filter((a) => !a.mission);
    s.pilots = s.pilots.filter((p) => !p.ward);
    s.boxes = s.boxes.filter((b) => b.kind !== 'missionBox');
    s.hazards = s.hazards.filter((h) => !h.lesson);
    if (s.targetId && !this.getLockedUnit()) { s.targetId = null; s.autoFire = false; }
  },

  missionMap() {
    const ch = this.currentChapter();
    return ch ? ch.map || FACTIONS[this.state.faction].home : null;
  },

  _point(frac) {
    const b = this.getMapBounds(this.missionMap());
    return { x: frac[0] * b.width, y: frac[1] * b.height };
  },

  /** What the interface shows, or null when there is nothing left to do. */
  missionInfo() {
    const s = this.state;
    const ch = this.currentChapter();
    const step = this.currentStep();
    if (!ch || !step) return null;
    const mi = s.mission;
    const ward = mi.wardId && s.pilots.find((p) => p.id === mi.wardId);
    const map = this.missionMap();
    if (ward) ward.baseName = ward.callsign = tx(step.name); // the language can change mid-mission
    return {
      guide: s.campaign.guide,
      number: s.campaign.ch + 1,
      total: CHAPTERS[s.faction].length,
      title: tx(ch.title),
      step, phase: mi.phase, map,
      locked: s.level < ch.level ? ch.level : 0,
      here: s.mapId === map,
      count: Math.floor(mi.count), goal: mi.goal,
      wardHp: ward ? ward.hp / ward.maxHp : null, wardName: ward?.baseName,
      waiting: !!mi.waiting,
    };
  },

  /** Sends the ship to the mark, or toward the right sector. */
  goToMission() {
    const s = this.state;
    const map = this.missionMap();
    if (!map) return false;
    if (s.mapId !== map) return this.setGpsDestination(map);
    if (!s.mission.mark) return false;
    this.cancelGps(true);
    s.autopilot = false;
    s.waypoint = { x: s.mission.mark.x, y: s.mission.mark.y };
    return true;
  },

  updateCampaign(dt) {
    const s = this.state;
    if (s.radio && (s.radio.t -= dt) <= 0) s.radio = null;
    const ch = this.currentChapter();
    const step = this.currentStep();
    if (!ch || !step) return;
    const mi = s.mission;
    const p = s.player;
    mi.mark = null;
    if (!p.alive || s.level < ch.level) return;
    const map = this.missionMap();
    if (s.mapId !== map) {
      if (MAPS[s.mapId].isGate || MAPS[s.mapId].isJackpot) return;
      if (mi.routeFrom !== s.mapId) {
        mi.routeFrom = s.mapId;
        mi.via = this.findMapRoute(s.mapId, map, s.level)[1];
      }
      const gate = MAPS[s.mapId].portals.find((pt) => pt.to === mi.via);
      if (gate) mi.mark = { x: gate.x, y: gate.y };
      return;
    }
    if (mi.phase === 'wait') {
      mi.t -= dt;
      if (mi.t <= 0) this._missionReset(true);
      return;
    }
    if (mi.phase === 'go') {
      const at = step.at ? this._point(step.at) : null;
      mi.mark = at;
      if (at && dist(p.x, p.y, at.x, at.y) > REACH) return;
      this._beginStep(step, at || { x: p.x, y: p.y });
    }
    mi.t += dt;
    if (STEPS[step.type].run(this, step, mi, dt)) this._completeStep(ch);
  },

  _beginStep(step, at) {
    const mi = this.state.mission;
    Object.assign(mi, { phase: 'live', t: 0, at, count: 0, goal: step.goal || step.n || 0 });
    if (step.grant) this.gainModule(step.grant);
    STEPS[step.type].start?.(this, step, mi, at);
    if (step.at) this.emit('alert', { x: at.x, y: at.y });
  },

  _completeStep(ch) {
    const s = this.state;
    const c = s.campaign;
    this._clearMission();
    this.emit('missionStep');
    c.step += 1;
    if (c.step < ch.steps.length) { this._missionReset(); return; }
    c.step = 0;
    s.credits += ch.reward.credits;
    s.uridium += ch.reward.uridium;
    this.addXp(ch.reward.xp);
    if (ch.module) this.gainModule(ch.module);
    s.streakBanner = {
      title: tx(ch.title), color: '#4ade80', timer: 4,
      sub: this.tr('chapterDone', { cr: ch.reward.credits.toLocaleString(), lum: ch.reward.uridium }),
    };
    if (c.guide) c.guide = false;
    else c.ch += 1;
    this.emit('missionDone');
    this._missionReset();
    if (ch.end) this.radio(ch.end);
  },

  _failStep(key) {
    const s = this.state;
    this._clearMission();
    s.mission.phase = 'wait';
    s.mission.t = RETRY;
    s.mission.wardId = null;
    this.toast(this.tr(key));
    this.emit('missionFail');
  },

  /** Enemies of the story: they never give up, are not replaced and may hunt a convoy instead of the pilot. */
  _missionPack(types, x, y, { prey = null, hull = 1, elite = false, spread = 90 } = {}) {
    const mi = this.state.mission;
    const pack = `story_${this.nextId++}`;
    this.state.packs[pack] = { value: 0, byPlayer: false };
    types.forEach((type, i) => {
      const ang = (i / types.length) * Math.PI * 2;
      const r = i ? spread + ALIENS[type].size : 0;
      const a = this.spawnAlien(type, x + Math.cos(ang) * r, y + Math.sin(ang) * r, { mission: true, prey, packId: pack, mode: 'fight', homeX: x, homeY: y });
      for (const k of ['hp', 'maxHp', 'shield', 'maxShield']) a[k] = Math.round(a[k] * hull);
      if (elite && i === 0) makeElite(a);
      mi.units.push(a.id);
    });
  },

  /** How many of the step's enemies are still flying, whoever shot the others down. */
  _missionAlive() {
    const ids = new Set(this.state.mission.units);
    return this.state.aliens.reduce((n, a) => n + (ids.has(a.id) ? 1 : 0), 0);
  },

  _spawnWard(step, at, model, still) {
    const s = this.state;
    const ship = SHIPS.find((x) => x.id === model) || SHIPS[0];
    const w = this.spawnRivalPilot(s.faction, 'defender', at.x, at.y, false);
    Object.assign(w, {
      ward: true, still, shipId: ship.id, model: still ? 'beacon' : ship.model, skinId: 'default', drones: 0, isPro: false,
      baseName: tx(step.name), callsign: tx(step.name), hp: step.hp, maxHp: step.hp, shield: 0, maxShield: 0,
      vx: 0, vy: 0, angle: 0, size: still ? 44 : 34, speed: 92, formation: 'standard',
    });
    s.mission.wardId = w.id;
    return w;
  },
  _ward() { return this.state.pilots.find((p) => p.id === this.state.mission.wardId); },

  /** A lesson asks to leave marked areas; encounters.js reports every clean dodge. */
  onDodge() {
    const step = this.currentStep();
    if (step?.check === 'dodge' && this.state.mission.phase === 'live') this.state.mission.count += 1;
  },
  onMissionBox() { this.state.mission.count += 1; },

  /** The courier of a chase: flies a fixed course and leaves blasts in its trail. */
  updateRunner(a, dt) {
    const s = this.state;
    const path = this.currentStep()?.path;
    if (!path) return;
    const to = this._point(path[Math.min(a.leg, path.length - 1)]);
    if (dist(a.x, a.y, to.x, to.y) < 130) a.leg += 1;
    // Slower than the pilot's own ship, whatever it is; every tenth of lost hull slows it a little more
    const spd = this.getComputedStats().speed * (0.84 + 0.12 * (a.hp / a.maxHp));
    const ang = Math.atan2(to.y - a.y, to.x - a.x) + Math.sin(s.mission.t * 1.7) * 0.35;
    steer(a, Math.cos(ang) * spd, Math.sin(ang) * spd, dt, { accel: 5 });
    a.dropCd = (a.dropCd ?? 1.5) - dt;
    if (a.dropCd <= 0 && dist(a.x, a.y, s.player.x, s.player.y) < 620) {
      a.dropCd = 1.9;
      this.addHazard({ kind: 'circle', x: a.x - Math.cos(a.angle) * 60, y: a.y - Math.sin(a.angle) * 60, r: 80, dur: 1.1, dmg: 260 + s.level * 60, color: '#fb923c', ownerId: a.id });
    }
  },

  /** Convoys and buildings live among the allied pilots, so enemies, bolts and blasts reach them. */
  updateWard(w, dt) {
    const s = this.state;
    const step = this.currentStep();
    w.inCombatTimer = Math.max(0, w.inCombatTimer - dt);
    if (w.still || step?.type !== 'escort') return;
    const p = s.player;
    const to = this._point(step.to);
    s.mission.waiting = !p.alive || dist(p.x, p.y, w.x, w.y) > 760;
    const pace = s.mission.waiting ? 0 : w.inCombatTimer > 0 ? 0.6 : 1;
    const ang = Math.atan2(to.y - w.y, to.x - w.x);
    steer(w, Math.cos(ang) * w.speed * pace, Math.sin(ang) * w.speed * pace, dt, { accel: 1.6, turn: 2 });
  },
};

const around = (engine, x, y, r) => {
  const b = engine.getMapBounds();
  const ang = engine.rng() * Math.PI * 2;
  return { x: clamp(x + Math.cos(ang) * r, 260, b.width - 260), y: clamp(y + Math.sin(ang) * r, 260, b.height - 260) };
};

/** start() sets the scene once; run() returns true when the step is done. */
const STEPS = {
  act: {
    start(engine, step, mi) {
      const p = engine.state.player;
      mi.last = { x: p.x, y: p.y };
      mi.cd = 1.2;
    },
    run(engine, step, mi, dt) {
      const s = engine.state;
      const p = s.player;
      if (step.check === 'fly') {
        mi.count = Math.min(step.goal, mi.count + dist(p.x, p.y, mi.last.x, mi.last.y) / 6);
        mi.last = { x: p.x, y: p.y };
      } else if (step.check === 'dodge') {
        mi.cd -= dt;
        if (mi.cd <= 0 && !p.inPeaceZone) {
          mi.cd = 3.2;
          engine.addHazard({ kind: 'circle', x: p.x + p.vx * 0.3, y: p.y + p.vy * 0.3, r: 115, dur: 1.9, dmg: 220, color: '#f43f5e', ownerId: 'lesson', lesson: true });
        }
      } else if (step.check === 'dock') {
        const st = MAPS[s.mapId].station;
        mi.mark = { x: st.x, y: st.y };
        if (dist(p.x, p.y, st.x, st.y) < 235) mi.count = 1;
      } else if (step.check === 'fit') {
        if (s.mods.fit.length) mi.count = 1;
      }
      return mi.count >= step.goal;
    },
  },
  kill: {
    start(engine, step, mi, at) {
      const p = engine.state.player;
      // On the far side of the mark, so nobody appears on top of the ship
      const ang = Math.atan2(at.y - p.y, at.x - p.x);
      engine._missionPack(step.pack, at.x + Math.cos(ang) * 160, at.y + Math.sin(ang) * 160, step);
      mi.goal = mi.units.length;
    },
    run(engine, step, mi) {
      const left = engine._missionAlive();
      mi.count = mi.goal - left;
      return left === 0;
    },
  },
  collect: {
    start(engine, step, mi, at) {
      const s = engine.state;
      for (let i = 0; i < step.n; i++) {
        const ang = (i / step.n) * Math.PI * 2 + engine.rng() * 0.6;
        const r = (step.spread || 420) * (0.6 + engine.rng() * 0.4);
        s.boxes.push({ id: `box_${engine.nextId++}`, kind: 'missionBox', x: at.x + Math.cos(ang) * r, y: at.y + Math.sin(ang) * r, size: 20 });
      }
      if (step.guard) {
        const q = around(engine, at.x, at.y, 460);
        engine._missionPack(step.guard, q.x, q.y);
      }
    },
    run(engine, step, mi) {
      const p = engine.state.player;
      let best = Infinity;
      for (const b of engine.state.boxes) {
        if (b.kind !== 'missionBox') continue;
        const d = dist(p.x, p.y, b.x, b.y);
        if (d < best) { best = d; mi.mark = { x: b.x, y: b.y }; }
      }
      return mi.count >= step.n;
    },
  },
  escort: {
    start(engine, step, mi, at) {
      engine._spawnWard(step, at, 'bigboy', false);
      mi.from = at;
      mi.goal = 100;
    },
    run(engine, step, mi) {
      const w = engine._ward();
      if (!w) { engine._failStep('convoyLost'); return false; }
      const to = engine._point(step.to);
      const total = dist(mi.from.x, mi.from.y, to.x, to.y);
      const left = dist(w.x, w.y, to.x, to.y);
      mi.count = clamp((1 - left / total) * 100, 0, 100);
      mi.mark = { x: w.x, y: w.y };
      const next = step.waves[mi.wave];
      if (next && mi.count >= next[0] * 100) {
        mi.wave += 1;
        const q = around(engine, w.x, w.y, 620);
        engine._missionPack(next[1], q.x, q.y, { prey: w.id });
        engine.emit('alert', { x: q.x, y: q.y });
        engine.toast(engine.tr('convoyAttack', { name: tx(step.name) }));
      }
      return left < 90;
    },
  },
  defend: {
    start(engine, step, mi, at) {
      engine._spawnWard(step, at, 'phoenix', true);
      mi.goal = step.waves.length;
      mi.next = 2.5;
    },
    run(engine, step, mi, dt) {
      const w = engine._ward();
      if (!w) { engine._failStep('siteLost'); return false; }
      mi.mark = { x: w.x, y: w.y };
      const left = engine._missionAlive();
      if (!left && mi.wave > 0) mi.next = Math.min(mi.next, 3);
      mi.count = mi.wave - (left ? 1 : 0);
      if (mi.wave >= step.waves.length) return left === 0;
      mi.next -= dt;
      if (mi.next > 0) return false;
      mi.next = WAVE_GAP;
      const q = around(engine, w.x, w.y, 680);
      engine._missionPack(step.waves[mi.wave], q.x, q.y, { prey: w.id });
      mi.wave += 1;
      engine.emit('alert', { x: q.x, y: q.y });
      engine.toast(engine.tr('waveComing', { n: mi.wave, total: step.waves.length }));
      return false;
    },
  },
  chase: {
    start(engine, step, mi, at) {
      const first = engine._point(step.path[0]);
      const ang = Math.atan2(first.y - at.y, first.x - at.x);
      const a = engine.spawnAlien(step.unit, at.x + Math.cos(ang) * 260, at.y + Math.sin(ang) * 260, { mission: true, runner: true, leg: 0, name: tx(step.name), angle: ang, mode: 'fight' });
      for (const k of ['hp', 'maxHp', 'shield', 'maxShield']) a[k] = Math.round(a[k] * step.hull);
      mi.units = [a.id];
      mi.goal = 100;
    },
    run(engine, step, mi) {
      const a = engine.state.aliens.find((o) => o.id === mi.units[0]);
      if (!a) return true;
      const p = engine.state.player;
      mi.mark = { x: a.x, y: a.y };
      mi.count = 100 - (100 * (a.hp + a.shield)) / (a.maxHp + a.maxShield);
      if (a.leg >= step.path.length || dist(a.x, a.y, p.x, p.y) > 1700) {
        engine.emit('warp', { to: 'out' });
        engine._failStep('runnerGone');
      }
      return false;
    },
  },
  boss: {
    start(engine, step, mi, at) {
      engine._missionPack([step.unit], at.x, at.y);
      mi.goal = 1;
    },
    run(engine, step, mi) { return engine._missionAlive() === 0; },
  },
};
