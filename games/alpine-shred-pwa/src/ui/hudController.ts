import { SLOPESTYLE_FINISH_DIST } from '../engine/terrain';
import { ComboReadout } from '../engine/tricks';
import {
  GameMode,
  GearType,
  GraphicsPreset,
  LightingPreset,
  MedalTier,
  RIDER_SKINS,
  RiderSnapshot,
  SaveData,
  TrickPopupEvent
} from '../types';

interface PooledPopup {
  el: HTMLDivElement;
  active: boolean;
  age: number;
  life: number;
  startY: number;
  driftX: number;
}

export interface HudActions {
  onStartRun: () => void;
  onRetryRun: () => void;
  onResume: () => void;
  onPause: () => void;
  onReturnToMenu: () => void;
  onModeChange: (mode: GameMode) => void;
  onGearChange: (gear: GearType) => void;
  onLightingChange: (preset: LightingPreset) => void;
  onCycleLighting: () => void;
  onGraphicsChange: (preset: GraphicsPreset) => void;
  onSkinChange: (skinId: string) => void;
  onToggleCamera: () => void;
  onToggleAudio: () => void;
  onOpenHelp: () => void;
  onResetProgress: () => void;
}

const POPUP_POOL_SIZE = 10;
const RING_CIRCUMFERENCE = 276.46;

/**
 * Clean Alpine HUD + Pooled Trick Popups + Menu & Results Controller.
 * Zero DOM element creation/destruction during gameplay loops.
 */
export class HudController {
  private readonly hudEl = document.getElementById('hud')!;
  private readonly menuOverlay = document.getElementById('menu-overlay')!;
  private readonly resultOverlay = document.getElementById('result-overlay')!;

  private readonly scoreEl = document.getElementById('hud-score')!;
  private readonly modeBadgeEl = document.getElementById('hud-mode-badge')!;
  private readonly zoneEl = document.getElementById('hud-zone')!;
  private readonly progressFillEl = document.getElementById('hud-progress-fill')!;
  private readonly distanceEl = document.getElementById('hud-distance')!;
  private readonly speedEl = document.getElementById('hud-speed')!;

  private readonly railWrapEl = document.getElementById('rail-balance-wrap')!;
  private readonly railDotEl = document.getElementById('rail-balance-dot')!;

  private readonly boostPctEl = document.getElementById('hud-boost-pct')!;
  private readonly boostFillEl = document.getElementById('hud-boost-fill')!;
  private readonly boostBtnEl = document.getElementById('btn-boost')!;
  private readonly jumpRingEl = document.getElementById('jump-charge-ring')!;
  private readonly grabClusterEl = document.getElementById('grab-cluster')!;

  private readonly comboBannerEl = document.getElementById('combo-banner')!;
  private readonly comboTextEl = document.getElementById('combo-text')!;
  private readonly comboMultEl = document.getElementById('combo-mult')!;
  private readonly comboPointsEl = document.getElementById('combo-points')!;

  private readonly audioBtnEl = document.getElementById('btn-audio')!;
  private readonly lightingBtnEl = document.getElementById('btn-lighting')!;
  private resetConfirmTimer: number | undefined;

  private readonly popupPool: PooledPopup[] = [];
  private popupCursor = 0;

  constructor(private readonly actions: HudActions) {
    this.initPopupPool();
    this.bindMenuAndButtons();
  }

  private initPopupPool(): void {
    const layer = document.getElementById('popup-layer')!;
    for (let i = 0; i < POPUP_POOL_SIZE; i++) {
      const el = document.createElement('div');
      el.className = 'trick-popup';
      layer.appendChild(el);
      this.popupPool.push({
        el,
        active: false,
        age: 0,
        life: 1.0,
        startY: 42,
        driftX: 0
      });
    }
  }

