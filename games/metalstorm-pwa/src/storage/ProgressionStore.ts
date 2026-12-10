import { PlayerSaveData, UpgradeLevels } from '../types/game';

const STORAGE_KEY = 'aerostrike_pwa_save_v1';

const DEFAULT_SAVE: PlayerSaveData = {
  credits: 300,
  xp: 0,
  matchesPlayed: 0,
  totalKills: 0,
  totalWins: 0,
  autoLevel: true,
  invertPitch: false,
  muted: false,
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
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_SAVE);
      const parsed = JSON.parse(raw) as Partial<PlayerSaveData>;
      return {
        ...structuredClone(DEFAULT_SAVE),
        ...parsed,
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

  public recordMatchResult(won: boolean, kills: number, assists: number, damage: number): {
    earnedCredits: number;
    earnedXp: number;
  } {
    const earnedCredits = Math.round(120 + (won ? 160 : 40) + kills * 45 + assists * 20 + damage * 0.12);
    const earnedXp = Math.round(100 + (won ? 200 : 60) + kills * 60 + assists * 25);
    this.data.credits += earnedCredits;
    this.data.xp += earnedXp;
    this.data.matchesPlayed += 1;
    this.data.totalKills += kills;
    if (won) this.data.totalWins += 1;
    this.save();
    return { earnedCredits, earnedXp };
  }

  public getPilotRank(): number {
    return Math.floor(Math.sqrt(this.data.xp / 180)) + 1;
  }
}
