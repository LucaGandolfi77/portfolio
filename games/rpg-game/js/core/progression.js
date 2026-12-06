/* Pure progression, inventory and quest logic */
import { ITEMS, SKILLS, QUESTS, LEVEL_XP, VERSION, ZONES, WORLD } from '../config.js';

export const getItem = id => ITEMS.find(i => i.id === id);
export const getSkill = id => SKILLS.find(s => s.id === id);
const clone = s => JSON.parse(JSON.stringify(s));

export function initialState() {
  return {
    version: VERSION,
    level: 1, xp: 0, gold: 0,
    hp: 100, maxHp: 100, mana: 60, maxMana: 60,
    kills: 0, totalGold: 0, cryptKills: 0,
    zone: 'grove', x: 410, y: 300, facing: 1,
    inventory: [
      { itemId: 'health_potion', quantity: 3 },
      { itemId: 'mana_potion', quantity: 2 },
      { itemId: 'wooden_sword', quantity: 1 }
    ],
    equipment: { weapon: 'wooden_sword', armor: null, shield: null, accessory: null },
    cooldowns: Object.fromEntries(SKILLS.map(s => [s.id, 0])),
    quests: Object.fromEntries(QUESTS.map(q => [q.id, 0])),
    claimed: []
  };
}

export function stats(state) {
  let attack = 2 + (state.level - 1) * 2;
  let defense = state.level - 1;
  Object.values(state.equipment).forEach(id => {
    const item = getItem(id);
    if (!item?.effect) return;
    if (item.effect.type === 'attack') attack += item.effect.value;
    if (item.effect.type === 'defense') defense += item.effect.value;
  });
  return { attack, defense };
}

export function addXp(state, amount) {
  const next = clone(state);
  next.xp += amount;
  let levels = 0;
  while (next.xp >= LEVEL_XP(next.level)) {
    next.xp -= LEVEL_XP(next.level);
    next.level++;
    next.maxHp += 18; next.hp = next.maxHp;
    next.maxMana += 10; next.mana = next.maxMana;
    levels++;
  }
  return { state: next, levels };
}

export function addLoot(state, gold, xp) {
  let next = clone(state);
  next.gold += gold; next.totalGold += gold; next.kills++;
  const r = addXp(next, xp);
  next = r.state;
  return { state: next, levels: r.levels };
}

export function addItem(state, itemId, quantity = 1) {
  if (!getItem(itemId)) return state;
  const next = clone(state);
  const existing = next.inventory.find(s => s.itemId === itemId);
  if (existing) existing.quantity = Math.min(99, existing.quantity + quantity);
  else if (next.inventory.length < 24) next.inventory.push({ itemId, quantity });
  return next;
}

export function useItem(state, index) {
  const slot = state.inventory[index];
  const item = getItem(slot?.itemId);
  if (!item || item.type !== 'consumable') return null;
  /* never waste a potion when it would do nothing */
  if (item.effect.type === 'heal' && state.hp >= state.maxHp) return null;
  if (item.effect.type === 'mana' && state.mana >= state.maxMana) return null;
  const next = clone(state);
  if (item.effect.type === 'heal') next.hp = Math.min(next.maxHp, next.hp + item.effect.value);
  if (item.effect.type === 'mana') next.mana = Math.min(next.maxMana, next.mana + item.effect.value);
  if (slot.quantity > 1) next.inventory[index].quantity--;
  else next.inventory.splice(index, 1);
  return next;
}

export function equipItem(state, index) {
  const slot = state.inventory[index];
  const item = getItem(slot?.itemId);
  if (!item || !item.slot) return null;
  const next = clone(state);
  const old = next.equipment[item.slot];
  next.equipment[item.slot] = item.id;
  next.inventory.splice(index, 1);
  if (old) {
    const existing = next.inventory.find(s => s.itemId === old);
    if (existing) existing.quantity++;
    else next.inventory.push({ itemId: old, quantity: 1 });
  }
  return next;
}

export function dropItem(state, index) {
  if (!state.inventory[index]) return null;
  const next = clone(state);
  next.inventory.splice(index, 1);
  return next;
}

export function buyItem(state, itemId) {
  const item = getItem(itemId);
  if (!item || state.gold < item.price) return null;
  const next = clone(state);
  next.gold -= item.price;
  return addItem(next, itemId);
}

/* Sell one unit of an inventory stack for half its price. */
export function sellItem(state, index) {
  const slot = state.inventory[index];
  const item = getItem(slot?.itemId);
  if (!item) return null;
  const next = clone(state);
  next.gold += Math.max(1, Math.floor((item.price || 0) / 2));
  if (slot.quantity > 1) next.inventory[index].quantity--;
  else next.inventory.splice(index, 1);
  return next;
}

