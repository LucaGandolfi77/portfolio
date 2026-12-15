import { AircraftId, CampaignProgress, GameModeId, LoadoutId, MapId, WeatherId } from '../types/game';

export type CampaignObjective = 'kills' | 'score' | 'wave' | 'rings' | 'sam';

export interface CampaignMission {
  id: string;
  index: number;
  mapId: MapId;
  mode: GameModeId;
  weather: WeatherId;
  title: string;
  brief: string;
  objective: CampaignObjective;
  target: number;
  timeLimit: number;
  rewardCredits: number;
  rewardXp: number;
  special?: boolean;
  requiredAircraft?: AircraftId;
  requiredLoadout?: LoadoutId;
}

export interface DailySortieConfig {
  dateKey: string;
  mapId: MapId;
  mode: GameModeId;
  weather: WeatherId;
  title: string;
}

const REAL_MAPS: MapId[] = ['italy', 'europe', 'africa', 'world'];

const MISSION_BLUEPRINTS: Array<{
  mapId: MapId;
  mode: GameModeId;
  weather: WeatherId;
  title: string;
  brief: string;
  objective: CampaignObjective;
  target: number;
  timeLimit: number;
}> = [
  {
    mapId: 'italy', mode: 'tdm', weather: 'clear',
    title: 'VENICE INTERCEPT',
    brief: 'Bandits are pressing the Adriatic coast. Clear the lagoon before they reach the mainland.',
    objective: 'kills', target: 5, timeLimit: 240
  },
  {
    mapId: 'italy', mode: 'air_superiority', weather: 'sunset',
    title: 'ALPINE SHIELD',
    brief: 'Hold the three Alpine beacons until the relief column crosses the Po Valley.',
    objective: 'score', target: 500, timeLimit: 300
  },
  {
    mapId: 'italy', mode: 'survival', weather: 'storm',
    title: 'ETNA RESCUE',
    brief: 'Ash and rain have closed the rescue corridor. Survive the waves and keep the route open.',
    objective: 'wave', target: 2, timeLimit: 999
  },
  {
    mapId: 'italy', mode: 'solo_run', weather: 'fog',
    title: 'THE BOOT RUN',
    brief: 'A high-speed tour from the Alps to Sicily through the historic landmarks.',
    objective: 'rings', target: 1, timeLimit: 999
  },
  {
    mapId: 'europe', mode: 'tdm', weather: 'sunset',
    title: 'CHANNEL PATROL',
    brief: 'The Channel is a shooting gallery. Keep the shipping lane open.',
    objective: 'kills', target: 6, timeLimit: 240
  },
  {
    mapId: 'europe', mode: 'air_superiority', weather: 'storm',
    title: 'RHINE CROSSING',
    brief: 'Capture the Rhine corridor while a front rolls in from the Atlantic.',
    objective: 'score', target: 650, timeLimit: 300
  },
  {
    mapId: 'europe', mode: 'survival', weather: 'snow',
    title: 'WHITEOUT OVER THE ALPS',
    brief: 'A blizzard has pinned the squadron. Hold the mountain pass against successive waves.',
    objective: 'wave', target: 3, timeLimit: 999
  },
  {
    mapId: 'europe', mode: 'solo_run', weather: 'fog',
    title: 'GRAND EUROPEAN TOUR',
    brief: 'Fly the landmark circuit from London to Athens in a single sortie.',
    objective: 'rings', target: 1, timeLimit: 999
  },
  {
    mapId: 'africa', mode: 'tdm', weather: 'clear',
    title: 'NILE INTERCEPT',
    brief: 'Raiders are using the Nile valley as a highway. Intercept them over the delta.',
    objective: 'kills', target: 7, timeLimit: 240
  },
  {
    mapId: 'africa', mode: 'air_superiority', weather: 'sandstorm',
    title: 'SAHARA SWEEP',
    brief: 'A dust front hides the enemy. Hold the desert beacons with degraded sensors.',
    objective: 'score', target: 800, timeLimit: 300
  },
  {
    mapId: 'africa', mode: 'survival', weather: 'storm',
    title: 'CAPE STORM',
    brief: 'The Cape is under attack. Keep the southern airbase open through the storm.',
    objective: 'wave', target: 3, timeLimit: 999
  },
  {
    mapId: 'africa', mode: 'solo_run', weather: 'sunset',
    title: 'DARK CONTINENT RUN',
    brief: 'A sunset tour from the Atlas to Kilimanjaro and the Cape.',
    objective: 'rings', target: 1, timeLimit: 999
  },
  {
    mapId: 'world', mode: 'tdm', weather: 'clear',
    title: 'ATLANTIC GUARD',
    brief: 'Protect the Atlantic crossing. The world is watching this corridor.',
    objective: 'kills', target: 8, timeLimit: 240
  },
  {
    mapId: 'world', mode: 'air_superiority', weather: 'storm',
    title: 'PACIFIC REACH',
    brief: 'Project power across the Pacific while a storm front tears at the fleet.',
    objective: 'score', target: 900, timeLimit: 300
  },
  {
    mapId: 'world', mode: 'survival', weather: 'snow',
    title: 'HIMALAYAN WHITEOUT',
    brief: 'A rescue convoy is trapped below Everest. Hold the corridor in a whiteout.',
    objective: 'wave', target: 4, timeLimit: 999
  },
  {
    mapId: 'world', mode: 'solo_run', weather: 'sunset',
    title: 'AROUND THE WORLD',
    brief: 'The final tour: every continent, every landmark, one continuous flight.',
    objective: 'rings', target: 1, timeLimit: 999
  }
];

