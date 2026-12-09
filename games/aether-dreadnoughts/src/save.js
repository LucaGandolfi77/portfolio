/* Persistence (localStorage): Brass Sovereigns, Aether XP, owned ships, upgrades, figureheads, records. Storage is injectable for tests. */
import { CLASSES, UPGRADES, FIGUREHEADS, PLAYABLE } from './sim/data.js';
import { THEATER_ORDER } from './sim/theaters.js';

const KEY = 'aether-dreadnoughts:v1';

export function fresh() {
  return { v: 1, sov: 600, xp: 0, owned: { skiff: true }, up: { boiler: 0, turrets: 0, tesla: 0 }, heads: { none: true }, head: 'none', ship: 'skiff', theater: 'sunset',
    rec: { matches: 0, wins: 0, kills: 0, damage: 0, citadels: 0, bestScore: 0 }, mute: false };
}

export class Save {
  constructor(storage = (typeof localStorage !== 'undefined' ? localStorage : null)) {
    this.storage = storage; this.d = fresh();
    try { const raw = storage && storage.getItem(KEY); if (raw) this.d = { ...fresh(), ...JSON.parse(raw) }; } catch (e) { this.d = fresh(); }
    this.d.owned.skiff = true;
    if (!THEATER_ORDER.includes(this.d.theater)) this.d.theater = 'sunset';
  }
  commit() { try { this.storage && this.storage.setItem(KEY, JSON.stringify(this.d)); } catch (e) { /* private mode */ } }

  canBuyShip(id) { const c = CLASSES[id]; return PLAYABLE.includes(id) && !this.d.owned[id] && this.d.sov >= c.cost.sov && this.d.xp >= c.cost.xp; }
  buyShip(id) { if (!this.canBuyShip(id)) return false; const c = CLASSES[id]; this.d.sov -= c.cost.sov; this.d.xp -= c.cost.xp; this.d.owned[id] = true; this.commit(); return true; }
  upgradeCost(kind) { const u = UPGRADES[kind], l = this.d.up[kind]; return l >= u.max ? null : u.cost[l]; }
  buyUpgrade(kind) { const c = this.upgradeCost(kind); if (c === null || this.d.sov < c) return false; this.d.sov -= c; this.d.up[kind]++; this.commit(); return true; }
  buyHead(id) { const f = FIGUREHEADS.find(h => h.id === id); if (!f || this.d.heads[id] || this.d.sov < f.cost) return false; this.d.sov -= f.cost; this.d.heads[id] = true; this.d.head = id; this.commit(); return true; }
  equipHead(id) { if (!this.d.heads[id]) return false; this.d.head = id; this.commit(); return true; }
  setTheater(id) { if (!THEATER_ORDER.includes(id)) return false; this.d.theater = id; this.commit(); return true; }
  select(id) { if (this.d.owned[id]) { this.d.ship = id; this.commit(); return true; } return false; }

  /* Apply the result of a match. */
  award(reward, world) {
    this.d.sov += reward.sov; this.d.xp += reward.xp;
    const p = world.player, r = this.d.rec;
    r.matches++;
    if (world.result && world.result.winner === (p ? p.team : 0)) r.wins++;
    if (p) { r.kills += p.stat.kills; r.damage += Math.round(p.stat.dmg); r.citadels += p.stat.cit; }
    r.bestScore = Math.max(r.bestScore, Math.round(world.score[0]));
    this.commit();
  }
}
