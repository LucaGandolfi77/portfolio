import type {
  ArmyPaintScheme,
  BuildingTemplate,
  FactionId,
  UnitTemplate,
  WargearSlotId,
} from './types';

export interface HeroAbilityDef {
  id: string;
  name: string;
  cooldown: number;
  radius: number;
  desc: string;
}

export interface FactionMeta {
  id: FactionId;
  name: string;
  tagline: string;
  uniqueMechanic: string;
  defaultScheme: ArmyPaintScheme;
  unitIds: string[];
  buildingIds: string[];
  dropAbilityName: string;
  heroAbility: HeroAbilityDef;
}

export const PRESET_PAINT_SCHEMES: ArmyPaintScheme[] = [
  { id: 'covenant_aegis', name: 'Aegis Cobalt', primary: '#1e40af', secondary: '#e2e8f0', trim: '#f59e0b', emissive: '#38bdf8' },
  { id: 'covenant_crimson', name: 'Crimson Crusade', primary: '#991b1b', secondary: '#1e293b', trim: '#fbbf24', emissive: '#f97316' },
  { id: 'void_magenta', name: 'Void Choir', primary: '#6b0f24', secondary: '#18181b', trim: '#b45309', emissive: '#e879f9' },
  { id: 'scrap_rust', name: 'Rustclan Marauders', primary: '#3f6212', secondary: '#9a3412', trim: '#eab308', emissive: '#fb923c' },
  { id: 'chronos_emerald', name: 'Astral Emerald', primary: '#18181b', secondary: '#475569', trim: '#ca8a04', emissive: '#10b981' },
  { id: 'seraphim_gold', name: 'Valkyrie Radiance', primary: '#e2e8f0', secondary: '#9f1239', trim: '#eab308', emissive: '#fde047' },
  { id: 'corsairs_teal', name: 'Sylvan Teal', primary: '#0f766e', secondary: '#f1f5f9', trim: '#d97706', emissive: '#2dd4bf' },
];

export const FACTIONS: Record<FactionId, FactionMeta> = {
  covenant: {
    id: 'covenant',
    name: 'Iron Covenant',
    tagline: 'Orbital Vanguard Knights',
    uniqueMechanic: 'Orbital Drop Pods & High Morale Discipline',
    defaultScheme: PRESET_PAINT_SCHEMES[0],
    unitIds: ['cov_vanguard', 'cov_paladin', 'cov_marshal', 'cov_walker', 'cov_gunship', 'cov_titan'],
    buildingIds: ['cov_hq', 'cov_barracks', 'cov_generator', 'cov_turret'],
    dropAbilityName: 'Orbital Drop Pod',
    heroAbility: { id: 'orbital_bombard', name: 'Orbital Bombardment', cooldown: 35, radius: 7, desc: 'Calls lance strikes on target area' },
  },
  void_choir: {
    id: 'void_choir',
    name: 'Void Choir',
    tagline: 'Rift-Touched Zealots',
    uniqueMechanic: 'Soul-Resonance Harvest & Rift Storms',
    defaultScheme: PRESET_PAINT_SCHEMES[2],
    unitIds: ['void_cultist', 'void_reaver', 'void_archon', 'void_stalker', 'void_banshee', 'void_daemon_prince'],
    buildingIds: ['void_hq', 'void_barracks', 'void_generator', 'void_turret'],
    dropAbilityName: 'Rift Manifestation',
    heroAbility: { id: 'rift_vortex', name: 'Rift Vortex', cooldown: 32, radius: 7.5, desc: 'Crushes enemy HP & breaks Morale' },
  },
  scrap_horde: {
    id: 'scrap_horde',
    name: 'Scrap-Horde',
    tagline: 'Rustclan War-Mob',
    uniqueMechanic: 'Wreckage Salvage & Mob Frenzy Fire-Rate',
    defaultScheme: PRESET_PAINT_SCHEMES[3],
    unitIds: ['scrap_boy', 'scrap_burner', 'scrap_warboss', 'scrap_killa_rig', 'scrap_skiff', 'scrap_gargant'],
    buildingIds: ['scrap_hq', 'scrap_barracks', 'scrap_generator', 'scrap_turret'],
    dropAbilityName: 'Rokkit Ambush',
    heroAbility: { id: 'waaagh_frenzy', name: 'Waaagh! Frenzy', cooldown: 28, radius: 10, desc: 'Rallies all nearby mobs & boosts speed' },
  },
  chronos: {
    id: 'chronos',
    name: 'Chronos Construct',
    tagline: 'Fearless Astral Automata',
    uniqueMechanic: 'Zero-Morale Immunity & Battlefield Reanimation',
    defaultScheme: PRESET_PAINT_SCHEMES[4],
    unitIds: ['chr_warrior', 'chr_wraith', 'chr_sovereign', 'chr_skimmer', 'chr_monolith'],
    buildingIds: ['chr_hq', 'chr_barracks', 'chr_generator', 'chr_turret'],
    dropAbilityName: 'Phase Recall',
    heroAbility: { id: 'resurrection_orb', name: 'Resurrection Orb', cooldown: 34, radius: 9, desc: 'Heals & reconstructs nearby Automata' },
  },
  seraphim: {
    id: 'seraphim',
    name: 'Valkyrie Seraphim',
    tagline: 'Winged Solar Crusaders',
    uniqueMechanic: 'Faith Resource & Acts of Radiance',
    defaultScheme: PRESET_PAINT_SCHEMES[5],
    unitIds: ['ser_sister', 'ser_angel', 'ser_canoness', 'ser_walker', 'ser_bomber', 'ser_saint'],
    buildingIds: ['ser_hq', 'ser_barracks', 'ser_generator', 'ser_turret'],
    dropAbilityName: 'Angelic Descent',
    heroAbility: { id: 'act_radiance', name: 'Act of Radiance', cooldown: 30, radius: 9, desc: 'Rallies allies & sears enemies in holy fire' },
  },
  corsairs: {
    id: 'corsairs',
    name: 'Sylvan Corsairs',
    tagline: 'Webway Blade Raiders',
    uniqueMechanic: 'Webway Teleport & High-Speed Flanking',
    defaultScheme: PRESET_PAINT_SCHEMES[6],
    unitIds: ['cor_guardian', 'cor_scorpion', 'cor_farseer', 'cor_wraithlord', 'cor_nightwing', 'cor_phantom'],
    buildingIds: ['cor_hq', 'cor_barracks', 'cor_generator', 'cor_turret'],
    dropAbilityName: 'Webway Gate Strike',
    heroAbility: { id: 'webway_storm', name: 'Eldritch Storm', cooldown: 30, radius: 7.5, desc: 'Aether lightning blasts target area' },
  },
};

