import { CARDS, CARD_MAP } from '../data/cards.ts';
import { PANTHEON_LIST, type PantheonId } from '../data/pantheons.ts';
import { autoBuildDeck, validateDeck } from '../core/collection.ts';
import { getLocale, t } from '../i18n/index.ts';
import { getCardArtDataUrl } from '../render/card-art-gen.ts';
import type { AppContext } from './app-context.ts';
import { keeperPanel } from './keeper.ts';
import { exportDecklistPng } from './share-card.ts';

let selectedSlot = 0;
let filterPantheon: PantheonId | 'all' = 'all';

export function renderDeckBuilderScreen(container: HTMLElement, ctx: AppContext): void {
  const lang = getLocale();
  container.className = 'screen-body';

  const deck = ctx.profile.decks[selectedSlot];
  const validation = validateDeck(deck, ctx.profile.ownedCounts);

  // Cost curve counts for costs 1..6
  const curve = [1, 2, 3, 4, 5, 6].map((cost) =>
    deck.filter((id) => CARD_MAP[id]?.cost === cost).length
  );
  const maxCurve = Math.max(1, ...curve);

  const ownedCards = CARDS.filter((c) => {
    if ((ctx.profile.ownedCounts[c.id] ?? 0) < 1) return false;
    if (filterPantheon !== 'all' && c.pantheon !== filterPantheon) return false;
    return true;
  });

  container.innerHTML = `
    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <div style="font-weight:800;font-size:1rem;color:var(--gold)">${t('decks.title')}</div>
        <div class="pill" style="color:${validation.valid ? 'var(--success)' : 'var(--gold)'}">
          ${validation.valid ? t('decks.legal') : t('decks.illegal', { n: validation.missingCount })}
        </div>
      </div>

      <div class="chip-row">
        ${[0, 1, 2]
          .map(
            (idx) =>
              `<button class="chip ${selectedSlot === idx ? 'active' : ''}" data-slot="${idx}">
                ${t('decks.slot', { n: idx + 1 })} ${ctx.profile.activeDeckIndex === idx ? '★' : ''}
              </button>`
          )
          .join('')}
      </div>

      <div style="display:flex;align-items:flex-end;gap:6px;height:44px;margin-bottom:8px;padding:4px 8px;background:rgba(0,0,0,0.28);border-radius:8px">
        <span style="font-size:0.68rem;color:var(--muted);margin-right:4px">${t('decks.curve')}</span>
        ${curve
          .map(
            (cnt, idx) => `
          <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:2px">
            <div style="width:100%;height:${Math.max(4, Math.round((cnt / maxCurve) * 24))}px;background:var(--cyan);border-radius:3px"></div>
            <span style="font-size:0.62rem;color:var(--muted)">${idx + 1}⚡(${cnt})</span>
          </div>`
          )
          .join('')}
      </div>

      <div style="display:flex;flex-wrap:wrap;gap:6px">
        <button class="btn btn-primary" id="autoBuildBtn" style="flex:1">✨ ${t('decks.autoComplete')}</button>
        <button class="btn" id="setActiveBtn" ${!validation.valid ? 'disabled' : ''}>
          ${ctx.profile.activeDeckIndex === selectedSlot ? `★ ${t('decks.active')}` : t('decks.setActive')}
        </button>
        <button class="btn btn-cyan" id="shareDeckBtn" ${!validation.valid ? 'disabled' : ''}>📸</button>
        <button class="btn btn-danger" id="clearDeckBtn">${t('decks.clearDeck')}</button>
      </div>
    </div>

    ${keeperPanel(validation.valid ? 'idleDecks' : 'deckInvalid')}

    <div class="chip-row">
      <button class="chip ${filterPantheon === 'all' ? 'active' : ''}" data-dp="all">${t('binder.filterAll')}</button>
      ${PANTHEON_LIST.map(
        (p) =>
          `<button class="chip ${filterPantheon === p.id ? 'active' : ''}" data-dp="${p.id}">${p.emblemGlyph} ${p.name[lang]}</button>`
      ).join('')}
    </div>

    <div class="card-grid">
      ${ownedCards
        .map((card) => {
          const inDeck = deck.includes(card.id);
          return `
            <button class="card-tile rarity-${card.rarity}" data-toggle="${card.id}" style="${
              inDeck ? 'outline:2px solid var(--success);box-shadow:0 0 12px rgba(34,197,94,0.4)' : ''
            }">
              <span class="badge-cost">${card.cost}</span>
              <span class="badge-power">${card.power}</span>
              <img src="${getCardArtDataUrl(card)}" alt="${card.name[lang]}" />
              <div class="card-tile-meta">
                <div style="font-weight:700">${card.name[lang]}</div>
                <div style="color:${inDeck ? 'var(--success)' : 'var(--muted)'}">${inDeck ? `✓ ${t('decks.inDeck')}` : card.abilityText[lang].slice(0, 22)}</div>
              </div>
            </button>
          `;
        })
        .join('')}
    </div>
  `;

  container.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach((b) => {
    b.addEventListener('click', () => {
      selectedSlot = Number(b.dataset.slot);
      renderDeckBuilderScreen(container, ctx);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-dp]').forEach((b) => {
    b.addEventListener('click', () => {
      filterPantheon = b.dataset.dp as PantheonId | 'all';
      renderDeckBuilderScreen(container, ctx);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-toggle]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.toggle!;
      const cur = ctx.profile.decks[selectedSlot];
      const idx = cur.indexOf(id);
      if (idx >= 0) {
        cur.splice(idx, 1);
      } else if (cur.length < 12) {
        cur.push(id);
      }
      ctx.saveProfile();
      renderDeckBuilderScreen(container, ctx);
    });
  });

  container.querySelector('#autoBuildBtn')?.addEventListener('click', () => {
    ctx.profile.decks[selectedSlot] = autoBuildDeck(
      ctx.profile.ownedCounts,
      filterPantheon === 'all' ? undefined : filterPantheon,
      ctx.profile.decks[selectedSlot]
    );
    ctx.saveProfile();
    renderDeckBuilderScreen(container, ctx);
  });

  container.querySelector('#clearDeckBtn')?.addEventListener('click', () => {
    ctx.profile.decks[selectedSlot] = [];
    ctx.saveProfile();
    renderDeckBuilderScreen(container, ctx);
  });

  container.querySelector('#setActiveBtn')?.addEventListener('click', () => {
    if (validation.valid) {
      ctx.profile.activeDeckIndex = selectedSlot;
      ctx.saveProfile();
      renderDeckBuilderScreen(container, ctx);
    }
  });

  container.querySelector('#shareDeckBtn')?.addEventListener('click', () => {
    exportDecklistPng(deck, t('decks.slot', { n: selectedSlot + 1 })).catch(() => {});
  });
}