export const CAMPAIGN_MISSIONS: CampaignMission[] = MISSION_BLUEPRINTS.map((m, index) => ({
  ...m,
  id: `tour-${String(index + 1).padStart(2, '0')}`,
  index,
  rewardCredits: 260 + index * 35,
  rewardXp: 260 + index * 40
}));

export const SPECIAL_MISSIONS: CampaignMission[] = [
  {
    id: 'special-f35b-sead',
    index: 0,
    mapId: 'italy',
    mode: 'tdm',
    weather: 'storm',
    title: 'SEAD UMBRELLA',
    brief: 'F-35B Lightning II: destroy all three SAM sites hidden around the Italian cities while the storm degrades their radar.',
    objective: 'sam',
    target: 3,
    timeLimit: 240,
    rewardCredits: 650,
    rewardXp: 700,
    special: true,
    requiredAircraft: 'f35b_lightning',
    requiredLoadout: 'strike'
  },
  {
    id: 'special-f14-fleet',
    index: 1,
    mapId: 'europe',
    mode: 'tdm',
    weather: 'sunset',
    title: 'FLEET SHIELD',
    brief: 'F-14D Super Tomcat: long-range fleet defense. Use Phoenix-range locks and the Interceptor loadout to clear six hostiles.',
    objective: 'kills',
    target: 6,
    timeLimit: 240,
    rewardCredits: 700,
    rewardXp: 750,
    special: true,
    requiredAircraft: 'f14_tomcat',
    requiredLoadout: 'interceptor'
  },
  {
    id: 'special-a10-thunder',
    index: 2,
    mapId: 'africa',
    mode: 'tdm',
    weather: 'sandstorm',
    title: 'IRON THUNDER',
    brief: 'A-10C Thunderbolt II: gun-run through the sandstorm. The Gunner loadout turns the GAU-8 into a sledgehammer.',
    objective: 'kills',
    target: 8,
    timeLimit: 240,
    rewardCredits: 750,
    rewardXp: 800,
    special: true,
    requiredAircraft: 'a10_thunderbolt',
    requiredLoadout: 'gunner'
  },
  {
    id: 'special-b2-hammer',
    index: 3,
    mapId: 'world',
    mode: 'tdm',
    weather: 'fog',
    title: 'MIDNIGHT HAMMER',
    brief: 'B-2A Spirit: slip through the fog and destroy three SAM sites before they can light up the stealth bomber.',
    objective: 'sam',
    target: 3,
    timeLimit: 240,
    rewardCredits: 800,
    rewardXp: 850,
    special: true,
    requiredAircraft: 'b2_spirit',
    requiredLoadout: 'strike'
  },
  {
    id: 'special-v22-rescue',
    index: 4,
    mapId: 'arctic_fjords',
    mode: 'solo_run',
    weather: 'snow',
    title: 'NIGHT RESCUE',
    brief: 'V-22B Osprey: fly the snowy Arctic rescue route through every glowing checkpoint.',
    objective: 'rings',
    target: 1,
    timeLimit: 999,
    rewardCredits: 700,
    rewardXp: 750,
    special: true,
    requiredAircraft: 'v22_osprey',
    requiredLoadout: 'balanced'
  },
  {
    id: 'special-bf109-britain',
    index: 5,
    mapId: 'europe',
    mode: 'tdm',
    weather: 'sunset',
    title: 'BATTLE OF BRITAIN',
    brief: 'Bf 109 G-6: an old-school energy duel over Europe at sunset. Shoot down five hostiles without modern missiles.',
    objective: 'kills',
    target: 5,
    timeLimit: 240,
    rewardCredits: 750,
    rewardXp: 800,
    special: true,
    requiredAircraft: 'bf109_gustav',
    requiredLoadout: 'balanced'
  },
  {
    id: 'special-su57-vector',
    index: 6,
    mapId: 'europe',
    mode: 'tdm',
    weather: 'storm',
    title: 'VECTOR STORM',
    brief: 'Su-57 Felon: super-maneuverable air superiority in a storm. Clear seven hostiles with the Interceptor loadout.',
    objective: 'kills',
    target: 7,
    timeLimit: 240,
    rewardCredits: 850,
    rewardXp: 900,
    special: true,
    requiredAircraft: 'su57_felon',
    requiredLoadout: 'interceptor'
  },
  {
    id: 'special-f117-silence',
    index: 7,
    mapId: 'italy',
    mode: 'tdm',
    weather: 'fog',
    title: 'NIGHTHAWK SILENCE',
    brief: 'F-117A Nighthawk: slip through the fog and destroy three SAM sites while enemy radar struggles to see you.',
    objective: 'sam',
    target: 3,
    timeLimit: 240,
    rewardCredits: 850,
    rewardXp: 900,
    special: true,
    requiredAircraft: 'f117_nighthawk',
    requiredLoadout: 'strike'
  },
  {
    id: 'special-mq25-shadow',
    index: 8,
    mapId: 'japan_pacific',
    mode: 'air_superiority',
    weather: 'clear',
    title: 'PACIFIC SHADOW',
    brief: 'MQ-25A Stingray: hold the three Pacific beacons to 400 points. A long-endurance tanker drone turns into a patient objective runner.',
    objective: 'score',
    target: 400,
    timeLimit: 300,
    rewardCredits: 800,
    rewardXp: 850,
    special: true,
    requiredAircraft: 'mq25_stingray',
    requiredLoadout: 'balanced'
  },
  {
    id: 'special-f4-linebacker',
    index: 9,
    mapId: 'italy',
    mode: 'tdm',
    weather: 'sunset',
    title: 'OPERATION LINEBACKER',
    brief: 'F-4E Phantom II: a classic twin-engine interceptor with a heavy missile load. Clear six hostiles at sunset.',
    objective: 'kills',
    target: 6,
    timeLimit: 240,
    rewardCredits: 900,
    rewardXp: 950,
    special: true,
    requiredAircraft: 'f4_phantom',
    requiredLoadout: 'interceptor'
  },
  {
    id: 'special-f15e-eagle-strike',
    index: 10,
    mapId: 'world',
    mode: 'tdm',
    weather: 'clear',
    title: 'EAGLE STRIKE',
    brief: 'F-15E Strike Eagle: heavy strike package. Destroy three SAM sites across the global theater with the Strike loadout.',
    objective: 'sam',
    target: 3,
    timeLimit: 240,
    rewardCredits: 900,
    rewardXp: 950,
    special: true,
    requiredAircraft: 'f15e_strike_eagle',
    requiredLoadout: 'strike'
  },
  {
    id: 'special-mi24-hind',
    index: 11,
    mapId: 'africa',
    mode: 'survival',
    weather: 'sandstorm',
    title: 'HIND SWEEP',
    brief: 'Mi-24V Hind-E: armored gunship in a sandstorm. Survive the first two waves with the Gunner loadout.',
    objective: 'wave',
    target: 2,
    timeLimit: 999,
    rewardCredits: 900,
    rewardXp: 950,
    special: true,
    requiredAircraft: 'mi24_hind',
    requiredLoadout: 'gunner'
  },
  {
    id: 'special-m346-master',
    index: 12,
    mapId: 'italy',
    mode: 'tdm',
    weather: 'clear',
    title: 'MASTER CLASS',
    brief: 'Leonardo M-346 Master: light attack trainer in clear skies. Clear five hostiles with the Interceptor loadout.',
    objective: 'kills',
    target: 5,
    timeLimit: 240,
    rewardCredits: 950,
    rewardXp: 1000,
    special: true,
    requiredAircraft: 'm346_master',
    requiredLoadout: 'interceptor'
  },
  {
    id: 'special-mb339-frecce',
    index: 13,
    mapId: 'italy',
    mode: 'solo_run',
    weather: 'clear',
    title: 'FRECCE TRICOLORI',
    brief: 'Leonardo MB-339A: fly the Italian landmark circuit in the classic Frecce Tricolori trainer.',
    objective: 'rings',
    target: 1,
    timeLimit: 999,
    rewardCredits: 950,
    rewardXp: 1000,
    special: true,
    requiredAircraft: 'mb339_frecce',
    requiredLoadout: 'balanced'
  },
  {
    id: 'special-aw129-mangusta',
    index: 14,
    mapId: 'africa',
    mode: 'tdm',
    weather: 'sunset',
    title: 'MANGUSTA HUNT',
    brief: 'Leonardo AW129 Mangusta: light attack helicopter at sunset. Use the Gunner loadout and clear five hostiles.',
    objective: 'kills',
    target: 5,
    timeLimit: 240,
    rewardCredits: 950,
    rewardXp: 1000,
    special: true,
    requiredAircraft: 'aw129_mangusta',
    requiredLoadout: 'gunner'
  },
  {
    id: 'special-aw101-merlin',
    index: 15,
    mapId: 'europe',
    mode: 'survival',
    weather: 'storm',
    title: 'MERLIN RESCUE',
    brief: 'Leonardo AW101 Merlin: medium-lift SAR helicopter in a storm. Survive two survival waves with the Strike loadout.',
    objective: 'wave',
    target: 2,
    timeLimit: 999,
    rewardCredits: 950,
    rewardXp: 1000,
    special: true,
    requiredAircraft: 'aw101_merlin',
    requiredLoadout: 'strike'
  },
  {
    id: 'special-helios-mars',
    index: 16,
    mapId: 'mars',
    mode: 'tdm',
    weather: 'clear',
    title: 'SOLARIS OVER MARS',
    brief: 'Helios VX-9 Solaris: ion-drive space superiority fighter over Olympus Mons. Clear seven hostiles with the Interceptor loadout.',
    objective: 'kills',
    target: 7,
    timeLimit: 240,
    rewardCredits: 1100,
    rewardXp: 1150,
    special: true,
    requiredAircraft: 'helios_vx9',
    requiredLoadout: 'interceptor'
  },
  {
    id: 'special-nyx-moon',
    index: 17,
    mapId: 'moon',
    mode: 'tdm',
    weather: 'clear',
    title: 'SPECTER ON THE MOON',
    brief: 'Nyx SR-7 Specter: stealth orbital strike craft on the lunar surface. Destroy three SAM sites with the Strike loadout.',
    objective: 'sam',
    target: 3,
    timeLimit: 240,
    rewardCredits: 1150,
    rewardXp: 1200,
    special: true,
    requiredAircraft: 'nyx_sr7',
    requiredLoadout: 'strike'
  },
  {
    id: 'special-atlas-belt',
    index: 18,
    mapId: 'asteroid_belt',
    mode: 'survival',
    weather: 'clear',
    title: 'LEVIATHAN BELT',
    brief: 'Atlas HK-4 Leviathan: heavy deep-space gunship in the asteroid belt. Survive two survival waves with the Gunner loadout.',
    objective: 'wave',
    target: 2,
    timeLimit: 999,
    rewardCredits: 1200,
    rewardXp: 1250,
    special: true,
    requiredAircraft: 'atlas_hk4',
    requiredLoadout: 'gunner'
  },
  {
    id: 'special-orion-mars',
    index: 19,
    mapId: 'mars',
    mode: 'tdm',
    weather: 'clear',
    title: 'ORION SCOUT RUN',
    brief: 'Orion C-7 Comet: light recon racer over Mars. Clear six hostiles with the Balanced loadout.',
    objective: 'kills',
    target: 6,
    timeLimit: 240,
    rewardCredits: 1250,
    rewardXp: 1300,
    special: true,
    requiredAircraft: 'orion_c7',
    requiredLoadout: 'balanced'
  },
  {
    id: 'special-valkyrie-moon',
    index: 20,
    mapId: 'moon',
    mode: 'survival',
    weather: 'clear',
    title: 'VALKYRIE LUNAR WATCH',
    brief: 'Valkyrie MK-II Aegis: twin-boom escort fighter on lunar patrol. Survive two survival waves with the Strike loadout.',
    objective: 'wave',
    target: 2,
    timeLimit: 999,
    rewardCredits: 1300,
    rewardXp: 1350,
    special: true,
    requiredAircraft: 'valkyrie_mk2',
    requiredLoadout: 'strike'
  },
  {
    id: 'special-nova-belt',
    index: 21,
    mapId: 'asteroid_belt',
    mode: 'solo_run',
    weather: 'clear',
    title: 'PULSAR RING RUN',
    brief: 'Nova R-1 Pulsar: ring-drive interceptor racing the asteroid belt checkpoints. Fly the full ring course with Balanced.',
    objective: 'rings',
    target: 1,
    timeLimit: 999,
    rewardCredits: 1350,
    rewardXp: 1400,
    special: true,
    requiredAircraft: 'nova_r1',
    requiredLoadout: 'balanced'
  },
  {
    id: 'special-tempest-mars',
    index: 22,
    mapId: 'mars',
    mode: 'tdm',
    weather: 'clear',
    title: 'REAVER RAIL STRIKE',
    brief: 'Tempest H-2 Reaver: heavy rail interceptor over Olympus. Destroy three SAM sites with the Interceptor loadout.',
    objective: 'sam',
    target: 3,
    timeLimit: 240,
    rewardCredits: 1400,
    rewardXp: 1450,
    special: true,
    requiredAircraft: 'tempest_h2',
    requiredLoadout: 'interceptor'
  },
  {
    id: 'special-kraken-belt',
    index: 23,
    mapId: 'asteroid_belt',
    mode: 'air_superiority',
    weather: 'clear',
    title: 'BASTION OF THE BELT',
    brief: 'Kraken DS-9 Bastion: orbital carrier holding the asteroid belt beacons. Hold the zones to 400 points with the Gunner loadout.',
    objective: 'score',
    target: 400,
    timeLimit: 300,
    rewardCredits: 1450,
    rewardXp: 1500,
    special: true,
    requiredAircraft: 'kraken_ds9',
    requiredLoadout: 'gunner'
  }
];

