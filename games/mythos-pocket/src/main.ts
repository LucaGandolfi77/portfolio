import './styles/main.css';
import { createInitialProfile, type PlayerProfile } from './core/collection.ts';
import { detectInitialLocale, setLocale } from './i18n/index.ts';
import { nativeBridge } from './platform/native-bridge.ts';
import { Board3DBackground } from './render/board-3d.ts';
import { PackCeremonyController } from './render/pack-ceremony.ts';
import { SceneManager } from './render/scene-manager.ts';
import type { ActiveMatchContext, AppContext, TabId } from './ui/app-context.ts';
import { resetBattleRewardFlag } from './ui/battle-hud.ts';
import { openCardInspectorModal } from './ui/card-inspector.ts';
import { renderAppShell } from './ui/shell.ts';

async function bootstrap(): Promise<void> {
  setLocale(detectInitialLocale());

  const sceneEl = document.getElementById('scene')!;
  const appEl = document.getElementById('app')!;

  const profile = await nativeBridge.loadJson<PlayerProfile>(
    'profile_v1',
    createInitialProfile()
  );

  const sceneManager = new SceneManager(sceneEl);
  const packCeremony = new PackCeremonyController(sceneManager);
  const board3D = new Board3DBackground(sceneManager);

  const ctx: AppContext = {
    profile,
    activeTab: 'packs',
    sceneManager,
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
}

bootstrap();
