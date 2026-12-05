import { createBattleState } from '../core/battle-state.ts';
import { STARTER_DECK_IDS, validateDeck } from '../core/collection.ts';
import { CAMPAIGN_STAGES } from '../data/campaign.ts';
import { PANTHEONS } from '../data/pantheons.ts';
import { getLocale, t } from '../i18n/index.ts';
import type { AppContext } from './app-context.ts';
import { keeperPanel } from './keeper.ts';

export function renderPantheonScreen(container: HTMLElement, ctx: AppContext): void {
  const lang = getLocale();
  container.className = 'screen-body';

  const activeDeck = ctx.profile.decks[ctx.profile.activeDeckIndex];
  const deckValid = validateDeck(activeDeck, ctx.profile.ownedCounts).valid;
  const playerDeckIds = deckValid ? activeDeck : STARTER_DECK_IDS;

  container.innerHTML = `
    <div class="panel">
      <div style="font-weight:800;font-size:1rem;color:var(--gold)">${t('pantheon.title')}</div>
      <div style="font-size:0.76rem;color:var(--muted)">${t('pantheon.subtitle')}</div>
      <div style="font-size:0.72rem;color:var(--cyan);margin-top:4px">${t('pantheon.rewardPack')} · ${t('pantheon.rewardDust')}</div>
    </div>

    ${keeperPanel('idlePantheon')}

    ${CAMPAIGN_STAGES.map((stage) => {
      const pal = PANTHEONS[stage.pantheon];
      const cleared = ctx.profile.clearedStages.includes(stage.id);
      return `
        <div class="panel" style="display:flex;justify-content:space-between;align-items:center;border-color:${pal.primaryHex}66">
          <div>
            <div style="font-weight:800;font-size:0.9rem;color:${pal.accentHex}">
              ${pal.emblemGlyph} ${stage.name[lang]}
            </div>
            <div style="font-size:0.75rem;color:var(--muted)">
              ${stage.bossName[lang]} · ${pal.name[lang]}
            </div>
          </div>
          <button class="btn ${cleared ? '' : 'btn-primary'}" data-stage="${stage.id}">
            ${cleared ? `✓ ${t('pantheon.cleared')}` : t('pantheon.challenge')}
          </button>
        </div>
      `;
    }).join('')}
  `;

  container.querySelectorAll<HTMLButtonElement>('[data-stage]').forEach((b) => {
    b.addEventListener('click', () => {
      const stage = CAMPAIGN_STAGES.find((s) => s.id === b.dataset.stage);
      if (!stage) return;
      const state = createBattleState({
        playerDeckIds,
        aiDeckIds: stage.deckIds,
      });
      ctx.startMatch({
        mode: 'campaign',
        persona: stage.persona,
        stage,
        state,
      });
    });
  });
}
