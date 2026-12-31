import { warAudio } from '../audio/war-audio.ts';
import { COMMANDERS } from '../data/commanders.ts';
import { CARD_BY_ID, type CardDef } from '../data/units.ts';
import { getLocale, t } from '../i18n/index.ts';
import { nativeBridge } from '../platform/native-bridge.ts';
import type { WarTable3D } from '../render/war-table-3d.ts';
import { MATCH_REGULATION_SEC, MAX_RESOURCE, SimWorld } from '../sim/sim-world.ts';
import { exportGazettePng } from './gazette-report.ts';
import { describeObjective } from './objective.ts';
import { Tutorial } from './tutorial.ts';

export interface BattleHudCallbacks {
  onExit: () => void;
  onReplay: () => void;
  onNextSector?: () => void;
  onMatchFinished: (world: SimWorld) => void;
  tutorial?: Tutorial;
  /** Called once, when the tutorial is completed or skipped */
  onTutorialEnd?: () => void;
}

function getCardBadge(card: CardDef): string {
  if (card.category === 'strike') return '☄';
  if (card.category === 'building') return '♜';
  if (card.movement === 'air') return '✈';
  if (card.movement === 'walker') return '♆';
  if (card.movement === 'wheeled') return '⚙';
  return '⚔';
}

export class BattleHud {
  private readonly root: HTMLElement;
  private readonly world: SimWorld;
  private readonly table3d: WarTable3D;
  private readonly sectorLabel: string;
  private readonly seedLabel: string;
  private readonly callbacks: BattleHudCallbacks;

  paused = false;
  speedMult: 1 | 1.5 | 2 = 1;
  private selectedCardId: string | null = null;
  private commanderSelected = false;
  private draggingCardId: string | null = null;
  private finishedHandled = false;
  private renderedHandKey = '';

  // Tactical toast state trackers
  private prevEclipse = false;
  private prevSuddenDeath = false;
  private prevRelayOwner: 'player' | 'enemy' | null = null;
  private prevBridgesBroken: boolean[] = [false, false];
  private prevEnemyCrowns = 0;
  private toastTimeout: number | null = null;

  private clockEl!: HTMLElement;
  private statusEl!: HTMLElement;
  private bridgesEl!: HTMLElement;
  private crownsEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private resFillEl!: HTMLElement;
  private resTextEl!: HTMLElement;
  private handEl!: HTMLElement;
  private nextCardEl!: HTMLElement;
  private cmdBtn!: HTMLButtonElement;
  private resultOverlayEl!: HTMLElement;
  private exitDialogEl!: HTMLDialogElement;
  private coachEl!: HTMLElement;
  private tutorial: Tutorial | null = null;
  private pausedBeforeExitPrompt = false;

  private readonly canvasPointerDown: (ev: PointerEvent) => void;
  private readonly canvasContextMenu: (ev: MouseEvent) => void;
  private readonly docPointerMove: (ev: PointerEvent) => void;
  private readonly docPointerUp: (ev: PointerEvent) => void;
  private readonly docKeyDown: (ev: KeyboardEvent) => void;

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

    this.prevEclipse = world.isEclipse;
    this.prevBridgesBroken = world.bridges.map((b) => b.destroyed);

    // Wire 3D VFX combat events to WebAudio procedural SFX
    this.table3d.vfx.audioHooks = {
      onHeatRay: () => warAudio.playHeatRaySizzle(),
      onTesla: () => warAudio.playTeslaZap(),
      onCannon: () => warAudio.playCannonThud(),
      onExplosion: () => warAudio.playExplosion(),
      onBridgeCollapse: () => warAudio.playExplosion(),
      onThunderChild: () => warAudio.playMartianHorn(),
    };

    this.renderShell();

