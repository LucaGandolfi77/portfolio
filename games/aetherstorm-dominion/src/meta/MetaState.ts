import { PRESET_PAINT_SCHEMES } from '../data/factions';
import { BIOME_MAPS } from '../data/maps';
import type { ArmyPaintScheme, FactionId, WargearSlotId } from '../data/types';

export interface PlanetSector {
  id: string;
  name: string;
  planet: string;
  x: number;
  y: number;
  owner: FactionId;
  isStronghold?: boolean;
  mapId: string;
  bonusText: string;
  links: string[];
}

export interface PersistentProfile {
  lang: 'en' | 'it';
  honour: number;
  unlockedWargear: WargearSlotId[];
  equippedWargear: WargearSlotId[];
  honorGuard: string[];
  paintSchemes: Record<FactionId, ArmyPaintScheme>;
  campaignFaction: FactionId;
  campaignTurn: number;
  sectors: PlanetSector[];
  wins: number;
  losses: number;
  totalSyncKills: number;
}

const STORAGE_KEY = 'aetherstorm_dominion_profile_v2';

export function createInitialSectors(): PlanetSector[] {
  return [
    { id: 'kaurava_1', name: 'Aegis Bastion', planet: 'Kaurava Prime', x: 14, y: 24, owner: 'covenant', isStronghold: true, mapId: 'orbital_platform', bonusText: '+10% Infantry HP', links: ['kaurava_2', 'moon_1'] },
    { id: 'kaurava_2', name: 'Ashway Trenches', planet: 'Kaurava Prime', x: 26, y: 38, owner: 'scrap_horde', mapId: 'ash_wastes', bonusText: '+25 Starting REQ', links: ['kaurava_1', 'vespera_1', 'scrap_1'] },
    { id: 'moon_1', name: 'Forge Moon Phobos', planet: 'Aether Moon', x: 32, y: 14, owner: 'seraphim', isStronghold: true, mapId: 'orbital_platform', bonusText: 'Drop Pod Cooldown -20%', links: ['kaurava_1', 'vespera_1'] },
    { id: 'vespera_1', name: 'Sunken Basilica', planet: 'Vespera-9', x: 50, y: 42, owner: 'void_choir', mapId: 'sunken_basilica', bonusText: 'Aether Gateway Hub', links: ['kaurava_2', 'moon_1', 'void_1', 'chronos_1', 'moon_2', 'corsair_1'] },
    { id: 'void_1', name: 'Rift Citadel', planet: 'Vespera-9', x: 52, y: 16, owner: 'void_choir', isStronghold: true, mapId: 'rift_canyon', bonusText: '+2 Honour', links: ['vespera_1', 'moon_2'] },
    { id: 'scrap_1', name: 'Rustclan Caldera', planet: 'Gorgon Crag', x: 20, y: 74, owner: 'scrap_horde', isStronghold: true, mapId: 'obsidian_caldera', bonusText: '+1 Honor Guard Squad', links: ['kaurava_2', 'scrap_2'] },
    { id: 'scrap_2', name: 'Slag Wastes', planet: 'Gorgon Crag', x: 44, y: 78, owner: 'scrap_horde', mapId: 'ash_wastes', bonusText: '+15% Vehicle Armor', links: ['scrap_1', 'chronos_2'] },
    { id: 'moon_2', name: 'Glacial Relay Moon', planet: 'Frost Moon', x: 72, y: 20, owner: 'chronos', mapId: 'glacial_spire', bonusText: 'Orbital Strike Ready', links: ['vespera_1', 'void_1', 'chronos_1'] },
    { id: 'corsair_1', name: 'Webway Moon Lileath', planet: 'Mist Moon', x: 86, y: 34, owner: 'corsairs', isStronghold: true, mapId: 'rift_canyon', bonusText: 'Webway Gate Access', links: ['vespera_1', 'chronos_1'] },
    { id: 'chronos_1', name: 'Rift Canyon Gate', planet: 'Eternity Disk', x: 72, y: 54, owner: 'chronos', mapId: 'rift_canyon', bonusText: '+30 Starting PWR', links: ['vespera_1', 'moon_2', 'corsair_1', 'chronos_2', 'chronos_hq'] },
    { id: 'chronos_2', name: 'Frozen Spire', planet: 'Eternity Disk', x: 62, y: 78, owner: 'chronos', mapId: 'glacial_spire', bonusText: '+10% Commander DMG', links: ['scrap_2', 'chronos_1'] },
    { id: 'chronos_hq', name: 'Astral Necropolis', planet: 'Eternity Disk', x: 86, y: 72, owner: 'chronos', isStronghold: true, mapId: 'glacial_spire', bonusText: 'System Dominion Core', links: ['chronos_1'] },
  ];
}

