/* Character stats, level costs and amulet effects. Pure logic. */
export const STAT_KEYS = ['vitality', 'endurance', 'strength', 'maat'];
export const STAT_INFO = {
  vitality: 'More life before your Ba scatters.',
  endurance: 'More stamina for blows, guards and dodges.',
  strength: 'Heavier khopesh cuts.',
  maat: 'Truth made into power: stronger Utterance of Ra, a wider Golden Parry, richer flasks.',
};

export const baseStats = () => ({ vitality: 1, endurance: 1, strength: 1, maat: 1 });
export const levelOf = s => STAT_KEYS.reduce((n, k) => n + s[k], 0) - STAT_KEYS.length + 1;
export const levelCost = level => Math.round(90 * Math.pow(1.155, level - 1) + 25 * level);

export function canLevel(stats, ka) {
  return ka >= levelCost(levelOf(stats));
}

/* Spend Ka on one stat. Returns the remaining Ka, or -1 if it cannot be afforded. */
export function levelUp(stats, key, ka) {
  if (!STAT_KEYS.includes(key)) throw new Error(`unknown stat ${key}`);
  const cost = levelCost(levelOf(stats));
  if (ka < cost || stats[key] >= 40) return -1;
  stats[key]++;
  return ka - cost;
}

/* Every number combat needs, from stats, equipment and amulets. */
export function derive(state, amuletDefs = {}) {
  const s = state.stats;
  const eq = new Set(state.equipped || []);
  const fx = {};
  for (const id of eq) for (const [k, v] of Object.entries(amuletDefs[id]?.effect || {})) fx[k] = (fx[k] || 0) + v;
  /* the twin blades leave no hand for the buckler */
  const buckler = state.leftHand !== 'papyrus' && state.weapon !== 'twin';
  return {
    maxHp: Math.round((100 + 14 * (s.vitality - 1)) * (1 + (fx.hp || 0))),
    maxStamina: 80 + 7 * (s.endurance - 1),
    staminaRegen: 36 * (1 + (fx.stamRegen || 0)),
    damage: (1 + 0.075 * (s.strength - 1)) * (1 + (fx.damage || 0)),
    heavyBonus: 1 + (fx.heavy || 0),
    lockBonus: 1 + (fx.lockDamage || 0),
    parryWindow: Math.min(0.32, (buckler ? 0.2 : 0.15) + 0.005 * (s.maat - 1) + (fx.parry || 0)),
    guardCost: (buckler ? 0.55 : 0.8) * (1 - (fx.guard || 0)),
    guardChip: buckler ? 0 : 0.3,
    spellPower: 1 + 0.09 * (s.maat - 1),
    flaskHeal: Math.round((45 + 1.5 * (s.maat - 1)) * (1 + (fx.flask || 0)) * (1 + 0.25 * (state.flaskLevel || 0))),
    maxFlasks: 3 + (state.flaskLevel || 0) + (state.extraFlasks || 0),
    heartAdjust: fx.heart || 0,
    spell30b: !!fx.spell30b,
  };
}
