import './styles/main.css';
import { createInitialProfile, type PlayerProfile } from './core/collection.ts';
import { ensureDailyMissions } from './core/missions.ts';
import { getDailyDateKey } from './core/rng.ts';
import { detectInitialLocale, setLocale } from './i18n/index.ts';
import { nativeBridge } from './platform/native-bridge.ts';
import { Board3DBackground } from './render/board-3d.ts';
import { PackCeremonyController } from './render/pack-ceremony.ts';
import { SceneManager } from './render/scene-manager.ts';
import { Sanctum } from './render/sanctum.ts';
import { preloadModels } from './render/assets.ts';
import type { ActiveMatchContext, AppContext, TabId } from './ui/app-context.ts';
import { resetBattleRewardFlag } from './ui/battle-hud.ts';
import { openCardInspectorModal } from './ui/card-inspector.ts';
import { openKeeperTutorial } from './ui/keeper.ts';
import { renderAppShell } from './ui/shell.ts';

async function bootstrap(): Promise<void> {
  setLocale(detectInitialLocale());

  const sceneEl = document.getElementById('scene')!;
  const appEl = document.getElementById('app')!;

  const profile = await nativeBridge.loadJson<PlayerProfile>(
    'profile_v1',
    createInitialProfile()
  );
  if (profile.tutorialSeen === undefined) profile.tutorialSeen = false;
  if (profile.packsOpened === undefined) profile.packsOpened = 0;
  ensureDailyMissions(profile, getDailyDateKey());

  appEl.innerHTML = `
    <div class="boot-screen">
      <div class="boot-owl" aria-hidden="true">◉</div>
      <div class="boot-title">The Keeper’s Cabinet</div>
      <div class="boot-sub">Lighting the candles…</div>
    </div>
  `;

  await preloadModels(['study', 'keeper_owl', 'packs', 'props', 'shrines', 'relics']);
  // The 92 relief card models live in four per-pantheon GLBs and are fetched
  // lazily on first use, so boot stays light and only the needed pantheon
  // (~0.9 MB) is loaded. Each card renderer upgrades its fallback in place.
  document.documentElement.dataset.cardsModel = 'on-demand';

  const sceneManager = new SceneManager(sceneEl);
  const sanctum = new Sanctum(sceneManager);
  const packCeremony = new PackCeremonyController(sceneManager, sanctum);
  const board3D = new Board3DBackground(sceneManager);
  sceneManager.setMode('packs');

  const ctx: AppContext = {
    profile,
    activeTab: 'packs',
    sceneManager,
    sanctum,
    packCeremony,
    board3D,
    match: null,
    saveProfile() {
      nativeBridge.saveJson('profile_v1', ctx.profile).catch(() => {});
    },
    rerender() {
      renderAppShell(appEl, ctx);
    },
    switchTab(tab: TabId) {
      ctx.activeTab = tab;
      renderAppShell(appEl, ctx);
    },
    startMatch(matchCtx: ActiveMatchContext) {
      resetBattleRewardFlag();
      ctx.match = matchCtx;
      ctx.activeTab = 'battle';
      nativeBridge.setKeepAwake(true).catch(() => {});
      renderAppShell(appEl, ctx);
    },
    openInspector(cardId: string) {
      openCardInspectorModal(cardId, ctx);
    },
  };

  renderAppShell(appEl, ctx);

  if (!profile.tutorialSeen) {
    window.setTimeout(() => openKeeperTutorial(ctx), 650);
  }
}

bootstrap();