    this.canvasPointerDown = (ev: PointerEvent) => {
      if (ev.button === 2) {
        this.clearSelection();
        return;
      }
      if (!this.selectedCardId && !this.commanderSelected) return;
      const pos = this.table3d.screenToArena(ev.clientX, ev.clientY);
      if (!pos) return;
      if (this.commanderSelected) {
        this.world.enqueueCommand({ type: 'commander_ability', team: 'player', x: pos.x, y: pos.y });
        this.clearSelection();
        nativeBridge.hapticImpact('heavy');
        warAudio.playMartianHorn();
        return;
      }
      if (this.selectedCardId) {
        this.tryDeploy(this.selectedCardId, pos.x, pos.y);
      }
    };

    this.canvasContextMenu = (ev: MouseEvent) => {
      if (this.selectedCardId || this.commanderSelected) {
        ev.preventDefault();
        this.clearSelection();
      }
    };

    this.docPointerMove = (ev: PointerEvent) => {
      const activeCardId = this.draggingCardId ?? this.selectedCardId;
      if (!activeCardId && !this.commanderSelected) return;
      const pos = this.table3d.screenToArena(ev.clientX, ev.clientY);
      if (!pos) {
        this.table3d.deployPreview.group.visible = false;
        return;
      }
      if (this.commanderSelected) {
        const cmdDef = COMMANDERS[this.world.config.playerFaction];
        this.table3d.deployPreview.update(pos.x, pos.y, cmdDef.radius, true);
        return;
      }
      if (activeCardId) {
        const card = CARD_BY_ID[activeCardId];
        if (!card) return;
        const valid = this.world.isDeployPositionValid('player', card, pos.x, pos.y);
        const radius = card.category === 'strike' ? card.splashRadius : Math.max(1.5, card.range);
        this.table3d.deployPreview.update(pos.x, pos.y, radius, valid);
      }
    };

    this.docPointerUp = (ev: PointerEvent) => {
      if (!this.draggingCardId) return;
      const cardId = this.draggingCardId;
      this.draggingCardId = null;

      // Only deploy on pointerup if pointer released over the 3D canvas (drag-and-drop);
      // otherwise keep the card selected for tap-then-tap placement!
      const target = document.elementFromPoint(ev.clientX, ev.clientY);
      if (target === this.table3d.renderer.domElement) {
        const pos = this.table3d.screenToArena(ev.clientX, ev.clientY);
        if (pos) {
          this.tryDeploy(cardId, pos.x, pos.y);
          return;
        }
      }
    };

    this.docKeyDown = (ev: KeyboardEvent) => {
      if (this.world.finished || this.exitDialogEl.open) return;
      if (ev.key === 'Escape') {
        this.clearSelection();
      } else if (ev.key >= '1' && ev.key <= '4') {
        const idx = Number(ev.key) - 1;
        const cardId = this.world.playerHand[idx];
        if (cardId) this.selectCard(cardId);
      } else if (ev.key === 'q' || ev.key === 'Q' || ev.code === 'Space') {
        ev.preventDefault();
        this.toggleCommander();
      } else if (ev.key === 'p' || ev.key === 'P') {
        this.togglePause();
      } else if (ev.key === 'f' || ev.key === 'F') {
        this.cycleSpeed();
      } else if (ev.key === 'm' || ev.key === 'M') {
        this.toggleMute();
      }
    };

    this.table3d.renderer.domElement.addEventListener('pointerdown', this.canvasPointerDown);
    this.table3d.renderer.domElement.addEventListener('contextmenu', this.canvasContextMenu);
    document.addEventListener('pointermove', this.docPointerMove, { passive: true });
    document.addEventListener('pointerup', this.docPointerUp);
    window.addEventListener('keydown', this.docKeyDown);

