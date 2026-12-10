/* Persistence (localStorage): Brass Sovereigns, Aether XP, owned ships, upgrades, figureheads, records. Storage is injectable for tests. */
import { CLASSES, UPGRADES, FIGUREHEADS, PLAYABLE, NAVAL, SKINS } from './sim/data.js';
import { MISSIONS } from './sim/campaign.js';
import { THEATER_ORDER, NAVAL_THEATER_ORDER } from './sim/theaters.js';

const KEY = 'aether-dreadnoughts:v1';

export function fresh() {
  return { v: 1, sov: 600, xp: 0, owned: { skiff: true, destroyer: true }, up: { boiler: 0, turrets: 0, tesla: 0 }, heads: { none: true }, head: 'none', ship: 'skiff', navy: 'destroyer', theater: 'sunset', seaTheater: 'bluewater',
    rec: { matches: 0, wins: 0, kills: 0, damage: 0, citadels: 0, bestScore: 0 }, mute: false,
    skins: { crown: true }, skin: 'crown', music: true, quality: 'auto', tut: false, camp: { done: {} } };
}

export class Save {
  constructor(storage = (typeof localStorage !== 'undefined' ? localStorage : null)) {
    this.storage = storage; this.d = fresh();
    try { const raw = storage && storage.getItem(KEY); if (raw) this.d = { ...fresh(), ...JSON.parse(raw) }; } catch (e) { this.d = fresh(); }
    this.d.owned.skiff = true; this.d.owned.destroyer = true;
    const d = this.d;
    if (!NAVAL.includes(d.navy) || !d.owned[d.navy]) d.navy = 'destroyer';
    if (!NAVAL_THEATER_ORDER.includes(d.seaTheater)) d.seaTheater = 'bluewater';
    if (!d.skins || typeof d.skins !== 'object') d.skins = { crown: true };
    d.skins.crown = true;
    if (!SKINS.some(s => s.id === d.skin) || !d.skins[d.skin]) d.skin = 'crown';
    if (!d.camp || typeof d.camp !== 'object' || typeof d.camp.done !== 'object') d.camp = { done: {} };
    for (const k of Object.keys(d.camp.done)) if (!MISSIONS.some(m => m.id === k) || !(d.camp.done[k] >= 1)) delete d.camp.done[k]; else d.camp.done[k] = Math.min(3, Math.floor(d.camp.done[k]));
    if (!['auto', 'saver', 'low', 'medium', 'high', 'ultra'].includes(d.quality)) d.quality = 'auto';
    d.music = d.music !== false; d.tut = !!d.tut;
    if (!THEATER_ORDER.includes(this.d.theater)) this.d.theater = 'sunset';
  }
  commit() { try { this.storage && this.storage.setItem(KEY, JSON.stringify(this.d)); } catch (e) { /* private mode */ } }

  canBuyShip(id) { const c = CLASSES[id]; return (PLAYABLE.includes(id) || NAVAL.includes(id)) && !this.d.owned[id] && this.d.sov >= c.cost.sov && this.d.xp >= c.cost.xp; }
  buyShip(id) { if (!this.canBuyShip(id)) return false; const c = CLASSES[id]; this.d.sov -= c.cost.sov; this.d.xp -= c.cost.xp; this.d.owned[id] = true; this.commit(); return true; }
  upgradeCost(kind) { const u = UPGRADES[kind], l = this.d.up[kind]; return l >= u.max ? null : u.cost[l]; }
  buyUpgrade(kind) { const c = this.upgradeCost(kind); if (c === null || this.d.sov < c) return false; this.d.sov -= c; this.d.up[kind]++; this.commit(); return true; }
  buyHead(id) { const f = FIGUREHEADS.find(h => h.id === id); if (!f || this.d.heads[id] || this.d.sov < f.cost) return false; this.d.sov -= f.cost; this.d.heads[id] = true; this.d.head = id; this.commit(); return true; }
  equipHead(id) { if (!this.d.heads[id]) return false; this.d.head = id; this.commit(); return true; }
  setSeaTheater(id) { if (!NAVAL_THEATER_ORDER.includes(id)) return false; this.d.seaTheater = id; this.commit(); return true; }
  setTheater(id) { if (!THEATER_ORDER.includes(id)) return false; this.d.theater = id; this.commit(); return true; }
  buySkin(id) { const k = SKINS.find(s => s.id === id); if (!k || this.d.skins[id] || this.d.sov < k.cost) return false; this.d.sov -= k.cost; this.d.skins[id] = true; this.d.skin = id; this.commit(); return true; }
  equipSkin(id) { if (!this.d.skins[id]) return false; this.d.skin = id; this.commit(); return true; }
  setQuality(q) { this.d.quality = q; this.commit(); }
  /* Record a campaign result: keeps the best stars and grants the mission's unlock and reward the first time it is cleared. Returns what was granted. */
  completeMission(m, stars) {
    const first = !this.d.camp.done[m.id], g = { first, sov: 0, xp: 0, unlocked: [] };
    if (stars < 1) return g;
    if (first) {
      g.sov = m.reward.sov; g.xp = m.reward.xp; this.d.sov += g.sov; this.d.xp += g.xp;
      const u = m.unlock || {};
      if (u.skin && !this.d.skins[u.skin]) { this.d.skins[u.skin] = true; g.unlocked.push(`skin:${u.skin}`); }
      if (u.head && !this.d.heads[u.head]) { this.d.heads[u.head] = true; g.unlocked.push(`head:${u.head}`); }
      if (u.ship && PLAYABLE.includes(u.ship) && !this.d.owned[u.ship]) { this.d.owned[u.ship] = true; g.unlocked.push(`ship:${u.ship}`); }
    }
    this.d.camp.done[m.id] = Math.max(this.d.camp.done[m.id] || 0, Math.min(3, stars));
    this.commit();
    return g;
  }
  get campStars() { return Object.values(this.d.camp.done).reduce((a, b) => a + b, 0); }
  select(id) { if (!this.d.owned[id]) return false; if (NAVAL.includes(id)) this.d.navy = id; else this.d.ship = id; this.commit(); return true; }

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
