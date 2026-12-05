import {
  msUntilNextHourglassPack,
  syncHourglass,
} from '../core/collection.ts';
import {
  openBoosterPack,
  type PackEdition,
  type PackPullCard,
} from '../core/pack-sim.ts';
import { PANTHEON_LIST } from '../data/pantheons.ts';
import { getLocale, t } from '../i18n/index.ts';
import { getCardArtDataUrl } from '../render/card-art-gen.ts';
import type { AppContext } from './app-context.ts';
import { keeperMomentForTab, keeperPanel, keeperWhisper } from './keeper.ts';
import { exportPullShowcasePng } from './share-card.ts';

let selectedEdition: PackEdition = 'all';
let ceremonyPhase: 'idle' | 'ripping' | 'revealing' | 'summary' = 'idle';
let lastPulls: PackPullCard[] = [];
let currentPullIndex = 0;

function formatMs(ms: number): string {
  const totalSec = Math.ceil(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export function resetPackScreenState(ctx: AppContext): void {
  ceremonyPhase = 'idle';
  ctx.packCeremony.setupPack(selectedEdition);
}

export function renderPackScreen(container: HTMLElement, ctx: AppContext): void {
  const lang = getLocale();
  syncHourglass(ctx.profile);
  const nextMs = msUntilNextHourglassPack(ctx.profile);

  if (ceremonyPhase === 'idle') {
    ctx.packCeremony.setupPack(selectedEdition);
    container.className = 'screen-body transparent-3d';

    const editions: { id: PackEdition; label: string }[] = [
      { id: 'all', label: lang === 'it' ? 'Tutti i Pantheon' : 'All Pantheons' },
      ...PANTHEON_LIST.map((p) => ({ id: p.id, label: p.name[lang] })),
    ];

    container.innerHTML = `
      <div class="panel interactive">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
          <div>
            <div style="font-weight:800;font-size:1rem;color:var(--gold)">${t('packs.title')}</div>
            <div style="font-size:0.75rem;color:var(--muted)">${t('packs.subtitle')}</div>
          </div>
          <div class="pill">📦 ${ctx.profile.packsAvailable}</div>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:0.72rem;color:var(--muted);margin-bottom:8px">
          <span>⏳ ${nextMs === 0 ? t('packs.hourglassFull') : `${t('packs.hourglass')}: ${formatMs(nextMs)}`}</span>
          <span>✨ ${t('packs.pityLabel')}: ${t('packs.pityCounter', { count: ctx.profile.pityCounter })}</span>
        </div>
        <div class="chip-row" style="margin-bottom:0">
          ${editions
            .map(
              (ed) =>
                `<button class="chip ${selectedEdition === ed.id ? 'active' : ''}" data-ed="${ed.id}">${ed.label}</button>`
            )
            .join('')}
        </div>
      </div>

      <div class="interactive" style="margin-top:auto">
        ${keeperPanel(keeperMomentForTab('packs', ctx))}
        ${
          ctx.profile.packsAvailable > 0
            ? `
          <div class="tear-zone" id="tearZone">
            <div class="tear-fill" id="tearFill"></div>
            <span style="position:relative;z-index:1">${t('packs.swipeHint')}</span>
          </div>
          <div style="display:flex;justify-content:center;gap:8px">
            <button class="btn btn-primary" id="quickRipBtn">⚡ ${t('packs.quickRip')}</button>
          </div>`
            : `<div class="panel" style="text-align:center;font-size:0.82rem;color:var(--muted)">${t('packs.noPacks')}</div>`
        }
      </div>
    `;

    container.querySelectorAll<HTMLButtonElement>('[data-ed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedEdition = btn.dataset.ed as PackEdition;
        ctx.packCeremony.setupPack(selectedEdition);
        ctx.rerender();
      });
    });

    const executeOpen = () => {
      if (ctx.profile.packsAvailable <= 0) return;
      ctx.profile.packsAvailable -= 1;
      ctx.profile.packsOpened = (ctx.profile.packsOpened ?? 0) + 1;
      const result = openBoosterPack({
        edition: selectedEdition,
        ownedCounts: ctx.profile.ownedCounts,
        pityCounter: ctx.profile.pityCounter,
      });
      for (const pull of result.pulls) {
        if (pull.dustGained === 0) {
          ctx.profile.ownedCounts[pull.card.id] = (ctx.profile.ownedCounts[pull.card.id] ?? 0) + 1;
        }
      }
      ctx.profile.stardust += result.totalDustGained;
      ctx.profile.pityCounter = result.nextPityCounter;
      ctx.saveProfile();

      lastPulls = result.pulls;
      currentPullIndex = 0;
      ceremonyPhase = 'revealing';

      ctx.packCeremony.completeRip(
        lastPulls,
        (_pull, idx) => {
          currentPullIndex = idx;
          renderPackScreen(container, ctx);
        },
        () => {
          ceremonyPhase = 'summary';
          renderPackScreen(container, ctx);
        }
      );
    };

    container.querySelector('#quickRipBtn')?.addEventListener('click', executeOpen);

    const tearZone = container.querySelector<HTMLElement>('#tearZone');
    const tearFill = container.querySelector<HTMLElement>('#tearFill');
    if (tearZone && tearFill) {
      let startX = 0;
      let dragging = false;
      tearZone.addEventListener('pointerdown', (e) => {
        dragging = true;
        startX = e.clientX;
        ctx.packCeremony.setTearingActive(true);
        tearZone.setPointerCapture(e.pointerId);
      });
      tearZone.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const rect = tearZone.getBoundingClientRect();
        const prog = Math.max(0, Math.min(1, (e.clientX - startX) / (rect.width * 0.72)));
        tearFill.style.width = `${prog * 100}%`;
        ctx.packCeremony.setTearProgress(prog);
        if (prog >= 0.96) {
          dragging = false;
          ctx.packCeremony.setTearingActive(false);
          executeOpen();
        }
      });
      const cancelDrag = () => {
        if (!dragging) return;
        dragging = false;
        ctx.packCeremony.setTearingActive(false);
        tearFill.style.width = '0%';
        ctx.packCeremony.setTearProgress(0);
      };
      tearZone.addEventListener('pointerup', cancelDrag);
      tearZone.addEventListener('pointercancel', cancelDrag);
    }
    return;
  }

  if (ceremonyPhase === 'revealing') {
    container.className = 'screen-body transparent-3d';
    const pull = lastPulls[currentPullIndex];
    const nextPull = lastPulls[currentPullIndex + 1];
    const preGlow =
      nextPull && (nextPull.card.rarity === 'mythic' || nextPull.card.rarity === 'gold')
        ? `box-shadow:0 0 18px ${nextPull.card.rarity === 'mythic' ? '#c084fc' : '#fbbf24'}`
        : '';

    container.innerHTML = `
      <div class="panel interactive" style="text-align:center">
        <div style="font-size:0.75rem;color:var(--gold);font-weight:800">${currentPullIndex + 1} / ${lastPulls.length} · ${pull.card.rarity.toUpperCase()}</div>
        <div style="font-size:1.15rem;font-weight:800">${pull.card.name[lang]}</div>
        <div style="font-size:0.78rem;color:var(--muted)">${pull.card.abilityText[lang]}</div>
        ${pull.card.rarity === 'mythic' ? keeperWhisper('mythicPull', currentPullIndex) : ''}
        <div style="margin-top:6px">
          ${
            pull.isNew
              ? `<span class="pill" style="background:#16a34a;color:#fff">${t('packs.newBadge')}</span>`
              : pull.dustGained > 0
              ? `<span class="pill" style="background:#7c3aed;color:#fff">${t('packs.dupBadge', { dust: pull.dustGained })}</span>`
              : ''
          }
        </div>
      </div>

      <div class="interactive" style="display:flex;gap:8px;justify-content:center;margin-top:auto">
        <button class="btn btn-primary" id="nextCardBtn" style="flex:1;${preGlow}">${t('packs.nextCard')}</button>
        <button class="btn" id="skipRevealBtn">${t('packs.skip')}</button>
      </div>
    `;

    container.querySelector('#nextCardBtn')?.addEventListener('click', () => {
      ctx.packCeremony.showNextCard();
    });
    container.querySelector('#skipRevealBtn')?.addEventListener('click', () => {
      ceremonyPhase = 'summary';
      ctx.packCeremony.clearObjects();
      renderPackScreen(container, ctx);
    });
    return;
  }

  // Summary phase
  container.className = 'screen-body';
  container.innerHTML = `
    <div class="panel">
      <div style="font-weight:800;font-size:1rem;color:var(--gold);margin-bottom:8px">${t('packs.summaryTitle')}</div>
      <div class="card-grid">
        ${lastPulls
          .map(
            (p) => `
          <button class="card-tile rarity-${p.card.rarity}" data-inspect="${p.card.id}">
            <span class="badge-cost">${p.card.cost}</span>
            <span class="badge-power">${p.card.power}</span>
            <img src="${getCardArtDataUrl(p.card)}" alt="${p.card.name[lang]}" />
            <div class="card-tile-meta">
              <div style="font-weight:700">${p.card.name[lang]}</div>
              <div style="color:var(--gold)">${p.isNew ? t('packs.newBadge') : p.dustGained > 0 ? `+${p.dustGained} ✨` : t('packs.duplicateCount')}</div>
            </div>
          </button>`
          )
          .join('')}
      </div>
      <div style="display:flex;gap:8px;margin-top:12px">
        <button class="btn btn-cyan" id="sharePullBtn" style="flex:1">📸 ${t('packs.sharePull')}</button>
        <button class="btn btn-primary" id="openAnotherBtn" style="flex:1">${t('packs.openAnother')}</button>
      </div>
    </div>
  `;

  container.querySelectorAll<HTMLButtonElement>('[data-inspect]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.inspect) ctx.openInspector(btn.dataset.inspect);
    });
  });

  container.querySelector('#sharePullBtn')?.addEventListener('click', () => {
    exportPullShowcasePng(lastPulls.map((p) => p.card)).catch(() => {});
  });

  container.querySelector('#openAnotherBtn')?.addEventListener('click', () => {
    ceremonyPhase = 'idle';
    renderPackScreen(container, ctx);
  });
}