export function loadProfile(): PersistentProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistentProfile;
      if (parsed && Array.isArray(parsed.sectors) && parsed.paintSchemes) {
        return {
          ...parsed,
          honorGuard: parsed.honorGuard ?? ['cov_paladin'],
          paintSchemes: {
            covenant: parsed.paintSchemes.covenant ?? { ...PRESET_PAINT_SCHEMES[0] },
            void_choir: parsed.paintSchemes.void_choir ?? { ...PRESET_PAINT_SCHEMES[2] },
            scrap_horde: parsed.paintSchemes.scrap_horde ?? { ...PRESET_PAINT_SCHEMES[3] },
            chronos: parsed.paintSchemes.chronos ?? { ...PRESET_PAINT_SCHEMES[4] },
            seraphim: parsed.paintSchemes.seraphim ?? { ...PRESET_PAINT_SCHEMES[5] },
            corsairs: parsed.paintSchemes.corsairs ?? { ...PRESET_PAINT_SCHEMES[6] },
          },
        };
      }
    }
  } catch {
    // ignore corrupted storage
  }
  return {
    lang: typeof navigator !== 'undefined' && navigator.language.startsWith('it') ? 'it' : 'en',
    honour: 2,
    unlockedWargear: ['helm'],
    equippedWargear: ['helm'],
    honorGuard: ['cov_paladin'],
    paintSchemes: {
      covenant: { ...PRESET_PAINT_SCHEMES[0] },
      void_choir: { ...PRESET_PAINT_SCHEMES[2] },
      scrap_horde: { ...PRESET_PAINT_SCHEMES[3] },
      chronos: { ...PRESET_PAINT_SCHEMES[4] },
      seraphim: { ...PRESET_PAINT_SCHEMES[5] },
      corsairs: { ...PRESET_PAINT_SCHEMES[6] },
    },
    campaignFaction: 'covenant',
    campaignTurn: 1,
    sectors: createInitialSectors(),
    wins: 0,
    losses: 0,
    totalSyncKills: 0,
  };
}

export function saveProfile(profile: PersistentProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore quota errors
  }
}

export function advanceCampaignAiTurn(profile: PersistentProfile): void {
  profile.campaignTurn++;
  // AI border skirmish: occasionally flips a non-stronghold border sector between AI factions
  const nonStrongholds = profile.sectors.filter((s) => !s.isStronghold && s.owner !== profile.campaignFaction);
  if (nonStrongholds.length > 0) {
    const pick = nonStrongholds[profile.campaignTurn % nonStrongholds.length];
    const neighbors = pick.links
      .map((id) => profile.sectors.find((s) => s.id === id))
      .filter((s): s is PlanetSector => Boolean(s && s.owner !== profile.campaignFaction));
    if (neighbors.length > 0) {
      pick.owner = neighbors[0].owner;
    }
  }
}

export function getDailyChallengeConfig(): {
  dateStr: string;
  seed: number;
  mapId: string;
  playerFaction: FactionId;
  enemyFaction: FactionId;
} {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  let hash = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    hash ^= dateStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const seed = Math.abs(hash) % 99999;
  const factions: FactionId[] = ['covenant', 'void_choir', 'scrap_horde', 'chronos', 'seraphim', 'corsairs'];
  const pIdx = seed % factions.length;
  const eIdx = (pIdx + 1 + (seed % 4)) % factions.length;
  const map = BIOME_MAPS[seed % BIOME_MAPS.length];
  return {
    dateStr,
    seed,
    mapId: map.id,
    playerFaction: factions[pIdx],
    enemyFaction: factions[eIdx],
  };
}