export function getCampaignMission(id: string): CampaignMission | undefined {
  return (
    CAMPAIGN_MISSIONS.find((m) => m.id === id) ??
    SPECIAL_MISSIONS.find((m) => m.id === id)
  );
}

export function isMissionUnlocked(mission: CampaignMission, progress: CampaignProgress): boolean {
  if (mission.special) return true;
  if (mission.index === 0) return true;
  const previous = CAMPAIGN_MISSIONS[mission.index - 1];
  return progress.completed.includes(previous.id);
}

export function getNextMission(progress: CampaignProgress): CampaignMission | undefined {
  return CAMPAIGN_MISSIONS.find((m) => !progress.completed.includes(m.id));
}

export function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function getDailySortie(date = new Date()): DailySortieConfig {
  const dateKey = localDateKey(date);
  const hash = hashString(`aerostrike-daily-${dateKey}`);
  const mapId = REAL_MAPS[hash % REAL_MAPS.length];
  const modes: GameModeId[] = ['tdm', 'air_superiority', 'survival', 'solo_run'];
  const weathers: WeatherId[] = ['clear', 'sunset', 'storm', 'sandstorm', 'snow', 'fog'];
  const mode = modes[Math.floor(hash / 7) % modes.length];
  const weather = weathers[Math.floor(hash / 53) % weathers.length];
  const mapName = mapId === 'world' ? 'WORLD' : mapId.toUpperCase();
  const modeName = mode.replace('_', ' ').toUpperCase();
  return {
    dateKey,
    mapId,
    mode,
    weather,
    title: `DAILY SORTIE — ${mapName} • ${modeName}`
  };
}
