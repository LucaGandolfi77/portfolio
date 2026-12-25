import type { PlayerProfile } from '../core/collection.ts';
import type { BattleState } from '../core/battle-state.ts';
import type { AiPersonaId, CampaignStage } from '../data/campaign.ts';
import type { SceneManager } from '../render/scene-manager.ts';
import type { Sanctum } from '../render/sanctum.ts';
import type { PackCeremonyController } from '../render/pack-ceremony.ts';
import type { Board3DBackground } from '../render/board-3d.ts';

export type TabId = 'packs' | 'binder' | 'decks' | 'battle' | 'pantheon';

export interface ActiveMatchContext {
  mode: 'quick' | 'campaign' | 'draft' | 'daily';
  persona: AiPersonaId;
  stage?: CampaignStage;
  dailyDate?: string;
  draftWins?: number;
  draftLosses?: number;
  draftDeckIds?: string[];
  playerDeckIds?: string[];
  state: BattleState;
}

export interface AppContext {
  profile: PlayerProfile;
  activeTab: TabId;
  sceneManager: SceneManager;
  sanctum: Sanctum;
  packCeremony: PackCeremonyController;
  board3D: Board3DBackground;
  match: ActiveMatchContext | null;
  saveProfile(): void;
  rerender(): void;
  switchTab(tab: TabId): void;
  startMatch(ctx: ActiveMatchContext): void;
  openInspector(cardId: string): void;
}
