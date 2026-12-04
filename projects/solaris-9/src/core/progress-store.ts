import { LENTICULAR_CARDS } from '../data/lore-cards';
import type { PlatformBridge } from '../platform/native-bridge';

export interface SavedTicket {
  id: string;
  guestName: string;
  seatId: string;
  emblem: 'bramble-7' | 'pip' | 'sentinel-0';
  createdAt: string;
}

export interface SolarisProgressState {
  version: 1;
  scannedFloraIds: string[];
  unlockedCardIds: string[];
  watchedTrailer: boolean;
  showcaseMode: boolean;
  audioMuted: boolean;
  selectedSeat: { row: number; col: number };
  savedTickets: SavedTicket[];
}

export const PROGRESS_STORAGE_KEY = 'solaris9_progress_v1';

export function createInitialProgress(): SolarisProgressState {
  return {
    version: 1,
    scannedFloraIds: [],
    unlockedCardIds: LENTICULAR_CARDS.filter((c) => c.unlockedByDefault).map((c) => c.id),
    watchedTrailer: false,
    showcaseMode: false,
    audioMuted: false,
    selectedSeat: { row: 4, col: 5 }, // Row E, Seat 6 (Sweet Spot)
    savedTickets: [],
  };
}

export class ProgressStore {
  private state: SolarisProgressState = createInitialProgress();
  private readonly listeners = new Set<(s: SolarisProgressState) => void>();
  private readonly bridge: PlatformBridge;

  constructor(bridge: PlatformBridge) {
    this.bridge = bridge;
  }

  getState(): SolarisProgressState {
    return this.state;
  }

  subscribe(cb: (s: SolarisProgressState) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private emit(): void {
    void this.bridge.saveJson(PROGRESS_STORAGE_KEY, this.state);
    for (const cb of this.listeners) cb(this.state);
  }

  async load(): Promise<SolarisProgressState> {
    const raw = await this.bridge.loadJson<Partial<SolarisProgressState>>(PROGRESS_STORAGE_KEY, {});
    const base = createInitialProgress();
    const mergedCards = new Set([...base.unlockedCardIds, ...(raw.unlockedCardIds ?? [])]);
    this.state = {
      ...base,
      ...raw,
      version: 1,
      scannedFloraIds: Array.isArray(raw.scannedFloraIds) ? [...new Set(raw.scannedFloraIds)] : [],
      unlockedCardIds: [...mergedCards],
      savedTickets: Array.isArray(raw.savedTickets) ? raw.savedTickets.slice(0, 12) : [],
    };
    return this.state;
  }

  isCardUnlocked(cardId: string): boolean {
    if (this.state.showcaseMode) return true;
    return this.state.unlockedCardIds.includes(cardId);
  }

  recordFloraScan(floraId: string, unlocksCardId?: string): boolean {
    let newlyUnlocked = false;
    if (!this.state.scannedFloraIds.includes(floraId)) {
      this.state.scannedFloraIds = [...this.state.scannedFloraIds, floraId];
    }
    if (unlocksCardId && !this.state.unlockedCardIds.includes(unlocksCardId)) {
      this.state.unlockedCardIds = [...this.state.unlockedCardIds, unlocksCardId];
      newlyUnlocked = true;
    }
    this.emit();
    return newlyUnlocked;
  }

  markTrailerWatched(): void {
    if (this.state.watchedTrailer) return;
    this.state.watchedTrailer = true;
    // Completing the trailer also unlocks card-16 if not yet unlocked
    if (!this.state.unlockedCardIds.includes('card-16')) {
      this.state.unlockedCardIds = [...this.state.unlockedCardIds, 'card-16'];
    }
    this.emit();
  }

  setShowcaseMode(enabled: boolean): void {
    this.state.showcaseMode = enabled;
    this.emit();
  }

  setAudioMuted(muted: boolean): void {
    this.state.audioMuted = muted;
    this.emit();
  }

  setSelectedSeat(row: number, col: number): void {
    this.state.selectedSeat = { row, col };
    this.emit();
  }

  saveTicket(ticket: Omit<SavedTicket, 'id' | 'createdAt'>): SavedTicket {
    const entry: SavedTicket = {
      ...ticket,
      id: `tkt-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    this.state.savedTickets = [entry, ...this.state.savedTickets].slice(0, 8);
    this.emit();
    return entry;
  }

  reset(): void {
    this.state = createInitialProgress();
    this.emit();
  }
}
