export const UPGRADES = [
  {
    id: 'damage',
    icon: '🩸',
    currency: 'meat',
    baseCost: 20,
    growth: 1.42,
    maxLevel: 15,
    name: { en: 'Tentacle Venom', it: 'Veleno Tentacoli' },
    desc: { en: '+11 Capture DPS per level', it: '+11 Danno Cattura per livello' }
  },
  {
    id: 'tentacles',
    icon: '🐙',
    currency: 'dna',
    baseCost: 8,
    growth: 1.85,
    maxLevel: 4,
    name: { en: 'Extra Tentacle', it: 'Tentacolo Extra' },
    desc: { en: 'Latch onto +1 target at once (max 6)', it: 'Cattura +1 bersaglio insieme (max 6)' }
  },
  {
    id: 'radius',
    icon: '📡',
    currency: 'meat',
    baseCost: 25,
    growth: 1.45,
    maxLevel: 10,
    name: { en: 'Hunt Radius', it: 'Raggio Caccia' },
    desc: { en: '+0.65m tentacle reach', it: '+0.65m portata tentacoli' }
  },
  {
    id: 'capacity',
    icon: '🫧',
    currency: 'meat',
    baseCost: 18,
    growth: 1.40,
    maxLevel: 12,
    name: { en: 'Stomach Sac', it: 'Sacca Stomaco' },
    desc: { en: '+6 Biomass cargo capacity', it: '+6 capacità carico biomassa' }
  },
  {
    id: 'speed',
    icon: '⚡',
    currency: 'meat',
    baseCost: 22,
    growth: 1.44,
    maxLevel: 10,
    name: { en: 'Predator Legs', it: 'Zampe Predatore' },
    desc: { en: '+0.55 move speed', it: '+0.55 velocità movimento' }
  },
  {
    id: 'armor',
    icon: '🛡️',
    currency: 'dna',
    baseCost: 6,
    growth: 1.55,
    maxLevel: 10,
    name: { en: 'Chitin Carapace', it: 'Carapace Chitina' },
    desc: { en: '+45 Max HP & +1.5 HP/s regen', it: '+45 Vita Max & +1.5 rigenerazione' }
  },
  {
    id: 'drone',
    icon: '🛸',
    currency: 'dna',
    baseCost: 14,
    growth: 1.9,
    maxLevel: 3,
    name: { en: 'Scavenger Drone', it: 'Drone Spazzino' },
    desc: { en: 'Autonomous bio-drone hunts & delivers', it: 'Bio-drone autonomo caccia e consegna' }
  }
];

export function getUpgradeCost(upg, level) {
  return Math.floor(upg.baseCost * Math.pow(upg.growth, level));
}

export function canAffordAny(save) {
  return UPGRADES.some((u) => {
    const lv = save.upgrades[u.id] || 0;
    if (lv >= u.maxLevel) return false;
    const cost = getUpgradeCost(u, lv);
    return (u.currency === 'dna' ? save.dna : save.meat) >= cost;
  });
}