export const UNITS: Record<string, UnitTemplate> = {
  // IRON COVENANT
  cov_vanguard: {
    id: 'cov_vanguard', faction: 'covenant', name: 'Vanguard Squad', role: 'Line Infantry',
    domain: 'ground', armorClass: 'InfantryHeavy', maxHp: 135, maxMorale: 100, speed: 4.4,
    squadSize: 3, maxSquadSize: 5, reqCost: 140, pwrCost: 0, reinforceReq: 42, reinforceTime: 3.5,
    buildTime: 7, tierRequired: 1, populationCap: 2, canCapture: true, sightRange: 16,
    upgradeOptions: ['flamer', 'plasma', 'railgun'],
    modelPath: 'models/factions/covenant/covenant_vanguard.glb',
    weapon: { id: 'bolter', name: 'Aegis Bolter', type: 'Kinetic', damage: 15, moraleDamage: 9, range: 11.5, cooldown: 0.75, canTargetAir: true, canTargetGround: true },
  },
  cov_paladin: {
    id: 'cov_paladin', faction: 'covenant', name: 'Jump Paladins', role: 'Assault Shock',
    domain: 'ground', armorClass: 'InfantryHeavy', maxHp: 165, maxMorale: 120, speed: 5.6,
    squadSize: 3, maxSquadSize: 4, reqCost: 185, pwrCost: 35, reinforceReq: 55, reinforceTime: 4,
    buildTime: 9, tierRequired: 1, populationCap: 2, canCapture: true, sightRange: 16,
    modelPath: 'models/factions/covenant/covenant_paladin.glb',
    weapon: { id: 'power_blade', name: 'Power Blade', type: 'Melee', damage: 28, moraleDamage: 16, range: 2.3, cooldown: 0.85, canTargetAir: false, canTargetGround: true },
  },
  cov_marshal: {
    id: 'cov_marshal', faction: 'covenant', name: 'Chapter Marshal', role: 'Hero Commander',
    domain: 'ground', armorClass: 'Commander', maxHp: 560, maxMorale: 200, speed: 5.0,
    squadSize: 1, maxSquadSize: 1, reqCost: 220, pwrCost: 60, reinforceReq: 0, reinforceTime: 0,
    buildTime: 10, tierRequired: 1, populationCap: 2, isHero: true, canCapture: true, canSyncKill: true, sightRange: 18,
    modelPath: 'models/factions/covenant/covenant_marshal.glb',
    weapon: { id: 'relic_blade', name: 'Solari Relic Blade', type: 'Melee', damage: 46, moraleDamage: 24, range: 2.6, cooldown: 0.85, canTargetAir: false, canTargetGround: true },
  },
  cov_walker: {
    id: 'cov_walker', faction: 'covenant', name: 'Aegis Dread-Walker', role: 'Siege Walker',
    domain: 'ground', armorClass: 'VehicleHeavyBuilding', maxHp: 740, maxMorale: 0, speed: 3.6,
    squadSize: 1, maxSquadSize: 1, reqCost: 240, pwrCost: 130, reinforceReq: 0, reinforceTime: 0,
    buildTime: 12, tierRequired: 2, populationCap: 3, isVehicle: true, canSyncKill: true, sightRange: 18,
    modelPath: 'models/factions/covenant/covenant_walker.glb',
    weapon: { id: 'twin_autocannon', name: 'Twin Autocannon', type: 'AntiArmor', damage: 52, moraleDamage: 14, range: 13.5, cooldown: 1.3, canTargetAir: true, canTargetGround: true },
  },
  cov_gunship: {
    id: 'cov_gunship', faction: 'covenant', name: 'Valkyrie Gunship', role: 'Air Superiority',
    domain: 'air', armorClass: 'VehicleLight', maxHp: 420, maxMorale: 0, speed: 7.4,
    squadSize: 1, maxSquadSize: 1, reqCost: 195, pwrCost: 110, reinforceReq: 0, reinforceTime: 0,
    buildTime: 10, tierRequired: 2, populationCap: 2, isVehicle: true, sightRange: 20,
    modelPath: 'models/factions/covenant/covenant_gunship.glb',
    weapon: { id: 'sky_rotary', name: 'Sky Rotary Cannon', type: 'Plasma', damage: 34, moraleDamage: 15, range: 12.0, cooldown: 0.85, canTargetAir: true, canTargetGround: true },
  },
  cov_titan: {
    id: 'cov_titan', faction: 'covenant', name: 'Colossus Siege Titan', role: 'Tier-3 Relic Apex',
    domain: 'ground', armorClass: 'VehicleHeavyBuilding', maxHp: 1350, maxMorale: 0, speed: 3.0,
    squadSize: 1, maxSquadSize: 1, reqCost: 340, pwrCost: 200, reinforceReq: 0, reinforceTime: 0,
    buildTime: 15, tierRequired: 3, relicRequired: true, populationCap: 4, isVehicle: true, isApex: true, canSyncKill: true, sightRange: 21,
    modelPath: 'models/factions/covenant/covenant_titan.glb',
    weapon: { id: 'titan_lance', name: 'Volcano Siege Lance', type: 'AntiArmor', damage: 85, moraleDamage: 26, range: 15.5, cooldown: 1.4, splashRadius: 3.5, canTargetAir: true, canTargetGround: true },
  },

  // VOID CHOIR
  void_cultist: {
    id: 'void_cultist', faction: 'void_choir', name: 'Rift Cultists', role: 'Light Skirmisher',
    domain: 'ground', armorClass: 'InfantryLight', maxHp: 95, maxMorale: 80, speed: 4.8,
    squadSize: 4, maxSquadSize: 6, reqCost: 110, pwrCost: 0, reinforceReq: 28, reinforceTime: 2.5,
    buildTime: 5, tierRequired: 1, populationCap: 2, canCapture: true, sightRange: 16,
    upgradeOptions: ['flamer', 'plasma'],
    modelPath: 'models/factions/void_choir/void_cultist.glb',
    weapon: { id: 'rift_bolt', name: 'Rift Carbine', type: 'Kinetic', damage: 12, moraleDamage: 10, range: 11.0, cooldown: 0.72, canTargetAir: true, canTargetGround: true },
  },
  void_reaver: {
    id: 'void_reaver', faction: 'void_choir', name: 'Choir Reavers', role: 'Terror Shock',
    domain: 'ground', armorClass: 'InfantryHeavy', maxHp: 155, maxMorale: 115, speed: 5.2,
    squadSize: 3, maxSquadSize: 5, reqCost: 175, pwrCost: 30, reinforceReq: 52, reinforceTime: 3.5,
    buildTime: 8, tierRequired: 1, populationCap: 2, canCapture: true, sightRange: 16,
    modelPath: 'models/factions/void_choir/void_reaver.glb',
    weapon: { id: 'rift_claws', name: 'Warp Talons', type: 'Melee', damage: 29, moraleDamage: 22, range: 2.3, cooldown: 0.82, canTargetAir: false, canTargetGround: true },
  },
  void_archon: {
    id: 'void_archon', faction: 'void_choir', name: 'Rift Archon', role: 'Hero Sorcerer',
    domain: 'ground', armorClass: 'Commander', maxHp: 530, maxMorale: 200, speed: 5.1,
    squadSize: 1, maxSquadSize: 1, reqCost: 215, pwrCost: 60, reinforceReq: 0, reinforceTime: 0,
    buildTime: 10, tierRequired: 1, populationCap: 2, isHero: true, canCapture: true, canSyncKill: true, sightRange: 18,
    modelPath: 'models/factions/void_choir/void_archon.glb',
    weapon: { id: 'archon_staff', name: 'Doom-Resonance Staff', type: 'Plasma', damage: 42, moraleDamage: 26, range: 11.5, cooldown: 0.95, canTargetAir: true, canTargetGround: true },
  },
  void_stalker: {
    id: 'void_stalker', faction: 'void_choir', name: 'Abyssal Stalker', role: 'Daemon-Walker',
    domain: 'ground', armorClass: 'VehicleHeavyBuilding', maxHp: 780, maxMorale: 0, speed: 4.1,
    squadSize: 1, maxSquadSize: 1, reqCost: 250, pwrCost: 135, reinforceReq: 0, reinforceTime: 0,
    buildTime: 12, tierRequired: 2, populationCap: 3, isVehicle: true, canSyncKill: true, sightRange: 18,
    modelPath: 'models/factions/void_choir/void_stalker.glb',
    weapon: { id: 'warp_lance', name: 'Abyssal Lance', type: 'AntiArmor', damage: 56, moraleDamage: 20, range: 13.0, cooldown: 1.25, canTargetAir: true, canTargetGround: true },
  },
  void_banshee: {
    id: 'void_banshee', faction: 'void_choir', name: 'Banshee Interceptor', role: 'Air Hunter',
    domain: 'air', armorClass: 'VehicleLight', maxHp: 390, maxMorale: 0, speed: 7.9,
    squadSize: 1, maxSquadSize: 1, reqCost: 190, pwrCost: 105, reinforceReq: 0, reinforceTime: 0,
    buildTime: 9, tierRequired: 2, populationCap: 2, isVehicle: true, sightRange: 20,
    modelPath: 'models/factions/void_choir/void_banshee.glb',
    weapon: { id: 'shriek_beam', name: 'Shriek Beam', type: 'Plasma', damage: 35, moraleDamage: 18, range: 12.0, cooldown: 0.85, canTargetAir: true, canTargetGround: true },
  },
  void_daemon_prince: {
    id: 'void_daemon_prince', faction: 'void_choir', name: 'Ascended Daemon Prince', role: 'Tier-3 Relic Apex',
    domain: 'ground', armorClass: 'Commander', maxHp: 1280, maxMorale: 0, speed: 4.4,
    squadSize: 1, maxSquadSize: 1, reqCost: 330, pwrCost: 195, reinforceReq: 0, reinforceTime: 0,
    buildTime: 15, tierRequired: 3, relicRequired: true, populationCap: 4, isVehicle: true, isApex: true, canSyncKill: true, sightRange: 21,
    modelPath: 'models/factions/void_choir/void_daemon_prince.glb',
    weapon: { id: 'hell_cleaver', name: 'Soul-Cleaver', type: 'Melee', damage: 92, moraleDamage: 40, range: 3.2, cooldown: 0.95, canTargetAir: false, canTargetGround: true },
  },

  // SCRAP-HORDE
  scrap_boy: {
    id: 'scrap_boy', faction: 'scrap_horde', name: 'Rust Boyz Mob', role: 'Swarm Infantry',
    domain: 'ground', armorClass: 'InfantryLight', maxHp: 115, maxMorale: 95, speed: 4.6,
    squadSize: 4, maxSquadSize: 6, reqCost: 120, pwrCost: 0, reinforceReq: 30, reinforceTime: 2.5,
    buildTime: 6, tierRequired: 1, populationCap: 2, canCapture: true, sightRange: 15,
    upgradeOptions: ['flamer', 'railgun'],
    modelPath: 'models/factions/scrap_horde/scrap_boy.glb',
    weapon: { id: 'slugga', name: 'Twin Slugga', type: 'Kinetic', damage: 13, moraleDamage: 8, range: 9.5, cooldown: 0.65, canTargetAir: true, canTargetGround: true },
  },
  scrap_burner: {
    id: 'scrap_burner', faction: 'scrap_horde', name: 'Pyro Burners', role: 'Morale Breaker',
    domain: 'ground', armorClass: 'InfantryLight', maxHp: 120, maxMorale: 100, speed: 4.5,
    squadSize: 3, maxSquadSize: 5, reqCost: 155, pwrCost: 25, reinforceReq: 44, reinforceTime: 3.2,
    buildTime: 8, tierRequired: 1, populationCap: 2, canCapture: true, sightRange: 15,
    modelPath: 'models/factions/scrap_horde/scrap_burner.glb',
    weapon: { id: 'pyro_torch', name: 'Scrap Flamer', type: 'FlamerMorale', damage: 19, moraleDamage: 30, range: 8.5, cooldown: 0.8, splashRadius: 2.2, canTargetAir: false, canTargetGround: true },
  },
  scrap_warboss: {
    id: 'scrap_warboss', faction: 'scrap_horde', name: 'War-Boss Krag', role: 'Hero Brawler',
    domain: 'ground', armorClass: 'Commander', maxHp: 620, maxMorale: 220, speed: 4.9,
    squadSize: 1, maxSquadSize: 1, reqCost: 225, pwrCost: 55, reinforceReq: 0, reinforceTime: 0,
    buildTime: 10, tierRequired: 1, populationCap: 2, isHero: true, canCapture: true, canSyncKill: true, sightRange: 17,
    modelPath: 'models/factions/scrap_horde/scrap_warboss.glb',
    weapon: { id: 'power_klaw', name: 'Crusha Power-Klaw', type: 'Melee', damage: 50, moraleDamage: 22, range: 2.6, cooldown: 0.9, canTargetAir: false, canTargetGround: true },
  },
  scrap_killa_rig: {
    id: 'scrap_killa_rig', faction: 'scrap_horde', name: 'Killa-Rig Brawler', role: 'Siege Walker',
    domain: 'ground', armorClass: 'VehicleHeavyBuilding', maxHp: 720, maxMorale: 0, speed: 3.8,
    squadSize: 1, maxSquadSize: 1, reqCost: 230, pwrCost: 120, reinforceReq: 0, reinforceTime: 0,
    buildTime: 11, tierRequired: 2, populationCap: 3, isVehicle: true, canSyncKill: true, sightRange: 17,
    modelPath: 'models/factions/scrap_horde/scrap_killa_rig.glb',
    weapon: { id: 'kannon', name: 'Scrap Kannon', type: 'AntiArmor', damage: 48, moraleDamage: 16, range: 12.5, cooldown: 1.2, canTargetAir: true, canTargetGround: true },
  },
  scrap_skiff: {
    id: 'scrap_skiff', faction: 'scrap_horde', name: 'Rokkit Skiff', role: 'Air Bomber',
    domain: 'air', armorClass: 'VehicleLight', maxHp: 400, maxMorale: 0, speed: 7.3,
    squadSize: 1, maxSquadSize: 1, reqCost: 185, pwrCost: 100, reinforceReq: 0, reinforceTime: 0,
    buildTime: 9, tierRequired: 2, populationCap: 2, isVehicle: true, sightRange: 19,
    modelPath: 'models/factions/scrap_horde/scrap_skiff.glb',
    weapon: { id: 'rokkit_pod', name: 'Rokkit Barrage', type: 'AntiArmor', damage: 38, moraleDamage: 16, range: 11.5, cooldown: 1.0, canTargetAir: true, canTargetGround: true },
  },
  scrap_gargant: {
    id: 'scrap_gargant', faction: 'scrap_horde', name: 'Squiggoth Gargant', role: 'Tier-3 Relic Apex',
    domain: 'ground', armorClass: 'VehicleHeavyBuilding', maxHp: 1420, maxMorale: 0, speed: 2.9,
    squadSize: 1, maxSquadSize: 1, reqCost: 350, pwrCost: 190, reinforceReq: 0, reinforceTime: 0,
    buildTime: 15, tierRequired: 3, relicRequired: true, populationCap: 4, isVehicle: true, isApex: true, canSyncKill: true, sightRange: 20,
    modelPath: 'models/factions/scrap_horde/scrap_gargant.glb',
    weapon: { id: 'belly_kannon', name: 'Mega-Belly Kannon', type: 'AntiArmor', damage: 88, moraleDamage: 28, range: 14.5, cooldown: 1.45, canTargetAir: true, canTargetGround: true },
  },

  // CHRONOS CONSTRUCT
  chr_warrior: {
    id: 'chr_warrior', faction: 'chronos', name: 'Solar Warriors', role: 'Fearless Line',
    domain: 'ground', armorClass: 'InfantryHeavy', maxHp: 145, maxMorale: 0, speed: 3.9,
    squadSize: 3, maxSquadSize: 5, reqCost: 150, pwrCost: 0, reinforceReq: 45, reinforceTime: 3.5,
    buildTime: 7, tierRequired: 1, populationCap: 2, canCapture: true, sightRange: 16,
    upgradeOptions: ['plasma', 'railgun'],
    modelPath: 'models/factions/chronos/chronos_warrior.glb',
    weapon: { id: 'gauss_flayer', name: 'Gauss Flayer', type: 'Plasma', damage: 17, moraleDamage: 6, range: 11.5, cooldown: 0.85, canTargetAir: true, canTargetGround: true },
  },
  chr_wraith: {
    id: 'chr_wraith', faction: 'chronos', name: 'Phase Wraiths', role: 'Phase Assassin',
    domain: 'ground', armorClass: 'InfantryHeavy', maxHp: 160, maxMorale: 0, speed: 6.1,
    squadSize: 3, maxSquadSize: 4, reqCost: 185, pwrCost: 40, reinforceReq: 56, reinforceTime: 3.8,
    buildTime: 9, tierRequired: 1, populationCap: 2, canCapture: true, sightRange: 17,
    modelPath: 'models/factions/chronos/chronos_wraith.glb',
    weapon: { id: 'phase_claw', name: 'Phase Blades', type: 'Melee', damage: 30, moraleDamage: 12, range: 2.4, cooldown: 0.8, canTargetAir: false, canTargetGround: true },
  },
  chr_sovereign: {
    id: 'chr_sovereign', faction: 'chronos', name: 'Chronos Sovereign', role: 'Hero Overlord',
    domain: 'ground', armorClass: 'Commander', maxHp: 580, maxMorale: 0, speed: 4.5,
    squadSize: 1, maxSquadSize: 1, reqCost: 230, pwrCost: 65, reinforceReq: 0, reinforceTime: 0,
    buildTime: 10, tierRequired: 1, populationCap: 2, isHero: true, canCapture: true, canSyncKill: true, sightRange: 18,
    modelPath: 'models/factions/chronos/chronos_sovereign.glb',
    weapon: { id: 'solar_staff', name: 'Solar Staff', type: 'Plasma', damage: 45, moraleDamage: 14, range: 11.0, cooldown: 0.95, canTargetAir: true, canTargetGround: true },
  },
  chr_skimmer: {
    id: 'chr_skimmer', faction: 'chronos', name: 'Crescent Skimmer', role: 'Air Striker',
    domain: 'air', armorClass: 'VehicleLight', maxHp: 410, maxMorale: 0, speed: 7.7,
    squadSize: 1, maxSquadSize: 1, reqCost: 195, pwrCost: 115, reinforceReq: 0, reinforceTime: 0,
    buildTime: 10, tierRequired: 2, populationCap: 2, isVehicle: true, sightRange: 20,
    modelPath: 'models/factions/chronos/chronos_skimmer.glb',
    weapon: { id: 'tesla_destructor', name: 'Tesla Destructor', type: 'Plasma', damage: 36, moraleDamage: 14, range: 12.5, cooldown: 0.9, canTargetAir: true, canTargetGround: true },
  },
  chr_monolith: {
    id: 'chr_monolith', faction: 'chronos', name: 'Solar Monolith', role: 'Tier-3 Relic Apex',
    domain: 'ground', armorClass: 'VehicleHeavyBuilding', maxHp: 1320, maxMorale: 0, speed: 3.1,
    squadSize: 1, maxSquadSize: 1, reqCost: 330, pwrCost: 200, reinforceReq: 0, reinforceTime: 0,
    buildTime: 15, tierRequired: 3, relicRequired: true, populationCap: 4, isVehicle: true, isApex: true, canSyncKill: true, sightRange: 21,
    modelPath: 'models/factions/chronos/chronos_monolith.glb',
    weapon: { id: 'flux_arc', name: 'Particle Flux Arc', type: 'AntiArmor', damage: 82, moraleDamage: 20, range: 15.0, cooldown: 1.35, splashRadius: 3.0, canTargetAir: true, canTargetGround: true },
  },

  // VALKYRIE SERAPHIM
  ser_sister: {
    id: 'ser_sister', faction: 'seraphim', name: 'Solar Sisters', role: 'Line & Flamer',
    domain: 'ground', armorClass: 'InfantryHeavy', maxHp: 130, maxMorale: 120, speed: 4.5,
    squadSize: 3, maxSquadSize: 5, reqCost: 135, pwrCost: 0, reinforceReq: 40, reinforceTime: 3.2,
    buildTime: 7, tierRequired: 1, populationCap: 2, canCapture: true, sightRange: 16,
    upgradeOptions: ['flamer', 'plasma'],
    modelPath: 'models/factions/seraphim/seraph_sister.glb',
    weapon: { id: 'solar_flamer', name: 'Sanctified Bolter', type: 'Kinetic', damage: 15, moraleDamage: 12, range: 11.0, cooldown: 0.75, canTargetAir: true, canTargetGround: true },
  },
  ser_angel: {
    id: 'ser_angel', faction: 'seraphim', name: 'Seraphim Wings', role: 'Jump Strike',
    domain: 'ground', armorClass: 'InfantryHeavy', maxHp: 155, maxMorale: 130, speed: 5.9,
    squadSize: 3, maxSquadSize: 4, reqCost: 180, pwrCost: 30, reinforceReq: 52, reinforceTime: 3.5,
    buildTime: 8, tierRequired: 1, populationCap: 2, canCapture: true, sightRange: 17,
    modelPath: 'models/factions/seraphim/seraph_angel.glb',
    weapon: { id: 'sun_blade', name: 'Solar Blade', type: 'Melee', damage: 29, moraleDamage: 18, range: 2.3, cooldown: 0.82, canTargetAir: false, canTargetGround: true },
  },
  ser_canoness: {
    id: 'ser_canoness', faction: 'seraphim', name: 'High Canoness', role: 'Hero Commander',
    domain: 'ground', armorClass: 'Commander', maxHp: 545, maxMorale: 220, speed: 5.2,
    squadSize: 1, maxSquadSize: 1, reqCost: 220, pwrCost: 60, reinforceReq: 0, reinforceTime: 0,
    buildTime: 10, tierRequired: 1, populationCap: 2, isHero: true, canCapture: true, canSyncKill: true, sightRange: 18,
    modelPath: 'models/factions/seraphim/seraph_canoness.glb',
    weapon: { id: 'radiant_blade', name: 'Radiant Edge', type: 'Melee', damage: 46, moraleDamage: 26, range: 2.6, cooldown: 0.82, canTargetAir: false, canTargetGround: true },
  },
  ser_walker: {
    id: 'ser_walker', faction: 'seraphim', name: 'Penitent Engine', role: 'Siege Walker',
    domain: 'ground', armorClass: 'VehicleHeavyBuilding', maxHp: 710, maxMorale: 0, speed: 4.0,
    squadSize: 1, maxSquadSize: 1, reqCost: 230, pwrCost: 120, reinforceReq: 0, reinforceTime: 0,
    buildTime: 11, tierRequired: 2, populationCap: 3, isVehicle: true, canSyncKill: true, sightRange: 18,
    modelPath: 'models/factions/seraphim/seraph_walker.glb',
    weapon: { id: 'penitent_torch', name: 'Heavy Solar Flamer', type: 'FlamerMorale', damage: 44, moraleDamage: 42, range: 11.0, cooldown: 1.0, canTargetAir: true, canTargetGround: true },
  },
  ser_bomber: {
    id: 'ser_bomber', faction: 'seraphim', name: 'Dawn Bomber', role: 'Air Striker',
    domain: 'air', armorClass: 'VehicleLight', maxHp: 410, maxMorale: 0, speed: 7.6,
    squadSize: 1, maxSquadSize: 1, reqCost: 190, pwrCost: 110, reinforceReq: 0, reinforceTime: 0,
    buildTime: 10, tierRequired: 2, populationCap: 2, isVehicle: true, sightRange: 20,
    modelPath: 'models/factions/seraphim/seraph_bomber.glb',
    weapon: { id: 'sun_cannon', name: 'Solar Autocannon', type: 'Plasma', damage: 35, moraleDamage: 16, range: 12.0, cooldown: 0.88, canTargetAir: true, canTargetGround: true },
  },
  ser_saint: {
    id: 'ser_saint', faction: 'seraphim', name: 'Living Saint', role: 'Tier-3 Relic Apex',
    domain: 'ground', armorClass: 'Commander', maxHp: 1260, maxMorale: 0, speed: 5.5,
    squadSize: 1, maxSquadSize: 1, reqCost: 330, pwrCost: 190, reinforceReq: 0, reinforceTime: 0,
    buildTime: 14, tierRequired: 3, relicRequired: true, populationCap: 4, isVehicle: true, isApex: true, canSyncKill: true, sightRange: 22,
    modelPath: 'models/factions/seraphim/seraph_saint.glb',
    weapon: { id: 'ardent_blade', name: 'Ardent Sun-Glaive', type: 'AntiArmor', damage: 86, moraleDamage: 32, range: 13.0, cooldown: 1.15, canTargetAir: true, canTargetGround: true },
  },

  // SYLVAN CORSAIRS
  cor_guardian: {
    id: 'cor_guardian', faction: 'corsairs', name: 'Corsair Guardians', role: 'Fast Skirmisher',
    domain: 'ground', armorClass: 'InfantryLight', maxHp: 115, maxMorale: 100, speed: 5.2,
    squadSize: 4, maxSquadSize: 6, reqCost: 130, pwrCost: 0, reinforceReq: 36, reinforceTime: 2.8,
    buildTime: 6, tierRequired: 1, populationCap: 2, canCapture: true, sightRange: 17,
    upgradeOptions: ['plasma', 'railgun'],
    modelPath: 'models/factions/corsairs/corsair_guardian.glb',
    weapon: { id: 'shuriken', name: 'Shuriken Catapult', type: 'Kinetic', damage: 14, moraleDamage: 9, range: 11.5, cooldown: 0.68, canTargetAir: true, canTargetGround: true },
  },
  cor_scorpion: {
    id: 'cor_scorpion', faction: 'corsairs', name: 'Shadow Scorpions', role: 'Stealth Melee',
    domain: 'ground', armorClass: 'InfantryHeavy', maxHp: 150, maxMorale: 115, speed: 6.0,
    squadSize: 3, maxSquadSize: 5, reqCost: 180, pwrCost: 35, reinforceReq: 52, reinforceTime: 3.4,
    buildTime: 8, tierRequired: 1, populationCap: 2, canCapture: true, sightRange: 17,
    modelPath: 'models/factions/corsairs/corsair_scorpion.glb',
    weapon: { id: 'chainsabres', name: 'Phase Sabres', type: 'Melee', damage: 31, moraleDamage: 18, range: 2.4, cooldown: 0.78, canTargetAir: false, canTargetGround: true },
  },
  cor_farseer: {
    id: 'cor_farseer', faction: 'corsairs', name: 'Aether Farseer', role: 'Hero Seer',
    domain: 'ground', armorClass: 'Commander', maxHp: 520, maxMorale: 200, speed: 5.6,
    squadSize: 1, maxSquadSize: 1, reqCost: 220, pwrCost: 65, reinforceReq: 0, reinforceTime: 0,
    buildTime: 10, tierRequired: 1, populationCap: 2, isHero: true, canCapture: true, canSyncKill: true, sightRange: 20,
    modelPath: 'models/factions/corsairs/corsair_farseer.glb',
    weapon: { id: 'witchblade', name: 'Singing Spear', type: 'Plasma', damage: 44, moraleDamage: 22, range: 12.0, cooldown: 0.9, canTargetAir: true, canTargetGround: true },
  },
  cor_wraithlord: {
    id: 'cor_wraithlord', faction: 'corsairs', name: 'Astral Wraithlord', role: 'Siege Construct',
    domain: 'ground', armorClass: 'VehicleHeavyBuilding', maxHp: 760, maxMorale: 0, speed: 4.1,
    squadSize: 1, maxSquadSize: 1, reqCost: 245, pwrCost: 130, reinforceReq: 0, reinforceTime: 0,
    buildTime: 12, tierRequired: 2, populationCap: 3, isVehicle: true, canSyncKill: true, sightRange: 18,
    modelPath: 'models/factions/corsairs/corsair_wraithlord.glb',
    weapon: { id: 'bright_lance', name: 'Bright Lance', type: 'AntiArmor', damage: 55, moraleDamage: 16, range: 14.0, cooldown: 1.25, canTargetAir: true, canTargetGround: true },
  },
  cor_nightwing: {
    id: 'cor_nightwing', faction: 'corsairs', name: 'Nightwing Interceptor', role: 'Air Ace',
    domain: 'air', armorClass: 'VehicleLight', maxHp: 395, maxMorale: 0, speed: 8.4,
    squadSize: 1, maxSquadSize: 1, reqCost: 195, pwrCost: 110, reinforceReq: 0, reinforceTime: 0,
    buildTime: 9, tierRequired: 2, populationCap: 2, isVehicle: true, sightRange: 21,
    modelPath: 'models/factions/corsairs/corsair_nightwing.glb',
    weapon: { id: 'starcannon', name: 'Twin Starcannon', type: 'Plasma', damage: 36, moraleDamage: 15, range: 12.5, cooldown: 0.82, canTargetAir: true, canTargetGround: true },
  },
  cor_phantom: {
    id: 'cor_phantom', faction: 'corsairs', name: 'Phantom Titan', role: 'Tier-3 Relic Apex',
    domain: 'ground', armorClass: 'VehicleHeavyBuilding', maxHp: 1310, maxMorale: 0, speed: 3.6,
    squadSize: 1, maxSquadSize: 1, reqCost: 340, pwrCost: 195, reinforceReq: 0, reinforceTime: 0,
    buildTime: 15, tierRequired: 3, relicRequired: true, populationCap: 4, isVehicle: true, isApex: true, canSyncKill: true, sightRange: 22,
    modelPath: 'models/factions/corsairs/corsair_phantom.glb',
    weapon: { id: 'pulsar', name: 'Distortion Pulsar', type: 'AntiArmor', damage: 86, moraleDamage: 24, range: 16.0, cooldown: 1.3, canTargetAir: true, canTargetGround: true },
  },
};

