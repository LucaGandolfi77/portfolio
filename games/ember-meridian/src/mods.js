/**
 * Rare modules: two slots that change how a ship fights instead of how big its numbers are.
 * Elites and bosses drop them, chapters hand them out, and a double raises the rank up to three.
 */
import { dist } from './ai.js';

export const MOD_RANKS = 3;
export const MODS = {
  prism:  { id: 'prism',  color: '#7dd3fc', name: 'Ricochet Prism', val: [1, 2, 3],
    en: 'Laser shots bounce to {v} more fighting enemies for 45% damage.', it: 'I laser rimbalzano su altri {v} nemici in combattimento, al 45% del danno.' },
  coil:   { id: 'coil',   color: '#facc15', name: 'Sixth Coil', val: [2.5, 3.2, 4],
    en: 'Every sixth laser shot hits for ×{v} and passes through shields.', it: 'Ogni sesto colpo laser vale ×{v} e attraversa gli scudi.' },
  veil:   { id: 'veil',   color: '#38bdf8', name: 'Bursting Veil', val: [4, 6, 8],
    en: 'When your shield breaks it explodes: {v} laser shots of damage around you, and a quarter of it returns. Every 12 s.', it: 'Quando lo scudo cede, esplode: danno pari a {v} colpi laser intorno a te, e ne torna un quarto. Ogni 12 s.' },
  wake:   { id: 'wake',   color: '#fb923c', name: 'Ember Wake', val: [1, 1.5, 2],
    en: 'Boosting leaves a burning trail: {v} laser shots of damage per second.', it: 'Lo scatto lascia una scia ardente: danno pari a {v} colpi laser al secondo.' },
  heart:  { id: 'heart',  color: '#4ade80', name: 'Salvage Heart', val: [5, 7, 10],
    en: 'Every enemy you destroy repairs {v}% of your hull.', it: 'Ogni nemico distrutto ripara il {v}% dello scafo.' },
  skip:   { id: 'skip',   color: '#c084fc', name: 'Dancer’s Relay', val: [40, 60, 80],
    en: 'Leaving a marked area in time gives +{v}% laser damage for 5 s.', it: 'Uscire in tempo da un’area segnata dà +{v}% al danno laser per 5 s.' },
  nest:   { id: 'nest',   color: '#fb7185', name: 'Wasp Nest', val: [2, 3, 4],
    en: 'Every enemy you destroy releases {v} seekers toward the next ones.', it: 'Ogni nemico distrutto libera {v} cercatori verso i successivi.' },
  anchor: { id: 'anchor', color: '#a3e635', name: 'Anchor Lens', val: [25, 35, 50],
    en: 'After one second at rest: +{v}% laser damage and +80 range.', it: 'Dopo un secondo da fermo: +{v}% al danno laser e +80 di portata.' },
};
export const modSlots = (level) => (level >= 4 ? 2 : 1);

export function modState(saved = null) {
  const owned = {};
  for (const [id, r] of Object.entries(saved?.owned || {})) if (MODS[id]) owned[id] = Math.max(1, Math.min(MOD_RANKS, Math.floor(r) || 1));
  const fit = Array.isArray(saved?.fit) ? [...new Set(saved.fit)].filter((id) => owned[id]).slice(0, 2) : [];
  return { owned, fit };
}

