import { warAudio } from '../audio/war-audio.ts';
import { COMMANDERS } from '../data/commanders.ts';
import { CARD_BY_ID } from '../data/units.ts';
import { getLocale, t } from '../i18n/index.ts';
import { nativeBridge } from '../platform/native-bridge.ts';
import type { WarTable3D } from '../render/war-table-3d.ts';
import { MATCH_REGULATION_SEC, MAX_RESOURCE, SimWorld } from '../sim/sim-world.ts';
import { exportGazettePng } from './gazette-report.ts';

export interface BattleHudCallbacks {
  onExit: () => void;
  onReplay: () => void;
  onMatchFinished: (world: SimWorld) => void;
}

export class BattleHud {
  private readonly root: HTMLElement;
  private readonly world: SimWorld;
  private readonly table3d: WarTable3D;
  private readonly sectorLabel: string;
  private readonly seedLabel: string;
  private readonly callbacks: BattleHudCallbacks;

  paused = false;
  speedMult: 1 | 2 = 1;
  private selectedCardId: string | null = null;
  private commanderSelected = false;
  private draggingCardId: string | null = null;
  private finishedHandled = false;

  private clockEl!: HTMLElement;
  private statusEl!: HTMLElement;
  private bridgesEl!: HTMLElement;
  private crownsEl!: HTMLElement;
  private resFillEl!: HTMLElement;
  private resTextEl!: HTMLElement;
  private handEl!: HTMLElement;
  private cmdBtn!: HTMLButtonElement;
  private resultOverlayEl!: HTMLElement;

  private readonly canvasPointerDown: (ev: PointerEvent) => void;
  private readonly docPointerMove: (ev: PointerEvent) => void;
  private readonly docPointerUp: (ev: PointerEvent) => void;

  constructor(
    root: HTMLElement,
    world: SimWorld,
    table3d: WarTable3D,
    sectorLabel: string,
    seedLabel: string,
    callbacks: BattleHudCallbacks,
  ) {
    this.root = root;
    this.world = world;
    this.table3d = table3d;
    this.sectorLabel = sectorLabel;
    this.seedLabel = seedLabel;
    this.callbacks = callbacks;

    this.renderShell();

    this.canvasPointerDown = (ev: PointerEvent) => {
      if (!this.selectedCardId && !this.commanderSelected) return;
      const pos = this.table3d.screenToArena(ev.clientX, ev.clientY);
      if (!pos) return;
      if (this.commanderSelected) {
        this.world.enqueueCommand({ type: 'commander_ability', team: 'player', x: pos.x, y: pos.y });
        this.commanderSelected = false;
        this.table3d.deployPreview.hide();
        nativeBridge.hapticImpact('heavy');
        warAudio.playMartianHorn();
        return;
      }
      if (this.selectedCardId) {
        this.tryDeploy(this.selectedCardId, pos.x, pos.y);
      }
    };

    this.docPointerMove = (ev: PointerEvent) => {
      if (!this.draggingCardId && !this.commanderSelected) return;
      const pos = this.table3d.screenToArena(ev.clientX, ev.clientY);
      if (!pos) {
        this.table3d.deployPreview.hide();
        return;
      }
      if (this.commanderSelected) {
        const cmdDef = COMMANDERS[this.world.config.playerFaction];
        this.table3d.deployPreview.update(pos.x, pos.y, cmdDef.radius, true);
        return;
      }
      if (this.draggingCardId) {
        const card = CARD_BY_ID[this.draggingCardId];
        if (!card) return;
        const valid = this.world.isDeployPositionValid('player', card, pos.x, pos.y);
        this.table3d.deployPreview.update(pos.x, pos.y, Math.max(1.5, card.range), valid);
      }
    };

    this.docPointerUp = (ev: PointerEvent) => {
      if (!this.draggingCardId) return;
      const cardId = this.draggingCardId;
      this.draggingCardId = null;
      this.table3d.deployPreview.hide();
      const pos = this.table3d.screenToArena(ev.clientX, ev.clientY);
      if (pos) {
        this.tryDeploy(cardId, pos.x, pos.y);
      }
    };

    this.table3d.renderer.domElement.addEventListener('pointerdown', this.canvasPointerDown);
    document.addEventListener('pointermove', this.docPointerMove, { passive: true });
    document.addEventListener('pointerup', this.docPointerUp);
  }

  private tryDeploy(cardId: string, x: number, y: number): void {
    const card = CARD_BY_ID[cardId];
    if (!card) return;
    if (this.world.playerResource < card.cost) {
      nativeBridge.hapticImpact('warning');
      return;
    }
    if (!this.world.isDeployPositionValid('player', card, x, y)) {
      nativeBridge.hapticImpact('warning');
      return;
    }
    this.world.enqueueCommand({ type: 'deploy_card', team: 'player', cardId, x, y });
    this.selectedCardId = null;
    nativeBridge.hapticImpact('medium');
    warAudio.playDeployClick(card.faction === 'martians');
    if (card.special === 'howitzer_strike' || card.special === 'thunder_child') {
      warAudio.playCannonThud();
    }
  }