export const BUILDINGS: Record<string, BuildingTemplate> = {
  // Covenant
  cov_hq: { id: 'cov_hq', faction: 'covenant', name: 'Orbital Bastion', role: 'hq', maxHp: 2200, reqCost: 0, pwrCost: 0, buildTime: 0, tierRequired: 1, radius: 2.6, sightRange: 20, produces: ['cov_vanguard', 'cov_marshal'], modelPath: 'models/factions/covenant/covenant_hq.glb' },
  cov_barracks: { id: 'cov_barracks', faction: 'covenant', name: 'Vanguard Armory', role: 'barracks', maxHp: 1300, reqCost: 175, pwrCost: 25, buildTime: 10, tierRequired: 1, radius: 2.0, sightRange: 14, produces: ['cov_vanguard', 'cov_paladin', 'cov_walker', 'cov_gunship', 'cov_titan'], modelPath: 'models/factions/covenant/covenant_barracks.glb' },
  cov_generator: { id: 'cov_generator', faction: 'covenant', name: 'Plasma Reactor', role: 'generator', maxHp: 900, reqCost: 135, pwrCost: 0, buildTime: 8, tierRequired: 1, radius: 1.4, sightRange: 12, powerIncome: 12, modelPath: 'models/factions/covenant/covenant_generator.glb' },
  cov_turret: { id: 'cov_turret', faction: 'covenant', name: 'Aegis Turret', role: 'turret', maxHp: 950, reqCost: 115, pwrCost: 25, buildTime: 7, tierRequired: 1, radius: 1.2, sightRange: 18, weapon: { id: 'turret_bolter', name: 'Twin Heavy Bolter', type: 'Kinetic', damage: 24, moraleDamage: 10, range: 15.0, cooldown: 0.7, canTargetAir: true, canTargetGround: true }, modelPath: 'models/factions/covenant/covenant_turret.glb' },

  // Void Choir
  void_hq: { id: 'void_hq', faction: 'void_choir', name: 'Rift Citadel', role: 'hq', maxHp: 2150, reqCost: 0, pwrCost: 0, buildTime: 0, tierRequired: 1, radius: 2.6, sightRange: 20, produces: ['void_cultist', 'void_archon'], modelPath: 'models/factions/void_choir/void_hq.glb' },
  void_barracks: { id: 'void_barracks', faction: 'void_choir', name: 'Choir Sanctum', role: 'barracks', maxHp: 1250, reqCost: 165, pwrCost: 25, buildTime: 9, tierRequired: 1, radius: 2.0, sightRange: 14, produces: ['void_cultist', 'void_reaver', 'void_stalker', 'void_banshee', 'void_daemon_prince'], modelPath: 'models/factions/void_choir/void_barracks.glb' },
  void_generator: { id: 'void_generator', faction: 'void_choir', name: 'Rift Condenser', role: 'generator', maxHp: 880, reqCost: 130, pwrCost: 0, buildTime: 8, tierRequired: 1, radius: 1.4, sightRange: 12, powerIncome: 12, modelPath: 'models/factions/void_choir/void_generator.glb' },
  void_turret: { id: 'void_turret', faction: 'void_choir', name: 'Warp Spire', role: 'turret', maxHp: 920, reqCost: 115, pwrCost: 25, buildTime: 7, tierRequired: 1, radius: 1.2, sightRange: 18, weapon: { id: 'turret_warp', name: 'Warp Beam', type: 'Plasma', damage: 24, moraleDamage: 12, range: 15.0, cooldown: 0.75, canTargetAir: true, canTargetGround: true }, modelPath: 'models/factions/void_choir/void_turret.glb' },

  // Scrap-Horde
  scrap_hq: { id: 'scrap_hq', faction: 'scrap_horde', name: 'Rust Fortress', role: 'hq', maxHp: 2300, reqCost: 0, pwrCost: 0, buildTime: 0, tierRequired: 1, radius: 2.6, sightRange: 20, produces: ['scrap_boy', 'scrap_warboss'], modelPath: 'models/factions/scrap_horde/scrap_hq.glb' },
  scrap_barracks: { id: 'scrap_barracks', faction: 'scrap_horde', name: 'War-Hut', role: 'barracks', maxHp: 1300, reqCost: 160, pwrCost: 20, buildTime: 9, tierRequired: 1, radius: 2.0, sightRange: 14, produces: ['scrap_boy', 'scrap_burner', 'scrap_killa_rig', 'scrap_skiff', 'scrap_gargant'], modelPath: 'models/factions/scrap_horde/scrap_barracks.glb' },
  scrap_generator: { id: 'scrap_generator', faction: 'scrap_horde', name: 'Boiler Generator', role: 'generator', maxHp: 900, reqCost: 125, pwrCost: 0, buildTime: 7, tierRequired: 1, radius: 1.4, sightRange: 12, powerIncome: 12, modelPath: 'models/factions/scrap_horde/scrap_generator.glb' },
  scrap_turret: { id: 'scrap_turret', faction: 'scrap_horde', name: 'Scrap Dakka-Post', role: 'turret', maxHp: 960, reqCost: 110, pwrCost: 20, buildTime: 7, tierRequired: 1, radius: 1.2, sightRange: 18, weapon: { id: 'turret_dakka', name: 'Big Shoota', type: 'Kinetic', damage: 25, moraleDamage: 9, range: 15.0, cooldown: 0.65, canTargetAir: true, canTargetGround: true }, modelPath: 'models/factions/scrap_horde/scrap_turret.glb' },

  // Chronos
  chr_hq: { id: 'chr_hq', faction: 'chronos', name: 'Astral Pyramid', role: 'hq', maxHp: 2300, reqCost: 0, pwrCost: 0, buildTime: 0, tierRequired: 1, radius: 2.6, sightRange: 20, produces: ['chr_warrior', 'chr_sovereign'], modelPath: 'models/factions/chronos/chronos_hq.glb' },
  chr_barracks: { id: 'chr_barracks', faction: 'chronos', name: 'Phase Gate', role: 'barracks', maxHp: 1350, reqCost: 180, pwrCost: 30, buildTime: 10, tierRequired: 1, radius: 2.0, sightRange: 14, produces: ['chr_warrior', 'chr_wraith', 'chr_monolith', 'chr_skimmer'], modelPath: 'models/factions/chronos/chronos_barracks.glb' },
  chr_generator: { id: 'chr_generator', faction: 'chronos', name: 'Solar Obelisk', role: 'generator', maxHp: 950, reqCost: 140, pwrCost: 0, buildTime: 8, tierRequired: 1, radius: 1.4, sightRange: 12, powerIncome: 14, modelPath: 'models/factions/chronos/chronos_generator.glb' },
  chr_turret: { id: 'chr_turret', faction: 'chronos', name: 'Gauss Pylon', role: 'turret', maxHp: 980, reqCost: 125, pwrCost: 30, buildTime: 7, tierRequired: 1, radius: 1.2, sightRange: 18, weapon: { id: 'turret_gauss', name: 'Gauss Arc', type: 'Plasma', damage: 26, moraleDamage: 8, range: 15.5, cooldown: 0.78, canTargetAir: true, canTargetGround: true }, modelPath: 'models/factions/chronos/chronos_turret.glb' },

  // Seraphim
  ser_hq: { id: 'ser_hq', faction: 'seraphim', name: 'Solar Cathedral', role: 'hq', maxHp: 2200, reqCost: 0, pwrCost: 0, buildTime: 0, tierRequired: 1, radius: 2.6, sightRange: 20, produces: ['ser_sister', 'ser_canoness'], modelPath: 'models/factions/seraphim/seraph_hq.glb' },
  ser_barracks: { id: 'ser_barracks', faction: 'seraphim', name: 'Valkyrie Chapel', role: 'barracks', maxHp: 1280, reqCost: 170, pwrCost: 25, buildTime: 9, tierRequired: 1, radius: 2.0, sightRange: 14, produces: ['ser_sister', 'ser_angel', 'ser_walker', 'ser_bomber', 'ser_saint'], modelPath: 'models/factions/seraphim/seraph_barracks.glb' },
  ser_generator: { id: 'ser_generator', faction: 'seraphim', name: 'Solar Brazier', role: 'generator', maxHp: 900, reqCost: 130, pwrCost: 0, buildTime: 8, tierRequired: 1, radius: 1.4, sightRange: 12, powerIncome: 12, modelPath: 'models/factions/seraphim/seraph_generator.glb' },
  ser_turret: { id: 'ser_turret', faction: 'seraphim', name: 'Sanctum Turret', role: 'turret', maxHp: 940, reqCost: 115, pwrCost: 25, buildTime: 7, tierRequired: 1, radius: 1.2, sightRange: 18, weapon: { id: 'turret_solar', name: 'Solar Heavy Bolter', type: 'Kinetic', damage: 24, moraleDamage: 12, range: 15.0, cooldown: 0.72, canTargetAir: true, canTargetGround: true }, modelPath: 'models/factions/seraphim/seraph_turret.glb' },

  // Corsairs
  cor_hq: { id: 'cor_hq', faction: 'corsairs', name: 'Webway Nexus', role: 'hq', maxHp: 2150, reqCost: 0, pwrCost: 0, buildTime: 0, tierRequired: 1, radius: 2.6, sightRange: 21, produces: ['cor_guardian', 'cor_farseer'], modelPath: 'models/factions/corsairs/corsair_hq.glb' },
  cor_barracks: { id: 'cor_barracks', faction: 'corsairs', name: 'Aspect Shrine', role: 'barracks', maxHp: 1240, reqCost: 170, pwrCost: 30, buildTime: 9, tierRequired: 1, radius: 2.0, sightRange: 15, produces: ['cor_guardian', 'cor_scorpion', 'cor_wraithlord', 'cor_nightwing', 'cor_phantom'], modelPath: 'models/factions/corsairs/corsair_barracks.glb' },
  cor_generator: { id: 'cor_generator', faction: 'corsairs', name: 'Warp Spire', role: 'generator', maxHp: 880, reqCost: 130, pwrCost: 0, buildTime: 8, tierRequired: 1, radius: 1.4, sightRange: 12, powerIncome: 13, modelPath: 'models/factions/corsairs/corsair_generator.glb' },
  cor_turret: { id: 'cor_turret', faction: 'corsairs', name: 'Bright-Lance Post', role: 'turret', maxHp: 900, reqCost: 115, pwrCost: 25, buildTime: 7, tierRequired: 1, radius: 1.2, sightRange: 18, weapon: { id: 'turret_lance', name: 'Bright Lance', type: 'Plasma', damage: 25, moraleDamage: 10, range: 15.5, cooldown: 0.75, canTargetAir: true, canTargetGround: true }, modelPath: 'models/factions/corsairs/corsair_turret.glb' },
};

