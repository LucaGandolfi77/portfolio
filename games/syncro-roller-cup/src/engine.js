/**
 * Syncro Roller Cup — Headless Game & Live Choreography Simulation Engine
 * Manages 16-girl squad state, 5-tier World Cup campaign, 3-round program builder,
 * live formation kinematics, Push/Balance coaching interventions, Sync Pulse,
 * Judge scoring panel, upgrades, and localStorage persistence.
 */

import {
  COMPETITIONS,
  DEFAULT_SQUAD,
  ELEMENTS,
  FIGURES,
  ROLE_META,
  UPGRADES,
  getSynergy,
} from './data.js';
import { getFormationKinematics } from './formations.js';

export const SAVE_KEY = 'syncro-roller-cup-save-v1';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export class SyncroEngine {
  constructor(opts = {}) {
    this.rng = opts.rng || Math.random;
    this.storage = opts.storage !== undefined
      ? opts.storage
      : (typeof localStorage !== 'undefined' ? localStorage : null);

    this.listeners = new Set();
    this.resetCampaign(false);
    if (!opts.skipLoad) {
      this.load();
    }
  }

  on(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(type, payload = {}) {
    for (const fn of this.listeners) {
      try {
        fn(type, payload);
      } catch (_e) {
        // isolate UI listener errors
      }
    }
  }

  resetCampaign(persist = true) {
    this.teamName = 'Stelle Syncro 16';
    this.funds = 250;
    this.reputation = 0;
    this.unlockedTier = 1; // 1..5 (5 = World Cup)
    this.worldCupWon = false;
    this.medals = {}; // compId -> 'gold' | 'silver' | 'bronze'
    this.bestScores = {}; // compId -> number
    this.upgrades = {
      bearings: 0,
      wheels: 0,
      stamina_camp: 0,
      choreo_lab: 0,
    };

    // Clone all 16 girls with live condition fields
    this.squad = DEFAULT_SQUAD.map((g) => ({
      ...g,
      energy: 100,
      morale: 90,
      xp: 0,
      level: 1,
    }));

    this.activeComp = null;
    this.round = null;
    if (persist) this.save();
  }

  applyRealSquadPreset(preset) {
    if (!preset || !Array.isArray(preset.girls) || preset.girls.length !== 16) {
      return { ok: false, reason: 'Invalid 16-skater preset' };
    }
    this.teamName = preset.teamName || this.teamName;
    this.squad = preset.girls.map((g, idx) => {
      const prev = this.squad[idx] || {};
      return {
        ...g,
        energy: prev.energy ?? 100,
        morale: prev.morale ?? 92,
        xp: prev.xp ?? 0,
        level: prev.level ?? 1,
      };
    });
    this.save();
    this.emit('squadPreset', { teamName: this.teamName });
    return { ok: true, teamName: this.teamName };
  }

  getUpgradeBonus(stat) {
    let bonus = 0;
    for (const u of UPGRADES) {
      if (u.stat === stat) {
        bonus += (this.upgrades[u.id] || 0) * u.bonusPerLevel;
      }
    }
    return bonus;
  }

  getEffectiveStats(girl) {
    return {
      drive:   clamp(girl.drive + this.getUpgradeBonus('drive') + (girl.level - 1) * 2, 40, 115),
      balance: clamp(girl.balance + this.getUpgradeBonus('balance') + (girl.level - 1) * 2, 40, 115),
      sync:    clamp(girl.sync + this.getUpgradeBonus('sync') + (girl.level - 1) * 2, 40, 115),
      stamina: clamp(girl.stamina + this.getUpgradeBonus('stamina') + (girl.level - 1) * 2, 40, 115),
    };
  }

  getSquadOverall() {
    let sum = 0;
    for (const g of this.squad) {
      const s = this.getEffectiveStats(g);
      sum += (s.drive + s.balance + s.sync + s.stamina) / 4;
    }
    return Math.round(sum / this.squad.length);
  }

  getAverageEnergy() {
    const total = this.squad.reduce((acc, g) => acc + g.energy, 0);
    return Math.round(total / this.squad.length);
  }

  // -------------------------------------------------------------------------
  // Upgrades & Squad Management
  // -------------------------------------------------------------------------

  getUpgradeCost(upgradeId) {
    const u = UPGRADES.find((x) => x.id === upgradeId);
    if (!u) return Infinity;
    const lvl = this.upgrades[upgradeId] || 0;
    if (lvl >= u.maxLevel) return Infinity;
    return u.baseCost + lvl * u.stepCost;
  }

  buyUpgrade(upgradeId) {
    const u = UPGRADES.find((x) => x.id === upgradeId);
    if (!u) return { ok: false, reason: 'Unknown upgrade' };
    const lvl = this.upgrades[upgradeId] || 0;
    if (lvl >= u.maxLevel) return { ok: false, reason: 'Max level reached' };
    const cost = this.getUpgradeCost(upgradeId);
    if (this.funds < cost) return { ok: false, reason: 'Not enough funds' };
    this.funds -= cost;
    this.upgrades[upgradeId] = lvl + 1;
    this.save();
    this.emit('upgrade', { upgradeId, level: lvl + 1 });
    return { ok: true, level: lvl + 1 };
  }

  recoverSquad(cost = 100) {
    const avg = this.getAverageEnergy();
    if (avg >= 99) return { ok: false, reason: 'Squad already at peak energy' };
    if (this.funds < cost) return { ok: false, reason: 'Not enough funds' };
    this.funds -= cost;
    for (const g of this.squad) {
      g.energy = 100;
      g.morale = clamp(g.morale + 10, 0, 100);
    }
    this.save();
    this.emit('recover', {});
    return { ok: true };
  }

  trainSkater(skaterId, focusStat, cost = 75) {
    const g = this.squad.find((s) => s.id === skaterId);
    if (!g) return { ok: false, reason: 'Skater not found' };
    if (!['drive', 'balance', 'sync', 'stamina'].includes(focusStat)) {
      return { ok: false, reason: 'Invalid stat' };
    }
    if (this.funds < cost) return { ok: false, reason: 'Not enough funds' };
    if (g[focusStat] >= 99) return { ok: false, reason: 'Stat maxed out' };
    this.funds -= cost;
    g[focusStat] = clamp(g[focusStat] + 3, 40, 99);
    g.morale = clamp(g.morale + 4, 0, 100);
    this.save();
    this.emit('train', { skaterId, focusStat, value: g[focusStat] });
    return { ok: true, value: g[focusStat] };
  }

  // -------------------------------------------------------------------------
  // Competition Flow (3 Rounds per Event)
  // -------------------------------------------------------------------------

  startCompetition(compId) {
    const comp = COMPETITIONS.find((c) => c.id === compId);
    if (!comp) return { ok: false, reason: 'Competition not found' };
    if (comp.tier > this.unlockedTier) return { ok: false, reason: 'Competition locked' };

    // Light pre-event warmup recovery (+15% energy automatically between tournaments)
    for (const g of this.squad) {
      g.energy = clamp(g.energy + 18, 45, 100);
    }

    this.activeComp = {
      compId: comp.id,
      comp,
      currentRound: 1,
      totalRounds: comp.rounds,
      totalScore: 0,
      roundHistory: [],
      usedFigures: [],
      usedElements: [],
      selectedFigureId: FIGURES[Math.min(comp.tier - 1, FIGURES.length - 1)].id,
      selectedElementId: ELEMENTS[0].id,
      finished: false,
      medal: null,
      prizeEarned: 0,
      rivalsProgress: comp.rivals.map((r) => ({
        name: r.name,
        target: r.target,
        score: 0,
      })),
    };
    this.round = null;
    this.emit('competitionStart', { comp });
    return { ok: true, activeComp: this.activeComp };
  }

  selectProgram(figureId, elementId) {
    if (!this.activeComp) return;
    if (figureId && FIGURES.some((f) => f.id === figureId)) {
      this.activeComp.selectedFigureId = figureId;
    }
    if (elementId && ELEMENTS.some((e) => e.id === elementId)) {
      this.activeComp.selectedElementId = elementId;
    }
    this.emit('programChange', {
      figureId: this.activeComp.selectedFigureId,
      elementId: this.activeComp.selectedElementId,
    });
  }

  getProgramPreview() {
    if (!this.activeComp) return null;
    const fig = FIGURES.find((f) => f.id === this.activeComp.selectedFigureId) || FIGURES[0];
    const el = ELEMENTS.find((e) => e.id === this.activeComp.selectedElementId) || ELEMENTS[0];
    const synergy = getSynergy(fig.id, el.id);
    const isFreshFigure = !this.activeComp.usedFigures.includes(fig.id);
    const varietyBonus = isFreshFigure ? 3 : 0;
    const staminaCost = Math.max(5, fig.staminaCost + el.staminaDelta - Math.floor(this.getUpgradeBonus('stamina') * 0.25));
    const estBase = fig.basePoints + el.bonusPoints + (synergy ? synergy.bonus : 0) + varietyBonus;
    return {
      figure: fig,
      element: el,
      synergy,
      isFreshFigure,
      varietyBonus,
      staminaCost,
      estBase,
      bpm: Math.round(fig.bpm * el.speedMult),
    };
  }

  // -------------------------------------------------------------------------
  // Live Round Simulation (16 Girls on the Parquet Rink)
  // -------------------------------------------------------------------------

  startRound() {
    if (!this.activeComp) return { ok: false, reason: 'No active competition' };
    const preview = this.getProgramPreview();
    const comp = this.activeComp.comp;
    const fig = preview.figure;
    const el = preview.element;

    const formOpts = {
      speedMult: el.speedMult,
      reverseAxis: el.reverseAxis,
      duration: comp.roundDuration,
    };

    const skaters = this.squad.map((girl, idx) => {
      const kin = getFormationKinematics(fig.id, idx, 0, formOpts);
      const stats = this.getEffectiveStats(girl);
      return {
        id: girl.id,
        idx,
        num: girl.num,
        name: girl.name,
        shortName: girl.shortName,
        role: girl.role,
        sprite: ROLE_META[girl.role].sprite,
        color: ROLE_META[girl.role].color,
        stats,
        energy: girl.energy,
        targetX: kin.x,
        targetY: kin.y,
        x: kin.x,
        y: kin.y,
        angle: kin.angle,
        outerWeight: kin.outerWeight,
        // Live coaching telemetry
        need: null,          // null | 'push' | 'balance'
        needTimer: 0,        // time elapsed since alert appeared
        needWindow: comp.alertWindow,
        lagAmount: 0,        // visual & physics speed lag (0..1)
        wobbleAmount: 0,     // visual & physics edge wobble (0..1)
        wobblePhase: idx * 1.3,
        feedbackTimer: 0,
        feedbackType: null,  // 'good' | 'bad' | 'pulse'
        cooldown: 0.45 + (idx % 4) * 0.15, // brief initial grace period
        spinning: false,
      };
    });

    this.round = {
      roundNum: this.activeComp.currentRound,
      figure: fig,
      element: el,
      synergy: preview.synergy,
      varietyBonus: preview.varietyBonus,
      staminaCost: preview.staminaCost,
      bpm: preview.bpm,
      formOpts,
      duration: comp.roundDuration,
      elapsed: 0,
      finished: false,
      paused: false,
      skaters,
      selectedSkaterId: 1,
      syncPct: 92,
      syncAccum: 0,
      syncSamples: 0,
      combo: 0,
      maxCombo: 0,
      correctPush: 0,
      correctBalance: 0,
      wrongCues: 0,
      missedAlerts: 0,
      goePoints: 0,
      deductions: 0,
      pulseCharge: 25,       // 0..100
      pulseActiveTimer: 0,   // > 0 while Sync Pulse wave is glowing
      axisFlipped: false,
      alertSpawnTimer: 1.2,  // first alert arrives cleanly at 1.2s
      popups: [],            // { x, y, text, color, life, maxLife }
      particles: [],         // { x, y, vx, vy, color, size, life, maxLife }
      lastCoachMsg: 'Watch the rink & squad grid — tap a girl and call PUSH or BALANCE!',
      lastCoachTone: 'info',
      summary: null,
    };

    this.emit('roundStart', { round: this.round });
    return { ok: true, round: this.round };
  }

  selectSkater(skaterId) {
    if (!this.round) return;
    const found = this.round.skaters.find((s) => s.id === skaterId);
    if (found) {
      this.round.selectedSkaterId = found.id;
      this.emit('selectSkater', { skater: found });
    }
  }

  getSelectedSkater() {
    if (!this.round) return null;
    return this.round.skaters.find((s) => s.id === this.round.selectedSkaterId) || this.round.skaters[0];
  }

  getMostUrgentSkater() {
    if (!this.round) return null;
    let best = null;
    for (const s of this.round.skaters) {
      if (s.need) {
        if (!best || (s.needTimer / s.needWindow) > (best.needTimer / best.needWindow)) {
          best = s;
        }
      }
    }
    return best;
  }

  spawnPopup(x, y, text, color = '#ffd966') {
    if (!this.round) return;
    this.round.popups.push({ x, y, text, color, life: 1.15, maxLife: 1.15 });
  }

  spawnBurst(x, y, color, count = 10) {
    if (!this.round) return;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + this.rng() * 0.4;
      const spd = 0.22 + this.rng() * 0.42;
      this.round.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color,
        size: 2.5 + this.rng() * 3.5,
        life: 0.65 + this.rng() * 0.35,
        maxLife: 1.0,
      });
    }
  }

  /**
   * Core Gameplay Action: Coach gives PUSH or BALANCE cue to a girl!
   * If skaterId is omitted, targets currently selected skater (or auto-targets
   * the most urgent skater if selected skater has no active need and urgent exists?
   * Wait: only target the selected skater if she has a need, OR if she's healthy
   * and the player hasn't specifically picked someone, auto-check if selected is healthy!)
   */
  coachSkater(action, skaterId = null) {
    if (!this.round || this.round.finished) return { ok: false, outcome: 'inactive' };
    if (action !== 'push' && action !== 'balance') return { ok: false, outcome: 'invalid' };

    const r = this.round;
    let skater = skaterId != null
      ? r.skaters.find((s) => s.id === skaterId)
      : this.getSelectedSkater();

    // Convenience for fast portrait mobile flow: if selected skater is steady,
    // check whether there is exactly 1 urgent skater? Better: keep it authentic
    // so you actually check & tap the skater — unless no skater was tapped since last fix
    // (we auto-focus the next active alert skater after fixing one!).
    if (!skater) return { ok: false, outcome: 'none' };

    r.selectedSkaterId = skater.id;

    // Case 1: Skater has NO active need (steady)
    if (!skater.need) {
      r.lastCoachMsg = `#${skater.num} ${skater.shortName} is steady! Tap a glowing skater.`;
      r.lastCoachTone = 'info';
      this.spawnPopup(skater.x, skater.y - 0.08, 'STEADY', '#a8b3cf');
      this.emit('coachResult', { outcome: 'steady', action, skater });
      return { ok: true, outcome: 'steady', skater };
    }

    // Case 2: CORRECT CUE! (PUSH for lag, BALANCE for wobble)
    if (skater.need === action) {
      const urgencyBonus = clamp(1.25 - (skater.needTimer / skater.needWindow) * 0.5, 0.7, 1.25);
      r.combo += 1;
      if (r.combo > r.maxCombo) r.maxCombo = r.combo;
      if (action === 'push') r.correctPush += 1;
      else r.correctBalance += 1;

      const choreoMult = 1 + (this.upgrades.choreo_lab || 0) * 0.08;
      const pts = Number(((1.65 + Math.min(r.combo, 8) * 0.28) * urgencyBonus * choreoMult).toFixed(2));
      r.goePoints += pts;
      r.syncPct = clamp(r.syncPct + 4.2, 0, 100);
      r.pulseCharge = clamp(r.pulseCharge + 18 + (this.upgrades.choreo_lab || 0) * 2.5, 0, 100);

      skater.need = null;
      skater.needTimer = 0;
      skater.lagAmount = 0;
      skater.wobbleAmount = 0;
      skater.feedbackType = 'good';
      skater.feedbackTimer = 0.85;
      skater.cooldown = 4.2;

      const label = action === 'push' ? `⚡ PUSH +${pts.toFixed(1)}` : `⚖️ EDGE +${pts.toFixed(1)}`;
      const color = action === 'push' ? '#ffb838' : '#38ecff';
      this.spawnPopup(skater.x, skater.y - 0.1, label, color);
      this.spawnBurst(skater.x, skater.y, color, 12);

      r.lastCoachMsg = action === 'push'
        ? `⚡ Great PUSH for #${skater.num} ${skater.shortName}! Combo ×${r.combo}`
        : `⚖️ Crisp BALANCE for #${skater.num} ${skater.shortName}! Combo ×${r.combo}`;
      r.lastCoachTone = 'good';

      // Auto-focus next skater who needs help for silky one-thumb flow!
      const nextUrgent = this.getMostUrgentSkater();
      if (nextUrgent) r.selectedSkaterId = nextUrgent.id;

      this.emit('coachResult', { outcome: 'correct', action, skater, pts, combo: r.combo });
      return { ok: true, outcome: 'correct', skater, pts, combo: r.combo };
    }

    // Case 3: WRONG CUE! (Pushing a wobbling skater or Balancing a lagging skater!)
    const expected = skater.need;
    r.wrongCues += 1;
    r.combo = 0;
    r.deductions += 1.4;
    r.syncPct = clamp(r.syncPct - 6.5, 10, 100);
    skater.needTimer = Math.min(skater.needWindow - 0.6, skater.needTimer + 1.2);
    skater.feedbackType = 'bad';
    skater.feedbackTimer = 0.75;

    const hint = expected === 'push' ? 'NEEDED PUSH!' : 'NEEDED BALANCE!';
    this.spawnPopup(skater.x, skater.y - 0.1, `✗ ${hint}`, '#ff4d6d');
    this.spawnBurst(skater.x, skater.y, '#ff4d6d', 8);

    r.lastCoachMsg = expected === 'push'
      ? `✗ #${skater.num} ${skater.shortName} was LAGGING — call ⚡ PUSH!`
      : `✗ #${skater.num} ${skater.shortName} was WOBBLING — call ⚖️ BALANCE!`;
    r.lastCoachTone = 'bad';

    this.emit('coachResult', { outcome: 'wrong', action, expected, skater });
    return { ok: true, outcome: 'wrong', expected, skater };
  }

  /**
   * Trigger Team Sync Pulse once meter reaches 100%!
   * Auto-stabilizes all active alerts in a golden harmony wave + awards big bonus!
   */
  triggerSyncPulse() {
    if (!this.round || this.round.finished) return { ok: false };
    const r = this.round;
    if (r.pulseCharge < 100) return { ok: false, reason: 'Not charged' };

    r.pulseCharge = 0;
    r.pulseActiveTimer = 3.2;
    r.syncPct = clamp(r.syncPct + 14, 0, 100);
    const bonus = Number((7.5 + (this.upgrades.choreo_lab || 0) * 1.2).toFixed(1));
    r.goePoints += bonus;

    let rescued = 0;
    for (const s of r.skaters) {
      if (s.need) {
        if (s.need === 'push') r.correctPush += 1;
        else r.correctBalance += 1;
        s.need = null;
        s.needTimer = 0;
        s.lagAmount = 0;
        s.wobbleAmount = 0;
        rescued += 1;
      }
      s.feedbackType = 'pulse';
      s.feedbackTimer = 1.1;
      s.cooldown = Math.max(s.cooldown, 3.0);
    }
    if (rescued > 0) {
      r.combo += rescued;
      if (r.combo > r.maxCombo) r.maxCombo = r.combo;
    }

    this.spawnPopup(0, -0.05, `✨ SYNC PULSE +${bonus}!`, '#ffe066');
    this.spawnBurst(0, 0, '#ffe066', 24);
    r.lastCoachMsg = `✨ TEAM SYNC PULSE! All 16 girls locked in unison (+${bonus} pts)!`;
    r.lastCoachTone = 'pulse';

    this.emit('syncPulse', { bonus, rescued });
    return { ok: true, bonus, rescued };
  }

  /**
   * Advance live round simulation by `dt` seconds.
   */
  tick(dt) {
    if (!this.round || this.round.finished || this.round.paused) return;
    const step = clamp(dt, 0, 0.08);
    const r = this.round;
    const comp = this.activeComp.comp;
    const fig = r.figure;
    const el = r.element;

    r.elapsed += step;
    if (r.pulseActiveTimer > 0) {
      r.pulseActiveTimer = Math.max(0, r.pulseActiveTimer - step);
    }

    // Axis flip announcement halfway through
    if (el.reverseAxis && !r.axisFlipped && r.elapsed >= r.duration * 0.48) {
      r.axisFlipped = true;
      this.spawnPopup(0, -0.15, '⇄ MIRROR AXIS FLIP!', '#c78dff');
      this.spawnBurst(0, 0, '#c78dff', 16);
      r.lastCoachMsg = '⇄ Axis reversed! Check edges for BALANCE!';
      r.lastCoachTone = 'info';
      this.emit('axisFlip', {});
    }

    // Twizzle visual burst windows (every ~6 seconds during twizzle/showcase elements)
    const spinBurst = el.spinVisual && ((r.elapsed % 6.0) > 2.2 && (r.elapsed % 6.0) < 4.2);

    // Update all 16 girls' positions & live telemetry
    let activeAlerts = 0;
    for (const s of r.skaters) {
      const kin = getFormationKinematics(fig.id, s.idx, r.elapsed, r.formOpts);
      s.targetX = kin.x;
      s.targetY = kin.y;
      s.angle = kin.angle;
      s.outerWeight = kin.outerWeight;
      s.spinning = spinBurst || r.pulseActiveTimer > 0.2;

      if (s.cooldown > 0) s.cooldown = Math.max(0, s.cooldown - step);
      if (s.feedbackTimer > 0) {
        s.feedbackTimer = Math.max(0, s.feedbackTimer - step);
        if (s.feedbackTimer === 0) s.feedbackType = null;
      }

      if (s.need) {
        activeAlerts += 1;
        s.needTimer += step;
        const frac = clamp(s.needTimer / s.needWindow, 0, 1);

        if (s.need === 'push') {
          s.lagAmount = clamp(0.35 + frac * 0.65, 0, 1);
          s.wobbleAmount = Math.max(0, s.wobbleAmount - step * 3);
        } else {
          s.wobbleAmount = clamp(0.38 + frac * 0.62, 0, 1);
          s.lagAmount = Math.max(0, s.lagAmount - step * 3);
        }

        // Missed alert expiration
        if (s.needTimer >= s.needWindow) {
          r.missedAlerts += 1;
          r.combo = 0;
          r.deductions += 1.6;
          r.syncPct = clamp(r.syncPct - 7.5, 10, 100);
          const missedType = s.need;
          s.need = null;
          s.needTimer = 0;
          s.lagAmount = 0;
          s.wobbleAmount = 0;
          s.feedbackType = 'bad';
          s.feedbackTimer = 0.7;
          s.cooldown = 3.8;
          this.spawnPopup(s.x, s.y - 0.1, `MISSED ${missedType.toUpperCase()}`, '#ff5c7c');
          r.lastCoachMsg = `Missed #${s.num} ${s.shortName}! Watch her badge closely.`;
          r.lastCoachTone = 'bad';
          this.emit('alertMissed', { skater: s, missedType });
        }
      } else {
        s.lagAmount = Math.max(0, s.lagAmount - step * 3.5);
        s.wobbleAmount = Math.max(0, s.wobbleAmount - step * 3.5);
      }

      // Compute visible skater coordinates with realistic lag or wobble displacement!
      const lagDist = s.lagAmount * 0.15;
      const lagX = -Math.cos(s.angle) * lagDist;
      const lagY = -Math.sin(s.angle) * lagDist;

      s.wobblePhase += step * 16;
      const wobSide = Math.sin(s.wobblePhase) * s.wobbleAmount * 0.065;
      const wobX = -Math.sin(s.angle) * wobSide;
      const wobY = Math.cos(s.angle) * wobSide;

      const destX = clamp(s.targetX + lagX + wobX, -0.92, 0.92);
      const destY = clamp(s.targetY + lagY + wobY, -0.92, 0.92);

      // Smooth gliding spring interpolation
      const follow = 1 - Math.exp(-step * 11);
      s.x += (destX - s.x) * follow;
      s.y += (destY - s.y) * follow;
    }

    // Spawn new Push or Balance needs realistically based on figure, element, tier, and girl stats!
    const maxConcurrent = comp.tier >= 4 ? 3 : 2;
    const remaining = r.duration - r.elapsed;
    if (remaining > 2.4 && r.pulseActiveTimer <= 0) {
      r.alertSpawnTimer -= step;
      if (r.alertSpawnTimer <= 0 && activeAlerts < maxConcurrent) {
        this._spawnSkaterNeed();
        const effectiveRate = comp.alertRate * el.riskMult * (1 + (fig.difficulty - 1) * 0.07);
        const baseInterval = 1.0 / Math.max(0.25, effectiveRate);
        r.alertSpawnTimer = clamp(baseInterval * (0.75 + this.rng() * 0.5), 1.05, 3.1);
      }
    }

    // Gentle sync drift while alerts sit unresolved, gentle recovery when clean
    if (activeAlerts === 0) {
      r.syncPct = clamp(r.syncPct + step * 1.6, 0, 100);
    } else {
      r.syncPct = clamp(r.syncPct - step * activeAlerts * 1.45, 10, 100);
    }
    r.syncAccum += r.syncPct;
    r.syncSamples += 1;

    // Update floating popups & sparkle particles
    for (let i = r.popups.length - 1; i >= 0; i--) {
      const p = r.popups[i];
      p.life -= step;
      p.y -= step * 0.14;
      if (p.life <= 0) r.popups.splice(i, 1);
    }
    for (let i = r.particles.length - 1; i >= 0; i--) {
      const pt = r.particles[i];
      pt.life -= step;
      pt.x += pt.vx * step;
      pt.y += pt.vy * step;
      pt.vx *= 0.95;
      pt.vy *= 0.95;
      if (pt.life <= 0) r.particles.splice(i, 1);
    }

    // Check Round Finish
    if (r.elapsed >= r.duration) {
      this._finishRound();
    }
  }

  _spawnSkaterNeed() {
    const r = this.round;
    const fig = r.figure;
    const el = r.element;

    const candidates = r.skaters.filter((s) => !s.need && s.cooldown <= 0);
    if (!candidates.length) return;

    // Weight candidates by fatigue + outer-spoke workload + inverse stats
    const weights = candidates.map((s) => {
      const fatigueFactor = 1.45 - (s.energy / 100) * 0.7; // tired girls need more coaching!
      const posFactor = 0.75 + s.outerWeight * 0.55;
      const skillResist = 1.35 - ((s.stats.drive + s.stats.balance) / 200) * 0.6;
      return Math.max(0.15, fatigueFactor * posFactor * skillResist);
    });
    const totalW = weights.reduce((a, b) => a + b, 0);
    let pick = this.rng() * totalW;
    let chosen = candidates[candidates.length - 1];
    for (let i = 0; i < candidates.length; i++) {
      pick -= weights[i];
      if (pick <= 0) {
        chosen = candidates[i];
        break;
      }
    }

    // Decide whether she needs PUSH or BALANCE based on Figure bias, Element shift, Role, & Stats
    let pushProb = fig.pushBias + el.pushShift - el.balanceShift * 0.5;
    // Outer position leans toward needing PUSH; weaker balance leans toward needing BALANCE
    pushProb += (chosen.outerWeight - 0.5) * 0.22;
    pushProb += (chosen.stats.balance - chosen.stats.drive) * 0.008;
    pushProb = clamp(pushProb, 0.22, 0.78);

    const need = this.rng() < pushProb ? 'push' : 'balance';
    chosen.need = need;
    chosen.needTimer = 0;
    // Slightly tighter window for fatigued skaters, wider for high-sync skaters
    const statBonus = (chosen.stats.sync - 80) * 0.025;
    chosen.needWindow = clamp(this.activeComp.comp.alertWindow + statBonus, 3.6, 6.6);

    // If currently selected skater has no active need, auto-highlight this alert skater!
    const currentSel = this.getSelectedSkater();
    if (!currentSel || !currentSel.need) {
      r.selectedSkaterId = chosen.id;
    }

    this.emit('alertSpawn', { skater: chosen, need });
  }

  _finishRound() {
    const r = this.round;
    r.finished = true;

    const avgSync = r.syncSamples > 0 ? r.syncAccum / r.syncSamples : r.syncPct;
    const squadSyncStat = this.squad.reduce((a, g) => a + this.getEffectiveStats(g).sync, 0) / 16;
    const statMult = 0.85 + (squadSyncStat / 100) * 0.25;

    const technical = Number(((r.figure.basePoints + r.element.bonusPoints) * (0.62 + (avgSync / 100) * 0.48) * statMult).toFixed(1));
    const presentation = Number(((avgSync / 100) * 12.0 + (r.maxCombo * 0.65)).toFixed(1));
    const synergyPts = r.synergy ? r.synergy.bonus : 0;
    const varietyPts = r.varietyBonus;
    const goePts = Number(r.goePoints.toFixed(1));
    const deductions = Number(r.deductions.toFixed(1));
    const roundTotal = Number(Math.max(8, technical + presentation + synergyPts + varietyPts + goePts - deductions).toFixed(1));

    // Apply stamina drain & XP growth to all 16 girls
    for (const girl of this.squad) {
      const stats = this.getEffectiveStats(girl);
      const resist = clamp(1.18 - (stats.stamina / 120) * 0.45, 0.65, 1.15);
      girl.energy = clamp(Math.round(girl.energy - r.staminaCost * resist), 18, 100);
      girl.xp += Math.round(12 + avgSync * 0.2);
      if (girl.xp >= girl.level * 90) {
        girl.xp -= girl.level * 90;
        girl.level += 1;
      }
    }

    const summary = {
      roundNum: r.roundNum,
      figureName: r.figure.name,
      elementName: r.element.name,
      synergyName: r.synergy ? r.synergy.name : null,
      avgSync: Math.round(avgSync),
      technical,
      presentation,
      synergyPts,
      varietyPts,
      goePts,
      deductions,
      roundTotal,
      correctPush: r.correctPush,
      correctBalance: r.correctBalance,
      wrongCues: r.wrongCues,
      missedAlerts: r.missedAlerts,
      maxCombo: r.maxCombo,
    };

    r.summary = summary;
    const ac = this.activeComp;
    ac.roundHistory.push(summary);
    ac.totalScore = Number((ac.totalScore + roundTotal).toFixed(1));
    ac.usedFigures.push(r.figure.id);
    ac.usedElements.push(r.element.id);

    // Update rival leaderboard pacing per round
    const frac = ac.currentRound / ac.totalRounds;
    for (const rv of ac.rivalsProgress) {
      const jitter = (this.rng() - 0.5) * 3.5;
      rv.score = ac.currentRound === ac.totalRounds
        ? rv.target
        : Number((rv.target * frac + jitter).toFixed(1));
    }

    if (ac.currentRound >= ac.totalRounds) {
      this._finishCompetition();
    } else {
      ac.currentRound += 1;
      // Suggest a fresh unplayed figure for next round!
      const freshFig = FIGURES.find((f) => !ac.usedFigures.includes(f.id));
      if (freshFig) ac.selectedFigureId = freshFig.id;
    }

    this.save();
    this.emit('roundFinish', { summary, activeComp: ac });
  }

  _finishCompetition() {
    const ac = this.activeComp;
    const comp = ac.comp;
    ac.finished = true;

    let medal = null;
    let prize = 70; // participation grant so player never gets stuck!
    if (ac.totalScore >= comp.gold) {
      medal = 'gold';
      prize = comp.prizeGold;
    } else if (ac.totalScore >= comp.silver) {
      medal = 'silver';
      prize = comp.prizeSilver;
    } else if (ac.totalScore >= comp.bronze) {
      medal = 'bronze';
      prize = comp.prizeBronze;
    }

    ac.medal = medal;
    ac.prizeEarned = prize;
    this.funds += prize;
    this.reputation += Math.round(ac.totalScore * 0.5);

    const rankOrder = { none: 0, bronze: 1, silver: 2, gold: 3 };
    const prevMedal = this.medals[comp.id] || 'none';
    if (medal && rankOrder[medal] > rankOrder[prevMedal]) {
      this.medals[comp.id] = medal;
    }
    this.bestScores[comp.id] = Math.max(this.bestScores[comp.id] || 0, ac.totalScore);

    // Unlock next tier on ANY podium medal!
    if (medal && comp.tier >= this.unlockedTier && comp.tier < COMPETITIONS.length) {
      this.unlockedTier = comp.tier + 1;
    }
    if (comp.id === 'world_cup' && medal === 'gold') {
      this.worldCupWon = true;
    }

    this.emit('competitionFinish', {
      comp,
      totalScore: ac.totalScore,
      medal,
      prize,
      worldCupWon: this.worldCupWon,
    });
  }

  // -------------------------------------------------------------------------
  // Persistence
  // -------------------------------------------------------------------------

  save() {
    if (!this.storage) return;
    try {
      const data = {
        teamName: this.teamName,
        funds: this.funds,
        reputation: this.reputation,
        unlockedTier: this.unlockedTier,
        worldCupWon: this.worldCupWon,
        medals: this.medals,
        bestScores: this.bestScores,
        upgrades: this.upgrades,
        squad: this.squad.map((g) => ({
          id: g.id,
          num: g.num,
          name: g.name,
          shortName: g.shortName,
          role: g.role,
          trait: g.trait,
          drive: g.drive,
          balance: g.balance,
          sync: g.sync,
          stamina: g.stamina,
          energy: g.energy,
          morale: g.morale,
          xp: g.xp,
          level: g.level,
        })),
      };
      this.storage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch (_e) {
      // ignore private browsing quota errors
    }
  }

  load() {
    if (!this.storage) return false;
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return false;
      if (typeof data.teamName === 'string' && data.teamName.trim()) this.teamName = data.teamName.trim();
      if (typeof data.funds === 'number') this.funds = data.funds;
      if (typeof data.reputation === 'number') this.reputation = data.reputation;
      if (typeof data.unlockedTier === 'number') this.unlockedTier = clamp(data.unlockedTier, 1, COMPETITIONS.length);
      this.worldCupWon = Boolean(data.worldCupWon);
      if (data.medals && typeof data.medals === 'object') this.medals = data.medals;
      if (data.bestScores && typeof data.bestScores === 'object') this.bestScores = data.bestScores;
      if (data.upgrades && typeof data.upgrades === 'object') {
        this.upgrades = { ...this.upgrades, ...data.upgrades };
      }
      if (Array.isArray(data.squad) && data.squad.length === 16) {
        this.squad = DEFAULT_SQUAD.map((base) => {
          const saved = data.squad.find((x) => x.id === base.id) || {};
          return {
            ...base,
            name: saved.name ?? base.name,
            shortName: saved.shortName ?? base.shortName,
            role: saved.role ?? base.role,
            trait: saved.trait ?? base.trait,
            drive: saved.drive ?? base.drive,
            balance: saved.balance ?? base.balance,
            sync: saved.sync ?? base.sync,
            stamina: saved.stamina ?? base.stamina,
            energy: saved.energy ?? 100,
            morale: saved.morale ?? 90,
            xp: saved.xp ?? 0,
            level: saved.level ?? 1,
          };
        });
      }
      return true;
    } catch (_e) {
      return false;
    }
  }
}