  private renderShell(): void {
    const dict = t();
    const lang = getLocale();
    const cmdDef = COMMANDERS[this.world.config.playerFaction];
    const resLabel = dict.factions[this.world.config.playerFaction].resource;

    this.root.innerHTML = `
      <div class="battle-hud">
        <div class="hud-top">
          <div class="hud-row">
            <div class="hud-pill" id="hud-clock">03:00</div>
            <div class="hud-pill" id="hud-crowns">0 - 0</div>
            <div class="hud-controls">
              <button class="hud-icon-btn" id="btn-speed">${this.speedMult}×</button>
              <button class="hud-icon-btn" id="btn-pause">❚❚</button>
              <button class="hud-icon-btn" id="btn-mute">${warAudio.muted ? '🔇' : '🔊'}</button>
              <button class="hud-icon-btn" id="btn-exit">✕</button>
            </div>
          </div>
          <div class="hud-subrow">
            <span class="hud-status" id="hud-status">${this.sectorLabel}</span>
            <span class="hud-bridges" id="hud-bridges"></span>
          </div>
        </div>

        <div class="hud-bottom">
          <div class="hud-hint">${dict.hud.dragHint}</div>
          <div class="resource-bar-wrap">
            <span class="res-label">${resLabel}</span>
            <div class="res-track"><div class="res-fill" id="res-fill"></div></div>
            <span class="res-num" id="res-num">5.0</span>
          </div>
          <div class="dock-row">
            <div class="hand-cards" id="hand-cards"></div>
            <button class="cmd-btn" id="btn-commander" title="${lang === 'it' ? cmdDef.abilityDescIt : cmdDef.abilityDescEn}">
              <span class="cmd-icon">${this.world.config.playerFaction === 'martians' ? '🜂' : '⚙'}</span>
              <span class="cmd-label" id="cmd-label">${dict.hud.commanderReady}</span>
            </button>
          </div>
        </div>

        <div class="result-overlay hidden" id="result-overlay"></div>
      </div>
    `;

    this.clockEl = this.root.querySelector('#hud-clock')!;
    this.statusEl = this.root.querySelector('#hud-status')!;
    this.bridgesEl = this.root.querySelector('#hud-bridges')!;
    this.crownsEl = this.root.querySelector('#hud-crowns')!;
    this.resFillEl = this.root.querySelector('#res-fill')!;
    this.resTextEl = this.root.querySelector('#res-num')!;
    this.handEl = this.root.querySelector('#hand-cards')!;
    this.cmdBtn = this.root.querySelector('#btn-commander')!;
    this.resultOverlayEl = this.root.querySelector('#result-overlay')!;

    this.root.querySelector('#btn-speed')?.addEventListener('click', () => {
      this.speedMult = this.speedMult === 1 ? 2 : 1;
      const btn = this.root.querySelector('#btn-speed');
      if (btn) btn.textContent = `${this.speedMult}×`;
    });

    this.root.querySelector('#btn-pause')?.addEventListener('click', () => {
      this.paused = !this.paused;
      const btn = this.root.querySelector('#btn-pause');
      if (btn) btn.textContent = this.paused ? '▶' : '❚❚';
    });

    this.root.querySelector('#btn-mute')?.addEventListener('click', () => {
      warAudio.muted = !warAudio.muted;
      const btn = this.root.querySelector('#btn-mute');
      if (btn) btn.textContent = warAudio.muted ? '🔇' : '🔊';
    });

    this.root.querySelector('#btn-exit')?.addEventListener('click', () => this.callbacks.onExit());

    this.cmdBtn.addEventListener('click', () => {
      if (this.world.playerCommanderCd > 0) return;
      this.commanderSelected = !this.commanderSelected;
      this.selectedCardId = null;
      this.cmdBtn.classList.toggle('is-armed', this.commanderSelected);
    });
  }

