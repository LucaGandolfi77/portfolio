import { AircraftId, EraFilter, GameModeId, LoadoutId, MapId, MapSizeId, PlayerSaveData, UpgradeLevels, WeatherId } from '../types/game';

const STORAGE_KEY = 'aerostrike_pwa_save_v2';

const DEFAULT_SAVE: PlayerSaveData = {
  credits: 450,
  xp: 0,
  matchesPlayed: 0,
  totalKills: 0,
  totalWins: 0,
  bestSurvivalWave: 0,
  bestArcadeScore: 0,
  bestSoloTimes: {},
  autoLevel: true,
  invertPitch: false,
  muted: false,
  dayNightCycle: true,
  selectedAircraft: 'f22_raptor',
  selectedLoadout: 'balanced',
  selectedMap: 'italy',
  selectedMapSize: 'standard',
  selectedMode: 'tdm',
  selectedWeather: 'clear',
  squadSize: 6,
  eraFilter: 'mixed',
  upgrades: {
    armor: 1,
    engine: 1,
    cannon: 1,
    seeker: 1
  },
  landings: 0,
  campaign: {
    completed: [],
    bestScores: {}
  },
  daily: {
    lastPlayed: null,
    bestScore: 0,
    bestDate: null,
    streak: 0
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
        },
        campaign: {
          completed: [...(parsed.campaign?.completed ?? [])],
          bestScores: { ...(parsed.campaign?.bestScores ?? {}) }
        },
        daily: {
          ...DEFAULT_SAVE.daily,
          ...(parsed.daily ?? {})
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

  public setSelectedLoadout(id: LoadoutId): void {
    this.data.selectedLoadout = id;
    this.save();
  }

  public setSelectedMap(id: MapId): void {
    this.data.selectedMap = id;
    this.save();
  }

  public setSelectedMapSize(size: MapSizeId): void {
    this.data.selectedMapSize = size;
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

  public setSelectedWeather(id: WeatherId): void {
    this.data.selectedWeather = id;
    this.save();
  }

  public addCreditsXp(credits: number, xp: number): void {
    this.data.credits += Math.round(credits);
    this.data.xp += Math.round(xp);
    this.save();
  }

  public completeCampaignMission(
    id: string,
    score: number,
    rewardCredits: number,
    rewardXp: number
  ): { firstClear: boolean; rewardCredits: number; rewardXp: number } {
    const firstClear = !this.data.campaign.completed.includes(id);
    if (firstClear) this.data.campaign.completed.push(id);
    this.data.campaign.bestScores[id] = Math.max(this.data.campaign.bestScores[id] ?? 0, score);
    const credits = firstClear ? rewardCredits : Math.round(rewardCredits * 0.25);
    const xp = firstClear ? rewardXp : Math.round(rewardXp * 0.25);
    this.data.credits += credits;
    this.data.xp += xp;
    this.save();
    return { firstClear, rewardCredits: credits, rewardXp: xp };
  }

  public recordDailyResult(
    dateKey: string,
    score: number,
    won: boolean,
    rewardCredits: number,
    rewardXp: number
  ): { isNewBest: boolean; streak: number; rewardCredits: number; rewardXp: number } {
    const previous = this.data.daily;
    const isNewBest = won && score > previous.bestScore;
    if (isNewBest) {
      previous.bestScore = score;
      previous.bestDate = dateKey;
    }
    const yesterday = new Date(`${dateKey}T12:00:00`);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayKey = yesterday.toISOString().slice(0, 10);
    if (won && previous.lastPlayed === yesterdayKey) previous.streak += 1;
    else if (won) previous.streak = 1;
    else if (previous.lastPlayed !== dateKey) previous.streak = 0;
    previous.lastPlayed = dateKey;

    const credits = Math.round(rewardCredits * (isNewBest ? 1.5 : 1));
    const xp = Math.round(rewardXp * (isNewBest ? 1.5 : 1));
    this.data.credits += credits;
    this.data.xp += xp;
    this.save();
    return { isNewBest, streak: previous.streak, rewardCredits: credits, rewardXp: xp };
  }

  public recordLanding(): void {
    this.data.landings += 1;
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

  public setOption(key: 'autoLevel' | 'invertPitch' | 'muted' | 'dayNightCycle', value: boolean): void {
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

  public recordArcadeScore(score: number): { best: number; isNewBest: boolean } {
    const isNewBest = score > this.data.bestArcadeScore;
    if (isNewBest) {
      this.data.bestArcadeScore = score;
    }
    this.save();
    return { best: this.data.bestArcadeScore, isNewBest };
  }

  public getPilotRank(): number {
    return Math.floor(Math.sqrt(this.data.xp / 180)) + 1;
  }
}
