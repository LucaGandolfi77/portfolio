import type { FactionId } from '../data/factions.ts';
import { CARD_BY_ID, getCardsForFaction } from '../data/units.ts';
import { getLocale, t } from '../i18n/index.ts';

export function renderArmoryDeck(
  container: HTMLElement,
  faction: FactionId,
  deckIds: string[],
  inspectedCardId: string,
  onChangeFaction: (f: FactionId) => void,
  onToggleCard: (cardId: string) => void,
  onInspectCard: (cardId: string) => void,
): void {
  const dict = t();
  const lang = getLocale();
  const cards = getCardsForFaction(faction);
  const inspected = CARD_BY_ID[inspectedCardId] ?? cards[0];

  container.innerHTML = `
    <div class="panel-card">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">${dict.armory.title}</h2>
          <p class="panel-sub">${dict.armory.subtitle}</p>
        </div>
        <div class="medal-pill">${dict.armory.deckCount}: ${deckIds.length}/8</div>
      </div>

      <div class="segmented-row">
        <button class="seg-btn ${faction === 'coalition' ? 'active' : ''}" data-armory-faction="coalition">
          ⚙ ${dict.factions.coalition.short}
        </button>
        <button class="seg-btn ${faction === 'martians' ? 'active' : ''}" data-armory-faction="martians">
          🜂 ${dict.factions.martians.short}
        </button>
      </div>

      <div class="inspect-banner">
        <div>
          <div class="armory-hint-line">⟳ ${dict.armory.turntableHint}</div>
          <strong>${lang === 'it' ? inspected.nameIt : inspected.nameEn}</strong>
          <p>${lang === 'it' ? inspected.descIt : inspected.descEn}</p>
          <div class="stat-chips">
            <span>${dict.armory.cost}: ${inspected.cost}</span>
            <span>${dict.armory.hp}: ${inspected.hp}</span>
            <span>${dict.armory.dps}: ${inspected.damage}</span>
            <span>${dict.armory.classLabel}: ${inspected.movement}</span>
          </div>
        </div>
      </div>

      <div class="armory-grid">
        ${cards
          .map((c) => {
            const inDeck = deckIds.includes(c.id);
            const isInspected = c.id === inspected.id;
            return `
            <div class="armory-card ${inDeck ? 'in-deck' : ''} ${isInspected ? 'is-inspected' : ''}" data-inspect="${c.id}">
              <div class="armory-card-top">
                <span class="cost-orb">${c.cost}</span>
                <button class="deck-toggle-btn" data-toggle="${c.id}" aria-label="Toggle deck">
                  ${inDeck ? '✓' : '+'}
                </button>
              </div>
              <div class="armory-card-name">${lang === 'it' ? c.nameIt : c.nameEn}</div>
              <div class="armory-card-meta">${c.movement} · ×${c.spawnCount}</div>
            </div>`;
          })
          .join('')}
      </div>
    </div>
  `;

  container.querySelectorAll<HTMLButtonElement>('[data-armory-faction]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onChangeFaction(btn.dataset.armoryFaction as FactionId);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-toggle]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (btn.dataset.toggle) onToggleCard(btn.dataset.toggle);
    });
  });

  container.querySelectorAll<HTMLElement>('[data-inspect]').forEach((cardEl) => {
    cardEl.addEventListener('click', () => {
      if (cardEl.dataset.inspect) onInspectCard(cardEl.dataset.inspect);
    });
  });
}