export interface WargearDef {
  id: WargearSlotId;
  name: string;
  bonusText: string;
  hpBonus: number;
  damageBonus: number;
  speedBonus: number;
  costHonour: number;
  socket: 'Socket_Head' | 'Socket_Back' | 'Socket_WeaponR' | 'Socket_WeaponL' | 'Socket_Aura';
  modelPath: string;
}

export const COMMANDER_WARGEAR: WargearDef[] = [
  { id: 'helm', name: 'Iron Halo Visor', bonusText: '+120 Commander HP', hpBonus: 120, damageBonus: 0, speedBonus: 0, costHonour: 1, socket: 'Socket_Head', modelPath: 'models/core/wargear_helm.glb' },
  { id: 'pauldrons', name: 'Bastion Pauldrons', bonusText: '+150 HP & Morale Aura', hpBonus: 150, damageBonus: 4, speedBonus: 0, costHonour: 1, socket: 'Socket_Back', modelPath: 'models/core/wargear_pauldrons.glb' },
  { id: 'relic_blade', name: 'Sunfire Relic Edge', bonusText: '+18 Melee/Ranged DMG', hpBonus: 0, damageBonus: 18, speedBonus: 0, costHonour: 2, socket: 'Socket_WeaponR', modelPath: 'models/core/wargear_relic_blade.glb' },
  { id: 'heavy_cannon', name: 'Wrist Plasma Carbine', bonusText: '+12 DMG', hpBonus: 40, damageBonus: 12, speedBonus: 0, costHonour: 2, socket: 'Socket_WeaponL', modelPath: 'models/core/wargear_heavy_cannon.glb' },
  { id: 'jump_pack', name: 'Aether Thruster Pack', bonusText: '+1.2 Move Speed', hpBonus: 0, damageBonus: 0, speedBonus: 1.2, costHonour: 2, socket: 'Socket_Back', modelPath: 'models/core/wargear_jump_pack.glb' },
  { id: 'aegis_shield', name: 'Phase Aegis Buckler', bonusText: '+200 Commander HP', hpBonus: 200, damageBonus: 0, speedBonus: 0, costHonour: 3, socket: 'Socket_WeaponL', modelPath: 'models/core/wargear_aegis_shield.glb' },
  { id: 'banner', name: 'Dominion War-Standard', bonusText: '+10 DMG & +80 HP', hpBonus: 80, damageBonus: 10, speedBonus: 0.3, costHonour: 3, socket: 'Socket_Back', modelPath: 'models/core/wargear_banner.glb' },
  { id: 'servo_skull', name: 'Recon Servo-Drone', bonusText: '+8 DMG & +0.4 Speed', hpBonus: 60, damageBonus: 8, speedBonus: 0.4, costHonour: 2, socket: 'Socket_Aura', modelPath: 'models/core/wargear_servo_skull.glb' },
];
