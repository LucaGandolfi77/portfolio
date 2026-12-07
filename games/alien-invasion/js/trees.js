// EXP Skill Tree (spent with EP earned on level-up & campaign clears)
export const EXP_TREE = [
  {
    id: 'xp_surge',
    branch: 'metabolism',
    icon: '🧬',
    costEp: 1,
    maxRank: 3,
    requires: null,
    name: { en: 'Neural Assimilation', it: 'Assimilazione Neurale' },
    desc: { en: '+20% XP gained per rank', it: '+20% XP guadagnati per grado' }
  },
  {
    id: 'fast_digest',
    branch: 'metabolism',
    icon: '⚡',
    costEp: 1,
    maxRank: 3,
    requires: 'xp_surge',
    name: { en: 'Hyper Digestion', it: 'Iper Digestione' },
    desc: { en: '+15% Meat & DNA yield per rank', it: '+15% Carne & DNA per grado' }
  },
  {
    id: 'dash_master',
    branch: 'predation',
    icon: '💨',
    costEp: 1,
    maxRank: 3,
    requires: null,
    name: { en: 'Adrenal Surge', it: 'Scatto Adrenalico' },
    desc: { en: '-0.5s Bio-Surge cooldown per rank', it: '-0.5s ricarica Scatto per grado' }
  },
  {
    id: 'crit_lash',
    branch: 'predation',
    icon: '🩸',
    costEp: 2,
    maxRank: 3,
    requires: 'dash_master',
    name: { en: 'Rending Tendrils', it: 'Tentacoli Laceranti' },
    desc: { en: '+18% Tentacle DPS per rank', it: '+18% Danno Tentacoli per grado' }
  },
  {
    id: 'powerup_ext',
    branch: 'symbiosis',
    icon: '⏳',
    costEp: 1,
    maxRank: 3,
    requires: null,
    name: { en: 'Catalyst Glands', it: 'Ghiandole Catalisi' },
    desc: { en: '+25% Power-Up duration per rank', it: '+25% durata Power-Up per grado' }
  },
  {
    id: 'vampiric_maw',
    branch: 'symbiosis',
    icon: '🧛',
    costEp: 2,
    maxRank: 2,
    requires: 'powerup_ext',
    name: { en: 'Vampiric Maw', it: 'Fauci Vampiriche' },
    desc: { en: 'Heal +8 HP per devoured human', it: 'Cura +8 HP per umano divorato' }
  }
];

// Evolutionary Tree (3 distinct Mutation Branches, unlocked with DNA)
export const EVO_TREE = [
  // Branch A: Apex Predator (Red/Crimson)
  {
    id: 'pred_fangs',
    branch: 'predator',
    icon: '🗡️',
    costDna: 12,
    requires: null,
    name: { en: 'Venom Fangs', it: 'Zanne Velenose' },
    desc: { en: '+30% Capture DPS & +1.0m Radius', it: '+30% Danno Cattura & +1.0m Raggio' }
  },
  {
    id: 'pred_apex',
    branch: 'predator',
    icon: '👹',
    costDna: 35,
    requires: 'pred_fangs',
    name: { en: 'Apex Xenomorph', it: 'Xenomorfo Apex' },
    desc: { en: '+1 Tentacle, +40% DPS, Crimson Aura', it: '+1 Tentacolo, +40% Danno, Aura Cremisi' }
  },

  // Branch B: Bio-Titan (Cyan/Armor)
  {
    id: 'titan_shell',
    branch: 'titan',
    icon: '🛡️',
    costDna: 12,
    requires: null,
    name: { en: 'Obsidian Carapace', it: 'Carapace Ossidiana' },
    desc: { en: '+120 Max HP & +4 HP/s Regen', it: '+120 Vita Max & +4 HP/s Rigenerazione' }
  },
  {
    id: 'titan_behemoth',
    branch: 'titan',
    icon: '🦖',
    costDna: 35,
    requires: 'titan_shell',
    name: { en: 'Cosmic Behemoth', it: 'Behemoth Cosmico' },
    desc: { en: '+250 Max HP, +18 Stomach Capacity', it: '+250 Vita Max, +18 Capacità Stomaco' }
  },

  // Branch C: Swarm Hive (Violet/Speed & Drones)
  {
    id: 'hive_wings',
    branch: 'hive',
    icon: '🦋',
    costDna: 12,
    requires: null,
    name: { en: 'Synaptic Reflex', it: 'Riflessi Sinaptici' },
    desc: { en: '+1.6 Move Speed & +1.2m Radius', it: '+1.6 Velocità & +1.2m Raggio' }
  },
  {
    id: 'hive_overmind',
    branch: 'hive',
    icon: '🧠',
    costDna: 35,
    requires: 'hive_wings',
    name: { en: 'Hive Overmind', it: 'Mente Alveare' },
    desc: { en: '+1 Tentacle & 2x Drone Power', it: '+1 Tentacolo & Potenza Drone 2x' }
  }
];