export const modMethods = {
  /** Strength of a fitted module, or 0 when it is not in use. */
  mod(id) {
    const m = this.state.mods;
    return m.fit.includes(id) ? MODS[id].val[m.owned[id] - 1] : 0;
  },

  /** A new module, a higher rank, or lumen when it is already at the top. */
  gainModule(id = null, silent = false) {
    const s = this.state;
    const m = s.mods;
    const open = Object.keys(MODS).filter((k) => (m.owned[k] || 0) < MOD_RANKS);
    if (!id || !MODS[id]) id = open.length ? open[Math.floor(this.rng() * open.length)] : 'prism';
    const rank = (m.owned[id] || 0) + 1;
    if (rank > MOD_RANKS) {
      s.uridium += 500;
      if (!silent) this.toast(this.tr('modMaxed', { name: MODS[id].name }));
      return id;
    }
    m.owned[id] = rank;
    if (silent) return id;
    this.toast(this.tr(rank === 1 ? 'modNew' : 'modRank', { name: MODS[id].name, n: rank }));
    this.emit('module', { id });
    return id;
  },

  toggleModule(id) {
    const s = this.state;
    const m = s.mods;
    if (!m.owned[id]) return false;
    if (m.fit.includes(id)) m.fit = m.fit.filter((x) => x !== id);
    else m.fit = [...m.fit, id].slice(-modSlots(s.level)); // a full rack swaps out the oldest
    this.reclampPlayerVitals(false);
    return true;
  },

  _dropModule(alien, def) {
    const chance = def.isBoss ? 1 : alien.typeId === 'cubikon' || alien.typeId === 'battleray' ? 0.3 : alien.elite ? 0.07 : 0;
    if (chance && this.rng() < chance) this.gainModule();
  },

  /** Damage and shield bypass of the next laser shot. */
  _modShot(dmg, bypass) {
    const s = this.state;
    if (!s.mods.fit.length) return { dmg, bypass };
    const coil = this.mod('coil');
    if (s.modRush > 0) dmg *= 1 + this.mod('skip') / 100;
    if (s.modStill >= 1) dmg *= 1 + this.mod('anchor') / 100;
    if (coil) {
      s.modShots = (s.modShots || 0) + 1;
      if (s.modShots % 6 === 0) {
        dmg *= coil;
        bypass = 0.7;
        this.emit('modCoil', {});
      }
    }
    return { dmg: Math.round(dmg), bypass };
  },

  /** Bounces go only to enemies already in the fight, so they never wake a sleeping pack. */
  _modBounce(from, dmg, color) {
    const n = this.mod('prism');
    if (!n) return;
    const s = this.state;
    const hit = s.aliens
      .filter((a) => a !== from && a.id !== from.id && a.mode === 'fight' && dist(a.x, a.y, from.x, from.y) < 300)
      .sort((a, b) => dist(a.x, a.y, from.x, from.y) - dist(b.x, b.y, from.x, from.y))
      .slice(0, n);
    let at = { x: from.x, y: from.y };
    for (const a of hit) {
      s.lasers.push({ x0: at.x, y0: at.y, x1: a.x, y1: a.y, color, ammo: 'mcb25', life: 0.14, scale: 0.8, isPlayer: true });
      at = { x: a.x, y: a.y };
      this.damageAlien(a, Math.round(dmg * 0.45), 'laser');
    }
  },

  _modKill(at) {
    const s = this.state;
    const p = s.player;
    const heart = this.mod('heart');
    if (heart && p.alive) p.hp = Math.min(this.getComputedStats().maxHp, p.hp + this.getComputedStats().maxHp * heart / 100);
    const nest = this.mod('nest');
    if (!nest || s.projectiles.length > 24) return;
    const dmg = this.getComputedStats().baseLaserDmg * 2;
    const prey = s.aliens.filter((a) => a.hp > 0 && a.mode === 'fight' && dist(a.x, a.y, at.x, at.y) < 620);
    for (let i = 0; i < nest && prey.length; i++) {
      const ang = (i / nest) * Math.PI * 2 + s.droneAngle;
      s.projectiles.push({
        id: `wasp_${this.nextId++}`, x: at.x, y: at.y, vx: Math.cos(ang) * 260, vy: Math.sin(ang) * 260,
        targetId: prey[i % prey.length].id, speed: 330, dmg, shieldDrain: 0, isHellstorm: true, color: MODS.nest.color, life: 3, trail: [],
      });
    }
  },

  /** Runs once per frame, away from the loops that deal damage. */
  _tickMods(dt) {
    const s = this.state;
    const p = s.player;
    s.modRush = Math.max(0, (s.modRush || 0) - dt);
    s.modVeilCd = Math.max(0, (s.modVeilCd || 0) - dt);
    s.modStill = p.alive && Math.hypot(p.vx, p.vy) < 14 ? (s.modStill || 0) + dt : 0;

    const veil = s.modBurst ? this.mod('veil') : 0;
    s.modBurst = false;
    if (veil && p.alive && s.modVeilCd <= 0) {
      s.modVeilCd = 12;
      const st = this.getComputedStats();
      const r = 300;
      this.emit('modBurst', { x: p.x, y: p.y, radius: r });
      p.shield = Math.max(p.shield, st.maxShield * 0.25);
      for (const a of s.aliens.filter((o) => dist(o.x, o.y, p.x, p.y) < r + o.size)) {
        const ang = Math.atan2(a.y - p.y, a.x - p.x);
        a.vx = (a.vx || 0) + Math.cos(ang) * 420;
        a.vy = (a.vy || 0) + Math.sin(ang) * 420;
        this.damageAlien(a, Math.round(st.baseLaserDmg * veil), 'nuke');
      }
      for (const o of s.pilots.filter((q) => q.faction !== s.faction && q.tgtId === 'player' && dist(q.x, q.y, p.x, p.y) < r)) {
        this.damageRivalPilot(o, Math.round(st.baseLaserDmg * veil), 'nuke');
      }
    }

    const wake = this.mod('wake');
    s.wake = (s.wake || []).filter((w) => (w.t -= dt) > 0);
    if (!wake) return;
    s.wakeCd = (s.wakeCd || 0) - dt;
    if (p.alive && p.boosting && s.wakeCd <= 0) {
      s.wakeCd = 0.1;
      s.wake.push({ x: p.x - Math.cos(p.angle) * 26, y: p.y - Math.sin(p.angle) * 26, t: 2.4 });
    }
    s.wakeTick = (s.wakeTick || 0) + dt;
    if (s.wakeTick < 0.25 || !s.wake.length) return;
    s.wakeTick = 0;
    const dmg = Math.max(1, Math.round(this.getComputedStats().baseLaserDmg * wake * 0.25));
    for (const a of s.aliens.filter((o) => s.wake.some((w) => dist(o.x, o.y, w.x, w.y) < 52 + o.size))) this.damageAlien(a, dmg, 'laser');
  },
};
