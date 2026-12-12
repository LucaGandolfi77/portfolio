import { AircraftId, EraFilter, GameModeId, MapId, PlayerSaveData, UpgradeLevels } from '../types/game';

const STORAGE_KEY = 'aerostrike_pwa_save_v2';

const DEFAULT_SAVE: PlayerSaveData = {
  credits: 450,
  xp: 0,
  matchesPlayed: 0,
  totalKills: 0,
  totalWins: 0,
  bestSurvivalWave: 0,
  bestSoloTimes: {},
  autoLevel: true,
  invertPitch: false,
  muted: false,
  selectedAircraft: 'f22_raptor',
  selectedMap: 'italy',
  selectedMode: 'tdm',
  squadSize: 6,
  eraFilter: 'mixed',
  upgrades: {
    armor: 1,
    engine: 1,
    cannon: 1,
    seeker: 1
  }
};

export const UPGRADE_MAX_LEVEL = 5;

export function getUpgradeCost(currentLevel: number): number {
  return currentLevel * 180;
}

export class ProgressionStore {
  private data: PlayerSaveData;

  constructor() {
    this.data = this.load();
  }

  private load(): PlayerSaveData {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem('aerostrike_pwa_save_v1');
      if (!raw) return structuredClone(DEFAULT_SAVE);
      const parsed = JSON.parse(raw) as Partial<PlayerSaveData>;
      return {
        ...structuredClone(DEFAULT_SAVE),
        ...parsed,
        bestSoloTimes: { ...(parsed.bestSoloTimes ?? {}) },
        upgrades: {
          ...DEFAULT_SAVE.upgrades,
          ...(parsed.upgrades ?? {})
        }
      };
    } catch {
      return structuredClone(DEFAULT_SAVE);
    }
  }

  public save(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore quota / private mode errors
    }
  }

  public get(): PlayerSaveData {
    return this.data;
  }

  public setSelectedAircraft(id: AircraftId): void {
    this.data.selectedAircraft = id;
    this.save();
  }

  public setSelectedMap(id: MapId): void {
    this.data.selectedMap = id;
    this.save();
  }

  public setSelectedMode(id: GameModeId): void {
    this.data.selectedMode = id;
    this.save();
  }

  public setSquadSize(size: 4 | 6 | 8): void {
    this.data.squadSize = size;
    this.save();
  }

  public setEraFilter(filter: EraFilter): void {
    this.data.eraFilter = filter;
    this.save();
  }

  public purchaseUpgrade(key: keyof UpgradeLevels): boolean {
    const cur = this.data.upgrades[key];
    if (cur >= UPGRADE_MAX_LEVEL) return false;
    const cost = getUpgradeCost(cur);
    if (this.data.credits < cost) return false;
    this.data.credits -= cost;
    this.data.upgrades[key] = cur + 1;
    this.save();
    return true;
  }

  public setOption(key: 'autoLevel' | 'invertPitch' | 'muted', value: boolean): void {
    this.data[key] = value;
    this.save();
  }

  public recordMatchResult(
    won: boolean,
    kills: number,
    assists: number,
    damage: number,
    survivalWave = 0
  ): { earnedCredits: number; earnedXp: number } {
    const earnedCredits = Math.round(
      140 + (won ? 180 : 50) + kills * 45 + assists * 20 + damage * 0.12 + survivalWave * 65
    );
    const earnedXp = Math.round(120 + (won ? 210 : 65) + kills * 60 + assists * 25 + survivalWave * 80);
    this.data.credits += earnedCredits;
    this.data.xp += earnedXp;
    this.data.matchesPlayed += 1;
    this.data.totalKills += kills;
    if (won) this.data.totalWins += 1;
    if (survivalWave > this.data.bestSurvivalWave) {
      this.data.bestSurvivalWave = survivalWave;
    }
    this.save();
    return { earnedCredits, earnedXp };
  }

  public recordSoloRun(mapId: MapId, timeSec: number, ringsPassed: number): {
    isNewBest: boolean;
    bestTime: number;
    earnedCredits: number;
    earnedXp: number;
  } {
    const prev = this.data.bestSoloTimes[mapId];
    const isNewBest = prev === undefined || timeSec < prev;
    if (isNewBest) this.data.bestSoloTimes[mapId] = Number(timeSec.toFixed(2));

    const earnedCredits = Math.round(160 + ringsPassed * 25 + (isNewBest ? 120 : 0));
    const earnedXp = Math.round(140 + ringsPassed * 20 + (isNewBest ? 100 : 0));
    this.data.credits += earnedCredits;
    this.data.xp += earnedXp;
    this.data.matchesPlayed += 1;
    this.save();
    return {
      isNewBest,
      bestTime: this.data.bestSoloTimes[mapId]!,
      earnedCredits,
      earnedXp
    };
  }

  public getPilotRank(): number {
    return Math.floor(Math.sqrt(this.data.xp / 180)) + 1;
  }
}
