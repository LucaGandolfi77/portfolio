import { keeperLine, RIVAL_LINES, type KeeperMoment } from '../data/voices.ts';
import type { AiPersonaId } from '../data/campaign.ts';
import { getLocale, t } from '../i18n/index.ts';
import type { AppContext, TabId } from './app-context.ts';
import { nativeBridge } from '../platform/native-bridge.ts';

const TUTORIAL_PAGES = [
  { title: 'keeper.tutorial1Title', body: 'keeper.tutorial1Body' },
  { title: 'keeper.tutorial2Title', body: 'keeper.tutorial2Body' },
  { title: 'keeper.tutorial3Title', body: 'keeper.tutorial3Body' },
];

export function keeperMomentForTab(tab: TabId, ctx: AppContext): KeeperMoment {
  switch (tab) {
    case 'packs':
      if (ctx.profile.packsAvailable <= 0) return 'noPacks';
      return (ctx.profile.packsOpened ?? 0) === 0 ? 'firstPack' : 'idlePacks';
    case 'binder':
      return Object.keys(ctx.profile.ownedCounts).length === 0 ? 'emptyBinder' : 'idleBinder';
    case 'decks':
      return 'idleDecks';
    case 'battle':
      return ctx.profile.clearedStages.length === 0 && ctx.profile.dailyCompletedDates.length === 0
        ? 'firstDuel'
        : 'idleBattle';
    case 'pantheon':
      return 'idlePantheon';
  }
}

export function keeperWhisper(moment: KeeperMoment, seed = 0): string {
  const lang = getLocale();
  const line = keeperLine(moment, seed);
  return `
    <div class="keeper-whisper">
      <span class="keeper-mark" aria-hidden="true">◉</span>
      <div>
        <div class="keeper-whisper-label">${t('keeper.whisper')}</div>
        <div class="keeper-whisper-line">${line[lang]}</div>
      </div>
    </div>
  `;
}

export function keeperPanel(moment: KeeperMoment, seed = 0): string {
  return `<div class="panel keeper-panel">${keeperWhisper(moment, seed)}</div>`;
}

export function rivalLine(
  persona: AiPersonaId,
  mood: 'intro' | 'playerWin' | 'playerLoss',
  seed = 0
): string {
  const lang = getLocale();
  const lines = RIVAL_LINES[persona][mood];
  const line = lines[Math.abs(Math.floor(seed)) % lines.length];
  return line[lang];
}

export function openKeeperTutorial(ctx: AppContext, force = false): void {
  if (ctx.profile.tutorialSeen && !force) return;

  let page = 0;
  const modal = document.createElement('div');
  modal.className = 'modal-overlay keeper-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', t('keeper.tutorialTitle'));

  const complete = () => {
    ctx.profile.tutorialSeen = true;
    ctx.saveProfile();
    modal.remove();
    ctx.rerender();
  };

  const render = () => {
    const current = TUTORIAL_PAGES[page];
    modal.innerHTML = `
      <div class="keeper-card">
        <div class="keeper-portrait" aria-hidden="true">
          <div class="keeper-owl">
            <span class="owl-ear left"></span>
            <span class="owl-ear right"></span>
            <span class="owl-face">
              <span class="owl-eye left"></span>
              <span class="owl-eye right"></span>
              <span class="owl-beak"></span>
            </span>
          </div>
        </div>
        <div class="keeper-copy">
          <div class="keeper-kicker">${t('app.keeper')} · ${t('keeper.pageOf', {
            n: page + 1,
            total: TUTORIAL_PAGES.length,
          })}</div>
          <h2>${t(current.title)}</h2>
          <p>${t(current.body)}</p>
          <div class="keeper-dots" aria-hidden="true">
            ${TUTORIAL_PAGES.map((_, i) => `<span class="${i === page ? 'active' : ''}"></span>`).join('')}
          </div>
        </div>
        <div class="keeper-actions">
          <button class="btn" id="keeperBack" ${page === 0 ? 'disabled' : ''}>${t('keeper.back')}</button>
          <button class="btn" id="keeperSkip">${t('keeper.skip')}</button>
          <button class="btn btn-primary" id="keeperNext">
            ${page === TUTORIAL_PAGES.length - 1 ? t('keeper.start') : t('keeper.next')}
          </button>
        </div>
      </div>
    `;

    modal.querySelector('#keeperBack')?.addEventListener('click', () => {
      page = Math.max(0, page - 1);
      render();
    });
    modal.querySelector('#keeperSkip')?.addEventListener('click', complete);
    modal.querySelector('#keeperNext')?.addEventListener('click', () => {
      nativeBridge.hapticImpact('light');
      if (page === TUTORIAL_PAGES.length - 1) {
        complete();
      } else {
        page += 1;
        render();
      }
    });
  };

  document.body.appendChild(modal);
  render();
}