  private bindMenuAndButtons(): void {
    document.getElementById('btn-force-play')?.addEventListener('click', () => {
      document.body.classList.add('allow-portrait');
    });

    document.getElementById('btn-start-run')?.addEventListener('click', () => this.actions.onStartRun());
    document.getElementById('btn-retry')?.addEventListener('click', () => this.actions.onRetryRun());
    document.getElementById('btn-resume')?.addEventListener('click', () => this.actions.onResume());
    document.getElementById('btn-pause')?.addEventListener('click', () => this.actions.onPause());
    document.getElementById('btn-menu')?.addEventListener('click', () => this.actions.onReturnToMenu());
    document.getElementById('btn-lighting')?.addEventListener('click', () => this.actions.onCycleLighting());
    document.getElementById('btn-camera')?.addEventListener('click', () => this.actions.onToggleCamera());
    document.getElementById('btn-audio')?.addEventListener('click', () => this.actions.onToggleAudio());
    document.getElementById('btn-help')?.addEventListener('click', () => this.actions.onOpenHelp());

    const resetBtn = document.getElementById('btn-reset-save') as HTMLButtonElement | null;
    resetBtn?.addEventListener('click', () => {
      if (resetBtn.dataset.armed !== '1') {
        resetBtn.dataset.armed = '1';
        resetBtn.textContent = 'CONFIRM RESET?';
        resetBtn.classList.add('armed');
        window.clearTimeout(this.resetConfirmTimer);
        this.resetConfirmTimer = window.setTimeout(() => this.disarmResetButton(resetBtn), 8000);
        return;
      }
      this.disarmResetButton(resetBtn);
      this.actions.onResetProgress();
      resetBtn.textContent = 'PROGRESS CLEARED';
      window.setTimeout(() => {
        if (resetBtn.dataset.armed !== '1') resetBtn.textContent = 'RESET PROGRESS';
      }, 1600);
    });

    this.bindSegmented('mode-select', 'mode', (v) => this.actions.onModeChange(v as GameMode));
    this.bindSegmented('gear-select', 'gear', (v) => this.actions.onGearChange(v as GearType));
    this.bindSegmented('lighting-select', 'lighting', (v) => this.actions.onLightingChange(v as LightingPreset));
    this.bindSegmented('quality-select', 'quality', (v) => this.actions.onGraphicsChange(v as GraphicsPreset));
  }