export function questProgress(state, kind, value, zoneId) {
  const next = clone(state);
  const events = [];
  if (kind === 'kill') {
    if (zoneId === 'crypt') next.cryptKills += value;
    next.quests.first_blood = Math.min(5, next.quests.first_blood + value);
    next.quests.crypt_guardian = Math.min(4, next.quests.crypt_guardian + (zoneId === 'crypt' ? value : 0));
  }
  if (kind === 'gold') next.quests.treasure = Math.min(80, next.quests.treasure + value);
  QUESTS.forEach(q => {
    if (next.quests[q.id] >= q.goal && !next.claimed.includes(q.id)) events.push(q.id);
  });
  return { state: next, ready: events };
}

export function claimQuest(state, id) {
  const q = QUESTS.find(x => x.id === id);
  if (!q || state.quests[id] < q.goal || state.claimed.includes(id)) return null;
  const next = clone(state);
  next.claimed.push(id);
  next.gold += q.reward;
  return next;
}

export function tickCooldowns(state, dt) {
  const next = clone(state);
  let changed = false;
  SKILLS.forEach(s => {
    if (next.cooldowns[s.id] > 0) {
      next.cooldowns[s.id] = Math.max(0, next.cooldowns[s.id] - dt);
      changed = true;
    }
  });
  return changed ? next : state;
}

/* Death is a setback, not a wipe: half health, full mana, 10% of the gold. */
export function respawnState(state, zoneId) {
  const next = clone(state);
  const lost = Math.floor(next.gold * 0.1);
  next.gold -= lost;
  next.hp = Math.max(1, Math.ceil(next.maxHp * 0.5));
  next.mana = next.maxMana;
  next.zone = ZONES.some(z => z.id === zoneId) ? zoneId : 'grove';
  next.x = 410; next.y = 300; next.facing = 1;
  return { state: next, lost };
}

const int = (v, d = 0) => Number.isFinite(Number(v)) ? Math.floor(Number(v)) : d;
const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/* Validate persisted saves against the current schema. */
export function normalize(raw) {
  const base = initialState();
  if (!raw || typeof raw !== 'object' || raw.version !== VERSION) return base;
  const out = { ...base, ...raw };

  out.level = clampNum(int(raw.level, 1), 1, 99);
  out.xp = Math.max(0, int(raw.xp));
  out.gold = Math.max(0, int(raw.gold));
  out.kills = Math.max(0, int(raw.kills));
  out.totalGold = Math.max(0, int(raw.totalGold));
  out.cryptKills = Math.max(0, int(raw.cryptKills));
  out.maxHp = Math.max(1, int(raw.maxHp, base.maxHp));
  const hp = Number(raw.hp);
  out.hp = clampNum(Number.isFinite(hp) ? hp : out.maxHp, 0, out.maxHp);
  out.maxMana = Math.max(1, int(raw.maxMana, base.maxMana));
  const mana = Number(raw.mana);
  out.mana = clampNum(Number.isFinite(mana) ? mana : out.maxMana, 0, out.maxMana);
  out.zone = ZONES.some(z => z.id === raw.zone) ? raw.zone : base.zone;
  const px = Number(raw.x), py = Number(raw.y);
  out.x = clampNum(Number.isFinite(px) ? px : base.x, 18, WORLD.width - 18);
  out.y = clampNum(Number.isFinite(py) ? py : base.y, 30, WORLD.height - 18);
  out.facing = raw.facing === -1 ? -1 : 1;

  out.inventory = Array.isArray(raw.inventory)
    ? raw.inventory
      .filter(s => s && getItem(s.itemId))
      .map(s => ({ itemId: s.itemId, quantity: clampNum(int(s.quantity, 1), 1, 99) }))
      .slice(0, 24)
    : base.inventory.map(s => ({ ...s }));

  out.equipment = { ...base.equipment };
  for (const slot of ['weapon', 'armor', 'shield', 'accessory']) {
    const item = getItem(raw.equipment?.[slot]);
    if (item && item.slot === slot) out.equipment[slot] = item.id;
  }

  out.cooldowns = { ...base.cooldowns };
  SKILLS.forEach(s => {
    out.cooldowns[s.id] = Math.max(0, Number(raw.cooldowns?.[s.id]) || 0);
  });

  out.quests = { ...base.quests };
  QUESTS.forEach(q => {
    out.quests[q.id] = clampNum(int(raw.quests?.[q.id]), 0, q.goal);
  });
  out.claimed = Array.isArray(raw.claimed) ? raw.claimed.filter(id => QUESTS.some(q => q.id === id)) : [];
  return out;
}
