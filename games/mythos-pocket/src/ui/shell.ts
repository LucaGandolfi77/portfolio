import { getLocale, setLocale, t } from '../i18n/index.ts';
import { synthSfx } from '../audio/synth-sfx.ts';
import type { AppContext, TabId } from './app-context.ts';
import { renderPackScreen, resetPackScreenState } from './pack-screen.ts';
import { renderBinderScreen } from './card-inspector.ts';
import { renderDeckBuilderScreen } from './deck-builder.ts';
import { renderBattleScreen } from './battle-hud.ts';
import { renderPantheonScreen } from './pantheon-screen.ts';
import { openKeeperTutorial } from './keeper.ts';

const TABS: { id: TabId; icon: string; key: string }[] = [
  { id: 'packs', icon: '📦', key: 'tabs.packs' },
  { id: 'binder', icon: '📖', key: 'tabs.binder' },
  { id: 'decks', icon: '🃏', key: 'tabs.decks' },
  { id: 'battle', icon: '⚔️', key: 'tabs.battle' },
  { id: 'pantheon', icon: '🏛️', key: 'tabs.pantheon' },
];

export function renderAppShell(root: HTMLElement, ctx: AppContext): void {
  const lang = getLocale();

  root.innerHTML = `
    <header class="topbar">
      <div class="brand">
        <span class="brand-mark" aria-hidden="true">◉</span>
        <div>
          <span class="brand-title">${t('app.title')}</span>
          <span class="brand-sub">${t('app.subtitle')}</span>
        </div>
      </div>
      <div class="hud-pills">
        <span class="pill">✨ ${ctx.profile.stardust}</span>
        <span class="pill">💎 ${ctx.profile.seals}</span>
        <button class="icon-btn" id="soundToggleBtn" aria-label="${t('app.soundAria')}">${synthSfx.isMuted() ? '🔇' : '🔊'}</button>
        <button class="icon-btn" id="langToggleBtn" aria-label="${t('app.langAria')}">${lang.toUpperCase()}</button>
        <button class="icon-btn" id="helpBtn" aria-label="${t('app.keeperAria')}">?</button>
      </div>
    </header>

    <main id="screenBody" class="screen-body"></main>

    <nav class="bottom-nav">
      ${TABS.map(
        (tab) => `
        <button class="nav-btn ${ctx.activeTab === tab.id ? 'active' : ''}" data-tab="${tab.id}">
          <span style="font-size:1.15rem">${tab.icon}</span>
          <span>${t(tab.key)}</span>
        </button>`
      ).join('')}
    </nav>
  `;

  root.querySelector('#soundToggleBtn')?.addEventListener('click', () => {
    synthSfx.setMuted(!synthSfx.isMuted());
    renderAppShell(root, ctx);
  });

  root.querySelector('#langToggleBtn')?.addEventListener('click', () => {
    setLocale(getLocale() === 'en' ? 'it' : 'en');
    renderAppShell(root, ctx);
  });

  root.querySelector('#helpBtn')?.addEventListener('click', () => {
    openKeeperTutorial(ctx, true);
  });

  root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.switchTab(btn.dataset.tab as TabId);
    });
  });

  const body = root.querySelector<HTMLElement>('#screenBody')!;
  ctx.sceneManager.setMode(ctx.activeTab === 'battle' && ctx.match ? 'battle' : ctx.activeTab === 'battle' ? 'packs' : ctx.activeTab);
  ctx.sanctum.setVisible(!(ctx.activeTab === 'battle' && ctx.match));
  if (ctx.activeTab !== 'packs') {
    ctx.packCeremony.clearObjects();
  }
  if (ctx.activeTab !== 'battle') {
    ctx.board3D.setVisible(false);
  }

  switch (ctx.activeTab) {
    case 'packs':
      resetPackScreenState(ctx);
      renderPackScreen(body, ctx);
      break;
    case 'binder':
      renderBinderScreen(body, ctx);
      break;
    case 'decks':
      renderDeckBuilderScreen(body, ctx);
      break;
    case 'battle':
      renderBattleScreen(body, ctx);
      break;
    case 'pantheon':
      renderPantheonScreen(body, ctx);
      break;
  }
}