  private bindSegmented(containerId: string, dataKey: string, onChange: (val: string) => void): void {
    const wrap = document.getElementById(containerId);
    if (!wrap) return;
    wrap.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('.seg-btn');
      if (!btn) return;
      const val = btn.dataset[dataKey];
      if (!val) return;
      wrap.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      onChange(val);
    });
  }

  public syncMenuWithSave(save: SaveData): void {
    const bestOverall = Math.max(save.bestScoreSlopestyle, save.bestScoreEndless);
    document.getElementById('stat-best-score')!.textContent = bestOverall.toLocaleString();
    document.getElementById('stat-best-combo')!.textContent = save.bestCombo.toLocaleString();
    document.getElementById('stat-best-medal')!.textContent = save.bestMedal;

    this.markSegmented('mode-select', 'mode', save.selectedMode);
    this.markSegmented('gear-select', 'gear', save.selectedGear);
    this.markSegmented('lighting-select', 'lighting', save.lighting);
    this.markSegmented('quality-select', 'quality', save.graphics);

    this.updateAudioIcon(save.muted);
    this.updateLightingIcon(save.lighting);

    // Render unlockable skin chips
    const skinWrap = document.getElementById('skin-select')!;
    skinWrap.innerHTML = '';
    for (const skin of RIDER_SKINS) {
      const unlocked = save.unlockedSkins.includes(skin.id);
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `skin-chip${save.selectedSkin === skin.id ? ' active' : ''}${unlocked ? '' : ' locked'}`;
      chip.innerHTML = `<span class="skin-swatch" style="background:${skin.swatchCss}"></span><span>${
        unlocked ? skin.name : `${skin.unlockScore.toLocaleString()} pts`
      }</span>`;
      if (unlocked) {
        chip.addEventListener('click', () => {
          skinWrap.querySelectorAll('.skin-chip').forEach((c) => c.classList.remove('active'));
          chip.classList.add('active');
          this.actions.onSkinChange(skin.id);
        });
      }
      skinWrap.appendChild(chip);
    }
  }

  private markSegmented(containerId: string, dataKey: string, value: string): void {
    const wrap = document.getElementById(containerId);
    if (!wrap) return;
    wrap.querySelectorAll<HTMLElement>('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset[dataKey] === value);
    });
  }

  private disarmResetButton(btn: HTMLButtonElement): void {
    window.clearTimeout(this.resetConfirmTimer);
    btn.dataset.armed = '0';
    btn.classList.remove('armed');
    btn.textContent = 'RESET PROGRESS';
  }

  public updateAudioIcon(muted: boolean): void {
    this.audioBtnEl.textContent = muted ? '🔇' : '🔊';
    this.audioBtnEl.setAttribute('aria-label', muted ? 'Enable audio' : 'Mute audio');
  }

  public updateLightingIcon(preset: LightingPreset): void {
    this.lightingBtnEl.textContent = preset === 'noon' ? '☀️' : preset === 'sunset' ? '🌅' : '🌙';
    this.lightingBtnEl.setAttribute('aria-label', `Lighting preset: ${preset}`);
  }

  public showMenu(): void {
    this.hudEl.classList.add('hidden');
    this.resultOverlay.classList.add('hidden');
    this.menuOverlay.classList.remove('hidden');
  }

  public showGameplay(mode: GameMode): void {
    this.menuOverlay.classList.add('hidden');
    this.resultOverlay.classList.add('hidden');
    this.hudEl.classList.remove('hidden');
    this.modeBadgeEl.textContent = mode === 'slopestyle' ? 'SLOPESTYLE' : 'ENDLESS';
  }

  public showPause(score: number, bestCombo: number, topSpeed: number, distance: number): void {
    document.getElementById('result-kicker')!.textContent = 'PAUSED';
    document.getElementById('result-title')!.textContent = 'LODGE BREAK';
    document.getElementById('result-medal-badge')!.textContent = '⛷️';
    document.getElementById('res-score')!.textContent = score.toLocaleString();
    document.getElementById('res-combo')!.textContent = bestCombo.toLocaleString();
    document.getElementById('res-speed')!.textContent = `${Math.round(topSpeed)} km/h`;
    document.getElementById('res-dist')!.textContent = `${Math.round(distance).toLocaleString()} m`;
    document.getElementById('res-unlock-note')!.classList.add('hidden');
    document.getElementById('btn-resume')!.classList.remove('hidden');
    this.resultOverlay.classList.remove('hidden');
  }

  public showRunComplete(
    score: number,
    bestCombo: number,
    topSpeed: number,
    distance: number,
    medal: MedalTier,
    newlyUnlocked: string[]
  ): void {
    document.getElementById('result-kicker')!.textContent = 'SLOPESTYLE FINISH';
    document.getElementById('result-title')!.textContent =
      medal === 'GOLD'
        ? 'GOLD MEDAL!'
        : medal === 'SILVER'
          ? 'SILVER MEDAL!'
          : medal === 'BRONZE'
            ? 'BRONZE MEDAL!'
            : 'RUN COMPLETE';
    document.getElementById('result-medal-badge')!.textContent =
      medal === 'GOLD' ? '🥇' : medal === 'SILVER' ? '🥈' : medal === 'BRONZE' ? '🥉' : '🏔️';

    document.getElementById('res-score')!.textContent = score.toLocaleString();
    document.getElementById('res-combo')!.textContent = bestCombo.toLocaleString();
    document.getElementById('res-speed')!.textContent = `${Math.round(topSpeed)} km/h`;
    document.getElementById('res-dist')!.textContent = `${Math.round(distance).toLocaleString()} m`;

    const unlockEl = document.getElementById('res-unlock-note')!;
    if (newlyUnlocked.length > 0) {
      unlockEl.textContent = `NEW RIDER KIT UNLOCKED: ${newlyUnlocked.join(', ')}!`;
      unlockEl.classList.remove('hidden');
    } else {
      unlockEl.classList.add('hidden');
    }
    document.getElementById('btn-resume')!.classList.add('hidden');
    this.resultOverlay.classList.remove('hidden');
  }

  public spawnPopup(ev: TrickPopupEvent): void {
    const slot = this.popupPool[this.popupCursor]!;
    this.popupCursor = (this.popupCursor + 1) % POPUP_POOL_SIZE;
    slot.active = true;
    slot.age = 0;
    slot.life = ev.tone === 'stomp' || ev.tone === 'wipeout' ? 1.25 : 0.9;
    slot.startY = 38 + (Math.random() - 0.5) * 6;
    slot.driftX = (Math.random() - 0.5) * 44;

    slot.el.textContent = ev.text;
    slot.el.className = `trick-popup tone-${ev.tone}`;
    slot.el.style.opacity = '1';
  }

  public update(snap: RiderSnapshot, mode: GameMode, bankedScore: number, combo: ComboReadout, dt: number): void {
    this.scoreEl.textContent = bankedScore.toLocaleString();
    this.speedEl.textContent = String(snap.speedKmh);
    this.zoneEl.textContent = snap.zone;

    if (mode === 'slopestyle') {
      const rem = Math.max(0, Math.round(SLOPESTYLE_FINISH_DIST - snap.distanceTraveled));
      const pct = Math.min(100, (snap.distanceTraveled / SLOPESTYLE_FINISH_DIST) * 100);
      this.progressFillEl.style.width = `${pct.toFixed(1)}%`;
      this.distanceEl.textContent = `${rem.toLocaleString()}m LEFT`;
    } else {
      const cyclePct = ((snap.distanceTraveled % 500) / 500) * 100;
      this.progressFillEl.style.width = `${cyclePct.toFixed(1)}%`;
      this.distanceEl.textContent = `${Math.round(snap.distanceTraveled).toLocaleString()}m`;
    }

    // Adrenaline Boost Bar & Button Readiness
    const boostPct = Math.round(snap.adrenaline);
    this.boostPctEl.textContent = `${boostPct}%`;
    this.boostFillEl.style.width = `${boostPct}%`;
    this.boostBtnEl.classList.toggle('ready', boostPct >= 30 || snap.boosting);

    // Ollie Charge Ring
    const dashOffset = RING_CIRCUMFERENCE * (1 - snap.crouchCharge);
    this.jumpRingEl.style.strokeDashoffset = dashOffset.toFixed(1);

    // Highlight Grab Buttons when Airborne
    this.grabClusterEl.classList.toggle('airborne', snap.state === 'airborne');

    // Contextual Curved Rail Balance Meter (quadratic Bezier Q(20,46 -> 110,2 -> 200,46))
    const grinding = snap.state === 'grinding';
    this.railWrapEl.classList.toggle('hidden', !grinding);
    if (grinding) {
      const u = Math.max(0, Math.min(1, (snap.railBalance + 1) * 0.5));
      const inv = 1 - u;
      const cx = inv * inv * 20 + 2 * inv * u * 110 + u * u * 200;
      const cy = inv * inv * 46 + 2 * inv * u * 2 + u * u * 46;
      this.railDotEl.setAttribute('cx', cx.toFixed(1));
      this.railDotEl.setAttribute('cy', cy.toFixed(1));
      const danger = Math.abs(snap.railBalance) > 0.65;
      this.railDotEl.setAttribute('fill', danger ? '#ff3b5c' : '#ff6b2b');
    }

    // Active Combo Banner
    if (combo.active) {
      this.comboBannerEl.classList.remove('hidden');
      this.comboBannerEl.classList.toggle('stomp', combo.status === 'stomp');
      this.comboBannerEl.classList.toggle('wipeout', combo.status === 'wipeout');
      this.comboTextEl.textContent = combo.label;
      this.comboMultEl.textContent = `x${combo.multiplier}`;
      this.comboPointsEl.textContent =
        combo.status === 'wipeout'
          ? '0 PTS'
          : combo.status === 'stomp'
            ? `+${combo.totalPreview.toLocaleString()} BANKED`
            : `${combo.pendingPoints.toLocaleString()} × ${combo.multiplier} = ${combo.totalPreview.toLocaleString()}`;
    } else {
      this.comboBannerEl.classList.add('hidden');
      this.comboBannerEl.classList.remove('stomp', 'wipeout');
    }

    // Update Pooled Floating Trick Popups
    for (let i = 0; i < POPUP_POOL_SIZE; i++) {
      const p = this.popupPool[i]!;
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        p.el.style.opacity = '0';
        continue;
      }
      const t = p.age / p.life;
      const yPct = p.startY - t * 14;
      const scale = 0.88 + Math.sin(Math.min(1, t * 3) * Math.PI * 0.5) * 0.2;
      const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      p.el.style.top = `${yPct.toFixed(1)}%`;
      p.el.style.transform = `translate(calc(-50% + ${(p.driftX * t).toFixed(1)}px), -50%) scale(${scale.toFixed(2)})`;
      p.el.style.opacity = alpha.toFixed(2);
    }
  }
}
