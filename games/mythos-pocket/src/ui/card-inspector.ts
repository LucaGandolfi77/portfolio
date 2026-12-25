import { CARDS, CARD_MAP } from '../data/cards.ts';
import { CARD_CODEX } from '../data/codex.ts';
import { PANTHEON_LIST, PANTHEONS, type PantheonId } from '../data/pantheons.ts';
import { craftCard, unlockOrEquipFlair } from '../core/collection.ts';
import { CRAFT_COST, FLAIR_COST, type CardFlair } from '../core/pack-sim.ts';
import { getLocale, t } from '../i18n/index.ts';
import { nativeBridge } from '../platform/native-bridge.ts';
import { getCardArtDataUrl } from '../render/card-art-gen.ts';
import { createCard3D, type Card3DInstance } from '../render/card-3d.ts';
import type { AppContext } from './app-context.ts';
import { keeperMomentForTab, keeperPanel, keeperWhisper } from './keeper.ts';
import { exportPullShowcasePng } from './share-card.ts';

let pantheonFilter: PantheonId | 'all' = 'all';
let ownershipFilter: 'all' | 'owned' | 'missing' = 'all';

export function renderBinderScreen(container: HTMLElement, ctx: AppContext): void {
  const lang = getLocale();
  container.className = 'screen-body';

  const ownedUnique = CARDS.filter((c) => (ctx.profile.ownedCounts[c.id] ?? 0) > 0).length;
  const filtered = CARDS.filter((c) => {
    if (pantheonFilter !== 'all' && c.pantheon !== pantheonFilter) return false;
    const owned = (ctx.profile.ownedCounts[c.id] ?? 0) > 0;
    if (ownershipFilter === 'owned' && !owned) return false;
    if (ownershipFilter === 'missing' && owned) return false;
    return true;
  });

  container.innerHTML = `
    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <div style="font-weight:800;font-size:1rem;color:var(--gold)">${t('binder.title')}</div>
        <div class="pill">${t('binder.ownedCount', { owned: ownedUnique, total: CARDS.length })}</div>
      </div>

      <div class="chip-row">
        <button class="chip ${pantheonFilter === 'all' ? 'active' : ''}" data-pf="all">${t('binder.filterAll')}</button>
        ${PANTHEON_LIST.map(
          (p) =>
            `<button class="chip ${pantheonFilter === p.id ? 'active' : ''}" data-pf="${p.id}">${p.emblemGlyph} ${p.name[lang]}</button>`
        ).join('')}
      </div>

      <div class="chip-row" style="margin-bottom:0">
        ${(['all', 'owned', 'missing'] as const)
          .map(
            (of) =>
              `<button class="chip ${ownershipFilter === of ? 'active' : ''}" data-of="${of}">${t(
                `binder.filter${of.charAt(0).toUpperCase() + of.slice(1)}`
              )}</button>`
          )
          .join('')}
      </div>
    </div>

    ${keeperPanel(keeperMomentForTab('binder', ctx))}

    <div class="card-grid">
      ${filtered
        .map((card) => {
          const count = ctx.profile.ownedCounts[card.id] ?? 0;
          return `
            <button class="card-tile rarity-${card.rarity} ${count === 0 ? 'missing' : ''}" data-card="${card.id}">
              <span class="badge-cost">${card.cost}</span>
              <span class="badge-power">${card.power}</span>
              <img src="${getCardArtDataUrl(card)}" alt="${card.name[lang]}" />
              <div class="card-tile-meta">
                <div style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${card.name[lang]}</div>
                <div style="color:var(--muted)">${count > 0 ? `×${count}` : `✨ ${CRAFT_COST[card.rarity]}`}</div>
              </div>
            </button>
          `;
        })
        .join('')}
    </div>
  `;

  container.querySelectorAll<HTMLButtonElement>('[data-pf]').forEach((b) => {
    b.addEventListener('click', () => {
      pantheonFilter = b.dataset.pf as PantheonId | 'all';
      renderBinderScreen(container, ctx);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-of]').forEach((b) => {
    b.addEventListener('click', () => {
      ownershipFilter = b.dataset.of as 'all' | 'owned' | 'missing';
      renderBinderScreen(container, ctx);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-card]').forEach((b) => {
    b.addEventListener('click', () => {
      if (b.dataset.card) ctx.openInspector(b.dataset.card);
    });
  });
}

export function openCardInspectorModal(cardId: string, ctx: AppContext): void {
  const card = CARD_MAP[cardId];
  if (!card) return;
  const lang = getLocale();
  const codex = CARD_CODEX[cardId];
  const pal = PANTHEONS[card.pantheon];
  const ownedCount = ctx.profile.ownedCounts[cardId] ?? 0;
  const equippedFlair = ctx.profile.equippedFlair[cardId] ?? 'standard';
  const unlockedFlairs = ctx.profile.unlockedFlairs[cardId] ?? [];

  ctx.packCeremony.clearObjects();
  ctx.board3D.setVisible(false);
  const previousMode = ctx.sceneManager.getMode();
  ctx.sceneManager.setMode('card');

  const appEl = document.getElementById('app');
  appEl?.classList.add('inspecting');
  const modal = document.createElement('div');
  modal.className = 'modal-overlay card-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', `${card.name[lang]} - ${card.title[lang]}`);
  modal.dataset.cardSource = 'loading';
  modal.style.background =
    'linear-gradient(180deg, rgba(12, 8, 5, 0.08) 0%, rgba(12, 8, 5, 0.42) 56%, rgba(12, 8, 5, 0.94) 100%)';

  let closed = false;
  let card3d: Card3DInstance | null = null;
  const mountCard3D = (next: Card3DInstance) => {
    if (closed) {
      next.dispose();
      return;
    }
    if (card3d) {
      ctx.sceneManager.scene.remove(card3d.group);
      card3d.dispose();
    }
    card3d = next;
    card3d.group.position.set(0, 0.35, 0.9);
    card3d.group.scale.setScalar(1.05);
    ctx.sceneManager.scene.add(card3d.group);
    modal.dataset.cardSource = String(card3d.group.userData.source ?? 'unknown');
  };
  const spawnCard3D = (flair: CardFlair) => {
    let initial: Card3DInstance;
    initial = createCard3D(card, flair, (upgraded) => {
      if (closed || card3d !== initial) {
        upgraded.dispose();
        return;
      }
      mountCard3D(upgraded);
    });
    mountCard3D(initial);
  };
  spawnCard3D(equippedFlair);

  const unsubScene = ctx.sceneManager.subscribe({
    update(dt, elapsed) {
      card3d?.update(dt, elapsed);
    },
  });

  let stopGyro: (() => void) | null = null;
  let gyroEnabled = false;

  const renderModal = () => {
    const curFlair = ctx.profile.equippedFlair[cardId] ?? 'standard';
    const curUnlocked = ctx.profile.unlockedFlairs[cardId] ?? [];
    const curOwned = ctx.profile.ownedCounts[cardId] ?? 0;

    modal.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center">
        <button class="btn" id="gyroBtn">${gyroEnabled ? `🧭 ${t('binder.gyroActive')}` : `🧭 ${t('binder.gyroEnable')}`}</button>
        <button class="btn" id="closeModalBtn">✕ ${t('binder.close')}</button>
      </div>

      <div id="tiltPad" style="flex:1;touch-action:none"></div>

      <div class="panel" style="margin-bottom:0">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div>
            <div style="font-size:1.05rem;font-weight:800;color:${pal.accentHex}">${card.name[lang]} · ${card.title[lang]}</div>
            <div style="font-size:0.75rem;color:var(--muted)">${pal.name[lang]} · ${t(`binder.rarity.${card.rarity}`)} · ${card.cost}⚡ / ${card.power}⚔</div>
          </div>
          <div class="pill">${t('common.copies')}: ${curOwned}</div>
        </div>
        <p style="font-size:0.82rem;margin:6px 0">${card.abilityText[lang]}</p>
        ${
          codex
            ? `
          <div class="codex">
            <div class="codex-row">
              <span>${t('binder.domain')}</span>
              <strong>${codex.domain[lang]}</strong>
            </div>
            <div class="codex-row">
              <span>${t('binder.symbol')}</span>
              <strong>${codex.symbol[lang]}</strong>
            </div>
            <div class="codex-myth">
              <span>${t('binder.myth')}</span>
              <p>${codex.myth[lang]}</p>
            </div>
          </div>`
            : `<p style="font-size:0.72rem;color:var(--muted);margin:0 0 8px;font-style:italic">${card.lore[lang]}</p>`
        }
        <details class="glossary" id="cardGlossary" data-trigger="${card.trigger}">
          <summary>📖 ${t('glossary.title')}</summary>
          <div class="glossary-body">
            <div class="glossary-row">
              <strong>${t('glossary.triggerTitle')}: ${t(`glossary.triggers.${card.trigger}`)}</strong>
              <p>${t(`glossary.${card.trigger}`)}</p>
            </div>
            <div class="glossary-row">
              <strong>${t('battle.ambrosia')}</strong>
              <p>${t('glossary.ambrosia')}</p>
            </div>
            <div class="glossary-row">
              <strong>${t('common.power')}</strong>
              <p>${t('glossary.power')}</p>
            </div>
            <div class="glossary-row">
              <strong>${t('glossary.surgeTitle')}</strong>
              <p>${t('glossary.surge')}</p>
            </div>
          </div>
        </details>
        ${card.rarity === 'mythic' ? keeperWhisper('mythicPull') : ''}

        ${
          curOwned > 0
            ? `
          <div style="font-size:0.74rem;font-weight:700;margin-bottom:4px">${t('binder.flairTitle')}</div>
          <div class="chip-row" style="margin-bottom:8px">
            ${(['standard', 'prismatic', 'solar', 'void'] as CardFlair[])
              .map((fl) => {
                const isUnlocked = fl === 'standard' || curUnlocked.includes(fl);
                const cost = fl === 'standard' ? 0 : FLAIR_COST[fl];
                const label =
                  fl === 'standard'
                    ? t('binder.flairStandard')
                    : fl === 'prismatic'
                    ? t('binder.flairPrismatic')
                    : fl === 'solar'
                    ? t('binder.flairSolar')
                    : t('binder.flairVoid');
                return `<button class="chip ${curFlair === fl ? 'active' : ''}" data-flair="${fl}">${label}${isUnlocked ? '' : ` (${cost}✨)`}</button>`;
              })
              .join('')}
          </div>`
            : ''
        }

        <div style="display:flex;gap:8px">
          ${
            curOwned < 2
              ? `<button class="btn btn-primary" id="craftBtn" style="flex:1" ${
                  ctx.profile.stardust < CRAFT_COST[card.rarity] ? 'disabled' : ''
                }>✨ ${t('binder.craft', { cost: CRAFT_COST[card.rarity] })}</button>`
              : ''
          }
          <button class="btn btn-cyan" id="shareCardBtn" style="flex:1">📸 ${t('binder.shareCard')}</button>
        </div>
      </div>
    `;

    const tiltPad = modal.querySelector<HTMLElement>('#tiltPad');
    if (tiltPad) {
      tiltPad.addEventListener('pointermove', (e) => {
        const rect = tiltPad.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        card3d?.setTilt(ny * -20, nx * 20);
      });
      tiltPad.addEventListener('pointerleave', () => {
        if (!gyroEnabled) card3d?.setTilt(0, 0);
      });
    }

    modal.querySelector('#gyroBtn')?.addEventListener('click', async () => {
      const ok = await nativeBridge.requestGyroPermission();
      if (ok && !gyroEnabled) {
        gyroEnabled = true;
        stopGyro = nativeBridge.onOrientation((tilt) => {
          card3d?.setTilt(tilt.pitch, tilt.roll);
        });
        renderModal();
      }
    });

    modal.querySelectorAll<HTMLButtonElement>('[data-flair]').forEach((b) => {
      b.addEventListener('click', () => {
        const fl = b.dataset.flair as CardFlair;
        if (unlockOrEquipFlair(ctx.profile, cardId, fl)) {
          ctx.saveProfile();
          spawnCard3D(fl);
          renderModal();
        }
      });
    });

    modal.querySelector('#craftBtn')?.addEventListener('click', () => {
      if (craftCard(ctx.profile, cardId)) {
        nativeBridge.hapticImpact('success');
        ctx.saveProfile();
        renderModal();
        ctx.rerender();
      }
    });

    modal.querySelector('#shareCardBtn')?.addEventListener('click', () => {
      exportPullShowcasePng([card]).catch(() => {});
    });

    modal.querySelector('#closeModalBtn')?.addEventListener('click', () => {
      closed = true;
      stopGyro?.();
      unsubScene();
      if (card3d) {
        ctx.sceneManager.scene.remove(card3d.group);
        card3d.dispose();
        card3d = null;
      }
      modal.remove();
      appEl?.classList.remove('inspecting');
      ctx.sceneManager.setMode(previousMode);
      ctx.rerender();
    });
  };

  // Avoid unused lint if unlockedFlairs/ownedCount only used in renderModal
  void ownedCount;
  void unlockedFlairs;
  document.body.appendChild(modal);
  renderModal();
}