    if (callbacks.tutorial) {
      this.tutorial = callbacks.tutorial;
      this.renderTutorialStep();
    } else if (world.objective.kind !== 'siege') {
      this.showToast(describeObjective(world.objective), 'aether');
    }
    this.update(); // fill the hand at once, even if the battle is paused before its first frame
  }

  private clearSelection(): void {
    this.selectedCardId = null;
    this.draggingCardId = null;
    this.commanderSelected = false;
    this.cmdBtn.classList.remove('is-armed');
    this.table3d.deployPreview.hide();
    this.syncCardVisualStates();
  }

  private selectCard(cardId: string): void {
    const card = CARD_BY_ID[cardId];
    if (!card) return;
    if (this.selectedCardId === cardId && !this.draggingCardId) {
      this.clearSelection();
      return;
    }
    this.selectedCardId = cardId;
    this.commanderSelected = false;
    this.cmdBtn.classList.remove('is-armed');
    const zoneInfo = this.world.getPlayerDeployZoneInfo();
    this.table3d.deployPreview.showZones({
      globalDeploy: Boolean(card.globalDeploy),
      leftBridgeheadOpen: zoneInfo.leftBridgeheadOpen,
      rightBridgeheadOpen: zoneInfo.rightBridgeheadOpen,
    });
    this.syncCardVisualStates();
  }

  private toggleCommander(): void {
    if (this.world.playerCommanderCd > 0) return;
    this.commanderSelected = !this.commanderSelected;
    this.selectedCardId = null;
    this.draggingCardId = null;
    this.cmdBtn.classList.toggle('is-armed', this.commanderSelected);
    if (this.commanderSelected) {
      this.table3d.deployPreview.showZones({
        globalDeploy: true,
        leftBridgeheadOpen: true,
        rightBridgeheadOpen: true,
      });
    } else {
      this.table3d.deployPreview.hide();
    }
    this.syncCardVisualStates();
  }

  get holdsEnemyAi(): boolean {
    return this.tutorial?.holdsEnemy ?? false;
  }

  private renderTutorialStep(): void {
    this.root.querySelector('.is-coached')?.classList.remove('is-coached');
    const step = this.tutorial?.step;
    this.coachEl.hidden = !step;
    if (!this.tutorial) return;
    if (!step) {
      this.tutorial = null;
      this.callbacks.onTutorialEnd?.();
      return;
    }
    this.coachEl.querySelector('#coach-count')!.textContent = `${this.tutorial.stepNumber}/${Tutorial.stepCount}`;
    this.coachEl.querySelector('#coach-text')!.textContent = t().tutorial[step.id];
    if (step.target) this.root.querySelector(step.target)?.classList.add('is-coached');
  }

  private requestExit(): void {
    if (this.world.finished) {
      this.callbacks.onExit();
      return;
    }
    if (this.exitDialogEl.open) return;
    this.clearSelection();
    this.pausedBeforeExitPrompt = this.paused;
    this.setPaused(true);
    this.exitDialogEl.showModal();
  }

  private togglePause(): void {
    this.setPaused(!this.paused);
  }

  private setPaused(paused: boolean): void {
    this.paused = paused;
    const btn = this.root.querySelector('#btn-pause');
    if (btn) btn.textContent = this.paused ? '▶' : '❚❚';
  }

  private cycleSpeed(): void {
    this.speedMult = this.speedMult === 1 ? 1.5 : this.speedMult === 1.5 ? 2 : 1;
    const btn = this.root.querySelector('#btn-speed');
    if (btn) btn.textContent = `${this.speedMult}×`;
  }

  private toggleMute(): void {
    warAudio.muted = !warAudio.muted;
    const btn = this.root.querySelector('#btn-mute');
    if (btn) btn.textContent = warAudio.muted ? '🔇' : '🔊';
  }

  private showToast(text: string, variant: 'brass' | 'crimson' | 'aether' = 'brass'): void {
    this.toastEl.textContent = text;
    this.toastEl.className = `battle-toast is-visible toast-${variant}`;
    if (this.toastTimeout !== null) {
      window.clearTimeout(this.toastTimeout);
    }
    this.toastTimeout = window.setTimeout(() => {
      this.toastEl.classList.remove('is-visible');
    }, 3200);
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
    this.clearSelection();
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
            <div class="hud-pill hud-crowns-pill" id="hud-crowns">0 ★ 0</div>
            <div class="hud-controls">
              <button class="hud-icon-btn" id="btn-speed" title="Speed (F)">${this.speedMult}×</button>
              <button class="hud-icon-btn" id="btn-pause" title="Pause (P)">❚❚</button>
              <button class="hud-icon-btn" id="btn-mute" title="Mute (M)">${warAudio.muted ? '🔇' : '🔊'}</button>
              <button class="hud-icon-btn" id="btn-exit" title="Exit">✕</button>
            </div>
          </div>
          <div class="hud-subrow">
            <span class="hud-status" id="hud-status">${this.sectorLabel}</span>
            <span class="hud-bridges" id="hud-bridges"></span>
          </div>
          <div class="coach" id="coach" role="status" aria-live="polite" hidden>
            <span class="coach-count" id="coach-count"></span>
            <p id="coach-text"></p>
            <button class="coach-skip" id="btn-coach-skip">${dict.tutorial.skip}</button>
          </div>
        </div>

        <div class="battle-toast" id="battle-toast" role="status" aria-live="polite"></div>

        <div class="hud-bottom">
          <div class="hud-hint">
            <span class="hint-keys">${dict.hud.dragHint}</span>
            <span class="hint-touch">${dict.hud.dragHintTouch}</span>
          </div>
          <div class="resource-bar-wrap">
            <span class="res-label">${resLabel}</span>
            <div class="res-track">
              <div class="res-fill" id="res-fill"></div>
              <div class="res-ticks"></div>
            </div>
            <span class="res-num" id="res-num">5.0</span>
          </div>
          <div class="dock-row">
            <div class="next-card-box" id="next-card-box"></div>
            <div class="hand-cards" id="hand-cards"></div>
            <button class="cmd-btn" id="btn-commander" title="${lang === 'it' ? cmdDef.abilityDescIt : cmdDef.abilityDescEn}">
              <span class="cmd-key">Q</span>
              <span class="cmd-icon">${this.world.config.playerFaction === 'martians' ? '🜂' : '⚙'}</span>
              <span class="cmd-label" id="cmd-label">${dict.hud.commanderReady}</span>
            </button>
          </div>
        </div>

        <div class="result-overlay hidden" id="result-overlay"></div>

        <dialog class="result-modal exit-dialog" id="exit-dialog" aria-labelledby="exit-title" aria-describedby="exit-body">
          <h2 id="exit-title">${dict.hud.exitTitle}</h2>
          <p id="exit-body">${dict.hud.exitBody}</p>
          <div class="result-actions">
            <button class="btn-primary" id="btn-exit-stay" autofocus>${dict.hud.exitStay}</button>
            <button class="btn-secondary" id="btn-exit-leave">${dict.hud.exitLeave}</button>
          </div>
        </dialog>
      </div>
    `;

    this.clockEl = this.root.querySelector('#hud-clock')!;
    this.statusEl = this.root.querySelector('#hud-status')!;
    this.bridgesEl = this.root.querySelector('#hud-bridges')!;
    this.crownsEl = this.root.querySelector('#hud-crowns')!;
    this.toastEl = this.root.querySelector('#battle-toast')!;
    this.resFillEl = this.root.querySelector('#res-fill')!;
    this.resTextEl = this.root.querySelector('#res-num')!;
    this.handEl = this.root.querySelector('#hand-cards')!;
    this.nextCardEl = this.root.querySelector('#next-card-box')!;
    this.cmdBtn = this.root.querySelector('#btn-commander')!;
    this.resultOverlayEl = this.root.querySelector('#result-overlay')!;
    this.exitDialogEl = this.root.querySelector('#exit-dialog')!;
    this.coachEl = this.root.querySelector('#coach')!;
    this.root.querySelector('#btn-coach-skip')?.addEventListener('click', () => {
      this.tutorial?.skip();
      this.renderTutorialStep();
    });

    this.root.querySelector('#btn-speed')?.addEventListener('click', () => this.cycleSpeed());
    this.root.querySelector('#btn-pause')?.addEventListener('click', () => this.togglePause());
    this.root.querySelector('#btn-mute')?.addEventListener('click', () => this.toggleMute());
    this.root.querySelector('#btn-exit')?.addEventListener('click', () => this.requestExit());
    this.root.querySelector('#btn-exit-stay')?.addEventListener('click', () => this.exitDialogEl.close());
    this.root.querySelector('#btn-exit-leave')?.addEventListener('click', () => this.callbacks.onExit());
    // Also fires when the dialog is dismissed with Escape or the Android back gesture
    this.exitDialogEl.addEventListener('close', () => this.setPaused(this.pausedBeforeExitPrompt));
    this.cmdBtn.addEventListener('click', () => this.toggleCommander());
  }

  private rebuildHandDom(): void {
    const dict = t();
    const lang = getLocale();
    const w = this.world;

    this.handEl.innerHTML = w.playerHand
      .map((cardId, index) => {
        const c = CARD_BY_ID[cardId];
        if (!c) return '';
        return `
          <button class="hand-card" data-hand-card="${c.id}" data-cost="${c.cost}" title="${lang === 'it' ? c.descIt : c.descEn}">
            <div class="hand-card-fill"></div>
            <div class="hand-card-top">
              <span class="hand-cost">${c.cost}</span>
              <span class="hand-role">${getCardBadge(c)}</span>
              <span class="hand-key">${index + 1}</span>
            </div>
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
        if (!card) return;
        this.draggingCardId = id;
        this.selectCard(id);
        nativeBridge.hapticImpact('light');
        ev.preventDefault();
      });
    });

    // Update Next Card preview
    const nextId = w.playerDeckQueue[0];
    const nextCard = nextId ? CARD_BY_ID[nextId] : null;
    if (nextCard) {
      this.nextCardEl.innerHTML = `
        <span class="next-label">${dict.hud.nextCard}</span>
        <span class="next-icon">${getCardBadge(nextCard)}</span>
        <span class="next-cost">${nextCard.cost}</span>
      `;
      this.nextCardEl.title = lang === 'it' ? nextCard.nameIt : nextCard.nameEn;
    } else {
      this.nextCardEl.innerHTML = '';
    }
  }

  private syncCardVisualStates(): void {
    const res = this.world.playerResource;
    this.handEl.querySelectorAll<HTMLButtonElement>('[data-hand-card]').forEach((btn) => {
      const id = btn.dataset.handCard!;
      const cost = Number(btn.dataset.cost || 1);
      const affordable = res >= cost;
      const selected = this.selectedCardId === id;
      btn.classList.toggle('is-dim', !affordable);
      btn.classList.toggle('is-ready', affordable);
      btn.classList.toggle('is-selected', selected);
      const fill = btn.querySelector<HTMLElement>('.hand-card-fill');
      if (fill) {
        const pct = Math.min(100, (res / cost) * 100);
        fill.style.height = `${pct}%`;
      }
    });
  }

  private detectTacticalEvents(): void {
    const dict = t();
    const w = this.world;

    if (w.isEclipse && !this.prevEclipse) {
      this.prevEclipse = true;
      // At the opening bell the mission objective matters more; the status line shows the eclipse anyway
      const announcingObjective = w.objective.kind !== 'siege' && w.elapsedSec < 3;
      if (!announcingObjective) this.showToast(dict.hud.toastEclipse, 'crimson');
      warAudio.playMartianHorn();
    }

    if (w.isSuddenDeath && !this.prevSuddenDeath) {
      this.prevSuddenDeath = true;
      this.showToast(dict.hud.toastSuddenDeath, 'crimson');
    }

    if (w.relayOwner !== this.prevRelayOwner) {
      this.prevRelayOwner = w.relayOwner;
      if (w.relayOwner === 'player') {
        this.showToast(dict.hud.toastRelayPlayer, 'aether');
        warAudio.playRelayCapture(true);
      } else if (w.relayOwner === 'enemy') {
        this.showToast(dict.hud.toastRelayEnemy, 'crimson');
        warAudio.playRelayCapture(false);
      }
    }

    for (let i = 0; i < w.bridges.length; i++) {
      const broken = w.bridges[i].destroyed;
      if (broken !== this.prevBridgesBroken[i]) {
        this.prevBridgesBroken[i] = broken;
        this.showToast(broken ? dict.hud.toastBridgeDown : dict.hud.toastBridgeUp, broken ? 'crimson' : 'aether');
      }
    }

    const playerCrowns = w.getCrowns('player');
    if (playerCrowns > this.prevEnemyCrowns && playerCrowns < 3) {
      this.prevEnemyCrowns = playerCrowns;
      this.showToast(dict.hud.toastBridgehead, 'brass');
    }
  }

  update(): void {
    const dict = t();
    const w = this.world;

    this.detectTacticalEvents();
    if (this.tutorial?.update(w)) this.renderTutorialStep();

    // Clock
    if (w.config.mode === 'survival') {
      this.clockEl.textContent = `${dict.survival.wave} ${w.survivalWave}`;
    } else {
      const endSec = w.objective.kind === 'hold' ? w.objective.seconds : MATCH_REGULATION_SEC;
      const rem = Math.max(0, Math.ceil(endSec - w.elapsedSec));
      const mm = String(Math.floor(rem / 60)).padStart(2, '0');
      const ss = String(rem % 60).padStart(2, '0');
      this.clockEl.textContent = w.isSuddenDeath ? dict.hud.suddenDeath : `${mm}:${ss}`;
    }

    this.crownsEl.textContent = `${w.getCrowns('player')} ★ ${w.getCrowns('enemy')}`;

    let relayTxt: string = w.relayOwner === 'player' ? dict.hud.relayCaptured : dict.hud.relayContested;
    if (w.objective.kind === 'relay') {
      relayTxt = `${dict.objective.relayShort}: ${Math.floor(w.relayHeldSec)}/${w.objective.seconds}s`;
    } else if (w.objective.kind === 'hold') {
      relayTxt = dict.objective.holdShort;
    }
    this.statusEl.textContent = w.isEclipse ? `${dict.hud.eclipse} · ${relayTxt}` : relayTxt;
    this.statusEl.classList.toggle('is-eclipse', w.isEclipse);

    const b0 = w.bridges[0].destroyed
      ? `${dict.hud.bridgeLeft}: ${Math.ceil(w.bridges[0].rebuildTimer)}s`
      : `${dict.hud.bridgeLeft}: ${Math.round((w.bridges[0].hp / w.bridges[0].maxHp) * 100)}%`;
    const b1 = w.bridges[1].destroyed
      ? `${dict.hud.bridgeRight}: ${Math.ceil(w.bridges[1].rebuildTimer)}s`
      : `${dict.hud.bridgeRight}: ${Math.round((w.bridges[1].hp / w.bridges[1].maxHp) * 100)}%`;
    this.bridgesEl.textContent = `${b0} · ${b1}`;

    // Resource bar
    this.resFillEl.style.width = `${(w.playerResource / MAX_RESOURCE) * 100}%`;
    this.resTextEl.textContent = `${w.playerResource.toFixed(1)}/${MAX_RESOURCE}`;

    // Commander CD
    const cmdLabel = this.cmdBtn.querySelector('#cmd-label')!;
    if (w.playerCommanderCd > 0) {
      this.cmdBtn.disabled = true;
      cmdLabel.textContent = `${Math.ceil(w.playerCommanderCd)}s`;
    } else {
      this.cmdBtn.disabled = false;
      cmdLabel.textContent = dict.hud.commanderReady;
    }

    // Only rebuild hand DOM when cards actually cycle!
    const handKey = `${w.playerHand.join(',')}|${w.playerDeckQueue[0] ?? ''}`;
    if (handKey !== this.renderedHandKey) {
      this.renderedHandKey = handKey;
      this.rebuildHandDom();
    }
    this.syncCardVisualStates();

    if (w.finished && w.result && !this.finishedHandled) {
      this.finishedHandled = true;
      this.clearSelection();
      this.callbacks.onMatchFinished(w);
      this.showResultOverlay(w);
    }
  }

  private showResultOverlay(w: SimWorld): void {
    const dict = t();
    const lang = getLocale();
    const res = w.result!;
    const won = res.winner === 'player';
    const title = won ? dict.hud.victory : res.winner === 'enemy' ? dict.hud.defeat : dict.hud.draw;
    const mvpCard = CARD_BY_ID[res.mvpCardId];
    const mvpName = mvpCard ? (lang === 'it' ? mvpCard.nameIt : mvpCard.nameEn) : res.mvpCardId;

    nativeBridge.hapticImpact(won ? 'success' : 'warning');
    warAudio.playMatchEnd(won);

    this.resultOverlayEl.classList.remove('hidden');
    this.resultOverlayEl.innerHTML = `
      <div class="result-modal">
        <h2>${title}</h2>
        <div class="result-stars">${'★'.repeat(res.stars)}${'☆'.repeat(3 - res.stars)}</div>
        <div class="result-stats">
          <div><span>${dict.hud.crowns}</span><strong>${res.playerCrowns} – ${res.enemyCrowns}</strong></div>
          <div><span>${dict.gazette.duration}</span><strong>${res.durationSec}s</strong></div>
          <div><span>${dict.hud.mvpUnit}</span><strong>${mvpName}</strong></div>
        </div>
        <div class="result-actions">
          ${won && this.callbacks.onNextSector ? `<button class="btn-primary" id="btn-next-sector">${dict.hud.nextSector}</button>` : ''}
          <button class="${won && this.callbacks.onNextSector ? 'btn-secondary' : 'btn-primary'}" id="btn-replay">${dict.hud.playAgain}</button>
          <button class="btn-secondary" id="btn-gazette">📰 ${dict.hud.exportGazette}</button>
          <button class="btn-secondary" id="btn-hq">${dict.hud.backToMap}</button>
        </div>
      </div>
    `;

    this.resultOverlayEl.querySelector('#btn-next-sector')?.addEventListener('click', () => {
      this.callbacks.onNextSector?.();
    });
    this.resultOverlayEl.querySelector('#btn-gazette')?.addEventListener('click', () => {
      void exportGazettePng(res, w.config.playerFaction, this.sectorLabel, this.seedLabel);
    });
    this.resultOverlayEl.querySelector('#btn-replay')?.addEventListener('click', () => this.callbacks.onReplay());
    this.resultOverlayEl.querySelector('#btn-hq')?.addEventListener('click', () => this.callbacks.onExit());
  }

  dispose(): void {
    if (this.toastTimeout !== null) {
      window.clearTimeout(this.toastTimeout);
    }
    this.table3d.vfx.audioHooks = {};
    this.table3d.renderer.domElement.removeEventListener('pointerdown', this.canvasPointerDown);
    this.table3d.renderer.domElement.removeEventListener('contextmenu', this.canvasContextMenu);
    document.removeEventListener('pointermove', this.docPointerMove);
    document.removeEventListener('pointerup', this.docPointerUp);
    window.removeEventListener('keydown', this.docKeyDown);
    this.table3d.deployPreview.hide();
  }
}
