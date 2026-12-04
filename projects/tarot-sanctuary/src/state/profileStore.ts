import { ACHIEVEMENTS, TAROT_CARDS } from '../data/tarotDeck';
import { hashString, mulberry32, type DrawnCardEntry, type ReadingSynthesis } from '../data/oracleTools';

export interface SavedReading {
  id: string;
  createdAt: number;
  deckId: string;
  spreadId: string;
  spreadName: string;
  question: string;
  note: string;
  cards: { cardId: string; positionKey: string; positionLabel: string; reversed: boolean }[];
  synthesis: ReadingSynthesis;
}

export interface SanctuaryProfile {
  coins: number;
  xp: number;
  streak: number;
  lastVisitDate: string;
  activeDeckId: string;
  unlockedDecks: string[];
  unlockedSpreads: string[];
  drawnMajorIds: string[];
  oracleToolsUsed: string[];
  unlockedAchievements: string[];
  history: SavedReading[];
  muted: boolean;
}

const KEY = 'arcana_sanctuary_3d_profile_v1';

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function loadProfile(): SanctuaryProfile {
  const today = todayIso();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as SanctuaryProfile;
      if (p && Array.isArray(p.unlockedDecks)) {
        updateStreak(p, today);
        saveProfile(p);
        return p;
      }
    }
  } catch {
    // ignore corrupted storage
  }
  const fresh: SanctuaryProfile = {
    coins: 120,
    xp: 0,
    streak: 1,
    lastVisitDate: today,
    activeDeckId: 'rws',
    unlockedDecks: ['rws'],
    unlockedSpreads: ['single', 'three-card'],
    drawnMajorIds: [],
    oracleToolsUsed: [],
    unlockedAchievements: [],
    history: [],
    muted: false,
  };
  saveProfile(fresh);
  return fresh;
}

function updateStreak(p: SanctuaryProfile, today: string): void {
  if (p.lastVisitDate === today) return;
  const prev = new Date(`${p.lastVisitDate}T00:00:00Z`).getTime();
  const curr = new Date(`${today}T00:00:00Z`).getTime();
  const days = Math.round((curr - prev) / 86400000);
  if (days === 1) {
    p.streak += 1;
    p.coins += 20;
  } else if (days > 1) {
    p.streak = 1;
    p.coins += 10;
  }
  p.lastVisitDate = today;
  evaluateAchievements(p);
}

export function saveProfile(p: SanctuaryProfile): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // ignore quota
  }
}

export function getDailyCardForDate(dateIso = todayIso()): DrawnCardEntry {
  const rng = mulberry32(hashString(`daily-card:${dateIso}`));
  const idx = Math.floor(rng() * TAROT_CARDS.length);
  const reversed = rng() < 0.28;
  return {
    card: TAROT_CARDS[idx],
    positionKey: 'daily',
    positionLabel: 'Card of the Day',
    reversed,
  };
}

export function recordReading(
  p: SanctuaryProfile,
  reading: Omit<SavedReading, 'id' | 'createdAt'>,
): { saved: SavedReading; newAchievements: string[] } {
  const saved: SavedReading = {
    ...reading,
    id: `read-${Date.now()}`,
    createdAt: Date.now(),
  };
  p.history.unshift(saved);
  if (p.history.length > 60) p.history.length = 60;
  p.coins += 15 + reading.cards.length * 4;
  p.xp += 15 + reading.cards.length * 5;

  for (const c of reading.cards) {
    if (c.cardId.startsWith('major-') && !p.drawnMajorIds.includes(c.cardId)) {
      p.drawnMajorIds.push(c.cardId);
    }
  }
  const newAchievements = evaluateAchievements(p);
  saveProfile(p);
  return { saved, newAchievements };
}

export function recordOracleToolUse(p: SanctuaryProfile, toolId: string): string[] {
  if (!p.oracleToolsUsed.includes(toolId)) {
    p.oracleToolsUsed.push(toolId);
    p.coins += 10;
    p.xp += 10;
  }
  const newly = evaluateAchievements(p);
  saveProfile(p);
  return newly;
}

export function evaluateAchievements(p: SanctuaryProfile): string[] {
  const newly: string[] = [];
  const check = (id: string, cond: boolean) => {
    if (!cond || p.unlockedAchievements.includes(id)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return;
    p.unlockedAchievements.push(id);
    p.coins += def.coinsReward;
    p.xp += def.xpReward;
    newly.push(def.name);
  };

  check('first-reading', p.history.length >= 1);
  check('ten-readings', p.history.length >= 10);
  check('fifty-readings', p.history.length >= 50);
  check('streak-3', p.streak >= 3);
  check('streak-7', p.streak >= 7);
  check('streak-30', p.streak >= 30);
  check('first-celtic', p.history.some((h) => h.spreadId === 'celtic-cross'));
  check('first-unlock', p.unlockedDecks.length > 1 || p.unlockedSpreads.length > 2);
  check('major-collector', p.drawnMajorIds.length >= 22);
  check('fortune-explorer', p.oracleToolsUsed.length >= 5);

  return newly;
}