  update(): void {
    const dict = t();
    const lang = getLocale();
    const w = this.world;

    // Clock
    if (w.config.mode === 'survival') {
      this.clockEl.textContent = `${dict.survival.wave} ${w.survivalWave}`;
    } else {
      const rem = Math.max(0, Math.ceil(MATCH_REGULATION_SEC - w.elapsedSec));
      const mm = String(Math.floor(rem / 60)).padStart(2, '0');
      const ss = String(rem % 60).padStart(2, '0');
      this.clockEl.textContent = w.isSuddenDeath ? dict.hud.suddenDeath : `${mm}:${ss}`;
    }

    this.crownsEl.textContent = `${w.getCrowns('player')} ★ ${w.getCrowns('enemy')}`;

    const relayTxt = w.relayOwner === 'player' ? dict.hud.relayCaptured : dict.hud.relayContested;
    this.statusEl.textContent = w.isEclipse ? `${dict.hud.eclipse} · ${relayTxt}` : relayTxt;
    this.statusEl.classList.toggle('is-eclipse', w.isEclipse);

    const b0 = w.bridges[0].destroyed
      ? `${dict.hud.bridgeLeft}: ${Math.ceil(w.bridges[0].rebuildTimer)}s`
      : `${dict.hud.bridgeLeft}: OK`;
    const b1 = w.bridges[1].destroyed
      ? `${dict.hud.bridgeRight}: ${Math.ceil(w.bridges[1].rebuildTimer)}s`
      : `${dict.hud.bridgeRight}: OK`;
    this.bridgesEl.textContent = `${b0} · ${b1}`;

    // Resource bar
    this.resFillEl.style.width = `${(w.playerResource / MAX_RESOURCE) * 100}%`;
    this.resTextEl.textContent = w.playerResource.toFixed(1);

    // Commander CD
    const cmdLabel = this.cmdBtn.querySelector('#cmd-label')!;
    if (w.playerCommanderCd > 0) {
      this.cmdBtn.disabled = true;
      cmdLabel.textContent = `${Math.ceil(w.playerCommanderCd)}s`;
    } else {
      this.cmdBtn.disabled = false;
      cmdLabel.textContent = dict.hud.commanderReady;
    }

    // Render 4-card hand
    this.handEl.innerHTML = w.playerHand
      .map((cardId) => {
        const c = CARD_BY_ID[cardId];
        if (!c) return '';
        const affordable = w.playerResource >= c.cost;
        const selected = this.selectedCardId === c.id;
        return `
          <button class="hand-card ${affordable ? '' : 'is-dim'} ${selected ? 'is-selected' : ''}" data-hand-card="${c.id}">
            <span class="hand-cost">${c.cost}</span>
            <span class="hand-name">${lang === 'it' ? c.nameIt : c.nameEn}</span>
          </button>
        `;
      })
      .join('');

    this.handEl.querySelectorAll<HTMLButtonElement>('[data-hand-card]').forEach((btn) => {
      btn.addEventListener('pointerdown', (ev) => {
        const id = btn.dataset.handCard;
        if (!id) return;
        const card = CARD_BY_ID[id];
        if (!card || w.playerResource < card.cost) return;
        this.draggingCardId = id;
        this.selectedCardId = id;
        this.commanderSelected = false;
        this.cmdBtn.classList.remove('is-armed');
        nativeBridge.hapticImpact('light');
        ev.preventDefault();
      });
    });

    if (w.finished && w.result && !this.finishedHandled) {
      this.finishedHandled = true;
      this.callbacks.onMatchFinished(w);
      this.showResultOverlay(w);
    }
  }

  private showResultOverlay(w: SimWorld): void {
    const dict = t();
    const res = w.result!;
    const title =
      res.winner === 'player' ? dict.hud.victory : res.winner === 'enemy' ? dict.hud.defeat : dict.hud.draw;

    nativeBridge.hapticImpact(res.winner === 'player' ? 'success' : 'warning');

    this.resultOverlayEl.classList.remove('hidden');
    this.resultOverlayEl.innerHTML = `
      <div class="result-modal">
        <h2>${title}</h2>
        <div class="result-stars">${'★'.repeat(res.stars)}${'☆'.repeat(3 - res.stars)}</div>
        <p>${dict.hud.crowns}: ${res.playerCrowns} – ${res.enemyCrowns} · ${res.durationSec}s</p>
        <div class="result-actions">
          <button class="btn-secondary" id="btn-gazette">📰 ${dict.hud.exportGazette}</button>
          <button class="btn-primary" id="btn-replay">${dict.hud.playAgain}</button>
          <button class="btn-secondary" id="btn-hq">${dict.hud.backToMap}</button>
        </div>
      </div>
    `;

    this.resultOverlayEl.querySelector('#btn-gazette')?.addEventListener('click', () => {
      void exportGazettePng(res, w.config.playerFaction, this.sectorLabel, this.seedLabel);
    });
    this.resultOverlayEl.querySelector('#btn-replay')?.addEventListener('click', () => this.callbacks.onReplay());
    this.resultOverlayEl.querySelector('#btn-hq')?.addEventListener('click', () => this.callbacks.onExit());
  }

  dispose(): void {
    this.table3d.renderer.domElement.removeEventListener('pointerdown', this.canvasPointerDown);
    document.removeEventListener('pointermove', this.docPointerMove);
    document.removeEventListener('pointerup', this.docPointerUp);
    this.table3d.deployPreview.hide();
  }
}
