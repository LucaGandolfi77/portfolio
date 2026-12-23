import { DailyConfig } from '../engine/daily';
import { finishDistanceFor } from '../engine/terrain';
import { ComboReadout } from '../engine/tricks';
import {
  dailyStreakNote,
  dailyThemeLabel,
  formatNumber,
  formatShortDate,
  lineLabel,
  medalLabel,
  t,
  zoneLabel
} from '../i18n';
import type { ShareOutcome } from '../shareCard';
import {
  CuratedLineId,
  GameMode,
  GearType,
  GraphicsPreset,
  Language,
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

export interface DailyCompleteInfo {
  dateKey: string;
  lighting: LightingPreset;
  isNewBest: boolean;
  streak: number;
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
  onOpenMap: () => void;
  onResetProgress: () => void;
  onLanguageChange: (language: Language) => void;
  onShareResult: () => void;
}

const POPUP_POOL_SIZE = 10;
const RING_CIRCUMFERENCE = 276.46;

/**
 * Clean Alpine HUD + Pooled Trick Popups + Menu & Results Controller.
 * Zero DOM element creation/destruction during gameplay loops. IT/EN aware.
 */
export class HudController {
  private readonly hudEl = document.getElementById('hud')!;
  private readonly menuOverlay = document.getElementById('menu-overlay')!;
  private readonly resultOverlay = document.getElementById('result-overlay')!;

  private readonly scoreEl = document.getElementById('hud-score')!;
  private readonly modeBadgeEl = document.getElementById('hud-mode-badge')!;
  private readonly zoneEl = document.getElementById('hud-zone')!;
  private readonly lineEl = document.getElementById('hud-line')!;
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
  private readonly dailyModeBtn = document.getElementById('mode-daily-btn') as HTMLButtonElement | null;
  private readonly dailySubEl = document.getElementById('daily-mode-sub')!;
  private readonly dailyStatLabelEl = document.getElementById('daily-stat-label')!;
  private readonly dailyBestEl = document.getElementById('stat-daily-best')!;
  private readonly resDailyNoteEl = document.getElementById('res-daily-note')!;
  private readonly shareBtn = document.getElementById('btn-share') as HTMLButtonElement;
  private readonly liveRegionEl = document.getElementById('sr-live')!;
  private resetConfirmTimer: number | undefined;
  private shareStatusTimer: number | undefined;

  private readonly popupPool: PooledPopup[] = [];
  private popupCursor = 0;
  private lastLineId: CuratedLineId | null = null;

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
    document.getElementById('btn-map')?.addEventListener('click', () => this.actions.onOpenMap());
    document.getElementById('btn-map-result')?.addEventListener('click', () => this.actions.onOpenMap());
    this.shareBtn.addEventListener('click', () => this.actions.onShareResult());

    document.querySelectorAll<HTMLButtonElement>('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lang = btn.dataset.lang;
        if (lang === 'en' || lang === 'it') this.actions.onLanguageChange(lang);
      });
    });

    const resetBtn = document.getElementById('btn-reset-save') as HTMLButtonElement | null;
    resetBtn?.addEventListener('click', () => {
      if (resetBtn.dataset.armed !== '1') {
        resetBtn.dataset.armed = '1';
        resetBtn.textContent = t('menu.confirmReset');
        resetBtn.classList.add('armed');
        window.clearTimeout(this.resetConfirmTimer);
        this.resetConfirmTimer = window.setTimeout(() => this.disarmResetButton(resetBtn), 8000);
        return;
      }
      this.disarmResetButton(resetBtn);
      this.actions.onResetProgress();
      resetBtn.textContent = t('menu.progressCleared');
      window.setTimeout(() => {
        if (resetBtn.dataset.armed !== '1') resetBtn.textContent = t('menu.reset');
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
      wrap.querySelectorAll<HTMLElement>('.seg-btn').forEach((b) => {
        const selected = b === btn;
        b.classList.toggle('active', selected);
        b.setAttribute('aria-pressed', selected ? 'true' : 'false');
      });
      onChange(val);
    });
  }

  public syncMenuWithSave(save: SaveData, daily: DailyConfig): void {
    const bestOverall = Math.max(save.bestScoreSlopestyle, save.bestScoreEndless, save.dailyBestScore);
    document.getElementById('stat-best-score')!.textContent = formatNumber(bestOverall);
    document.getElementById('stat-best-combo')!.textContent = formatNumber(save.bestCombo);
    document.getElementById('stat-best-medal')!.textContent = medalLabel(save.bestMedal);

    // Daily Descent summary (today's theme, today's best and live streak)
    const theme = dailyThemeLabel(daily.lighting);
    this.dailySubEl.textContent = theme;
    if (this.dailyModeBtn) {
      const aria = t('mode.dailyAria', { theme, distance: formatNumber(daily.finishDist) });
      this.dailyModeBtn.setAttribute('aria-label', aria);
      this.dailyModeBtn.title = aria;
    }
    this.dailyBestEl.textContent = formatNumber(save.dailyBestScore);
    this.dailyStatLabelEl.textContent =
      t('menu.dailyToday') + (save.dailyStreak > 0 ? ` · 🔥${save.dailyStreak}` : '');
    this.dailyStatLabelEl.dataset.streak = String(save.dailyStreak);

    this.markSegmented('mode-select', 'mode', save.selectedMode);
    this.markSegmented('gear-select', 'gear', save.selectedGear);
    this.markSegmented('lighting-select', 'lighting', save.lighting);
    this.markSegmented('quality-select', 'quality', save.graphics);

    document.querySelectorAll<HTMLButtonElement>('.lang-btn').forEach((btn) => {
      const active = btn.dataset.lang === save.language;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    this.updateAudioIcon(save.muted);
    this.updateLightingIcon(save.lighting);

    // Render unlockable skin chips (locked kits are announced as disabled)
    const skinWrap = document.getElementById('skin-select')!;
    skinWrap.innerHTML = '';
    for (const skin of RIDER_SKINS) {
      const unlocked = save.unlockedSkins.includes(skin.id);
      const selected = save.selectedSkin === skin.id;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `skin-chip${selected ? ' active' : ''}${unlocked ? '' : ' locked'}`;
      chip.setAttribute('aria-pressed', selected ? 'true' : 'false');
      chip.disabled = !unlocked;
      chip.innerHTML = `<span class="skin-swatch" style="background:${skin.swatchCss}"></span><span>${
        unlocked ? skin.name : `${formatNumber(skin.unlockScore)} ${t('menu.pts')}`
      }</span>`;
      if (unlocked) {
        chip.addEventListener('click', () => {
          skinWrap.querySelectorAll<HTMLButtonElement>('.skin-chip').forEach((c) => {
            c.classList.remove('active');
            c.setAttribute('aria-pressed', 'false');
          });
          chip.classList.add('active');
          chip.setAttribute('aria-pressed', 'true');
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
      const active = b.dataset[dataKey] === value;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  private disarmResetButton(btn: HTMLButtonElement): void {
    window.clearTimeout(this.resetConfirmTimer);
    btn.dataset.armed = '0';
    btn.classList.remove('armed');
    btn.textContent = t('menu.reset');
  }

  public updateAudioIcon(muted: boolean): void {
    this.audioBtnEl.textContent = muted ? '🔇' : '🔊';
    this.audioBtnEl.setAttribute('aria-label', t(muted ? 'hud.audioUnmuteAria' : 'hud.audioMuteAria'));
  }

  public updateLightingIcon(preset: LightingPreset): void {
    this.lightingBtnEl.textContent = preset === 'noon' ? '☀️' : preset === 'sunset' ? '🌅' : '🌙';
    this.lightingBtnEl.setAttribute('aria-label', t('hud.lightingAria', { preset }));
  }

  public showMenu(): void {
    this.hudEl.classList.add('hidden');
    this.resultOverlay.classList.add('hidden');
    this.clearShareStatus();
    this.menuOverlay.classList.remove('hidden');
    document.getElementById('btn-start-run')?.focus({ preventScroll: true });
  }

  public showGameplay(mode: GameMode): void {
    this.menuOverlay.classList.add('hidden');
    this.resultOverlay.classList.add('hidden');
    this.hudEl.classList.remove('hidden');
    this.modeBadgeEl.textContent = t(`hud.mode.${mode}` as 'hud.mode.slopestyle');
    this.lastLineId = null;
    this.lineEl.textContent = '';
  }

  public setLineHint(lineId: CuratedLineId | null): void {
    this.lastLineId = lineId;
    this.lineEl.textContent = lineId ? t('hud.line', { line: lineLabel(lineId) }) : '';
  }

  public announce(text: string): void {
    this.liveRegionEl.textContent = text;
  }

  private resetShareButton(): void {
    window.clearTimeout(this.shareStatusTimer);
    this.shareBtn.disabled = false;
    this.shareBtn.textContent = t('result.share');
    delete this.shareBtn.dataset.done;
  }

  private clearShareStatus(): void {
    window.clearTimeout(this.shareStatusTimer);
    this.resetShareButton();
  }

  public setShareBusy(busy: boolean): void {
    this.shareBtn.disabled = busy;
    if (busy) {
      window.clearTimeout(this.shareStatusTimer);
      this.shareStatusTimer = undefined;
      this.shareBtn.textContent = '…';
      delete this.shareBtn.dataset.done;
    } else {
      this.shareBtn.textContent = t('result.share');
    }
  }

  public markShareDone(outcome: ShareOutcome): void {
    window.clearTimeout(this.shareStatusTimer);
    this.shareBtn.disabled = false;
    if (outcome === 'cancelled') {
      this.shareBtn.textContent = t('result.share');
      delete this.shareBtn.dataset.done;
      return;
    }
    const message = outcome === 'shared' ? t('share.shared') : t('share.saved');
    this.shareBtn.textContent = message;
    this.shareBtn.dataset.done = '1';
    this.announce(message);
    this.shareStatusTimer = window.setTimeout(() => {
      this.shareStatusTimer = undefined;
      if (!this.resultOverlay.classList.contains('hidden')) {
        this.shareBtn.textContent = t('result.share');
        delete this.shareBtn.dataset.done;
      }
    }, 3000);
  }

  public showPause(score: number, bestCombo: number, topSpeed: number, distance: number): void {
    this.clearShareStatus();
    this.shareBtn.classList.add('hidden');
    document.getElementById('result-kicker')!.textContent = t('result.pausedKicker');
    document.getElementById('result-title')!.textContent = t('result.pausedTitle');
    document.getElementById('result-medal-badge')!.textContent = '⛷️';
    document.getElementById('res-score')!.textContent = formatNumber(score);
    document.getElementById('res-combo')!.textContent = formatNumber(bestCombo);
    document.getElementById('res-speed')!.textContent = `${formatNumber(topSpeed)} km/h`;
    document.getElementById('res-dist')!.textContent = `${formatNumber(distance)} m`;
    document.getElementById('res-unlock-note')!.classList.add('hidden');
    this.resDailyNoteEl.classList.add('hidden');
    document.getElementById('btn-resume')!.classList.remove('hidden');
    this.resultOverlay.classList.remove('hidden');
    document.getElementById('btn-resume')?.focus({ preventScroll: true });
    this.announce(`${t('result.pausedTitle')} — ${formatNumber(score)}`);
  }

  public showRunComplete(
    score: number,
    bestCombo: number,
    topSpeed: number,
    distance: number,
    medal: MedalTier,
    newlyUnlocked: string[],
    daily?: DailyCompleteInfo
  ): void {
    const kickerEl = document.getElementById('result-kicker')!;
    const titleEl = document.getElementById('result-title')!;
    const badgeEl = document.getElementById('result-medal-badge')!;

    if (daily) {
      kickerEl.textContent = `${t('result.dailyKicker')} · ${formatShortDate(daily.dateKey)}`;
      titleEl.textContent = daily.isNewBest ? t('result.dailyBest') : t('result.dailyComplete');
      badgeEl.textContent = daily.isNewBest ? '🏆' : '🏔️';
      this.resDailyNoteEl.textContent = dailyStreakNote(dailyThemeLabel(daily.lighting), daily.streak);
      this.resDailyNoteEl.classList.remove('hidden');
    } else {
      kickerEl.textContent = t('result.slopestyleKicker');
      titleEl.textContent =
        medal === 'GOLD'
          ? t('result.gold')
          : medal === 'SILVER'
            ? t('result.silver')
            : medal === 'BRONZE'
              ? t('result.bronze')
              : t('result.complete');
      badgeEl.textContent =
        medal === 'GOLD' ? '🥇' : medal === 'SILVER' ? '🥈' : medal === 'BRONZE' ? '🥉' : '🏔️';
      this.resDailyNoteEl.classList.add('hidden');
    }

    document.getElementById('res-score')!.textContent = formatNumber(score);
    document.getElementById('res-combo')!.textContent = formatNumber(bestCombo);
    document.getElementById('res-speed')!.textContent = `${formatNumber(topSpeed)} km/h`;
    document.getElementById('res-dist')!.textContent = `${formatNumber(distance)} m`;

    const unlockEl = document.getElementById('res-unlock-note')!;
    if (newlyUnlocked.length > 0) {
      unlockEl.textContent = t('result.unlock', { kits: newlyUnlocked.join(', ') });
      unlockEl.classList.remove('hidden');
    } else {
      unlockEl.classList.add('hidden');
    }
    document.getElementById('btn-resume')!.classList.add('hidden');
    this.resetShareButton();
    this.shareBtn.classList.remove('hidden');
    this.resultOverlay.classList.remove('hidden');
    document.getElementById('btn-retry')?.focus({ preventScroll: true });
    this.announce(`${titleEl.textContent} — ${formatNumber(score)}`);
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

  public update(
    snap: RiderSnapshot,
    mode: GameMode,
    bankedScore: number,
    combo: ComboReadout,
    dt: number,
    lineId?: CuratedLineId
  ): void {
    this.scoreEl.textContent = formatNumber(bankedScore);
    this.speedEl.textContent = String(snap.speedKmh);
    this.zoneEl.textContent = zoneLabel(snap.zone);
    if (lineId !== undefined && lineId !== this.lastLineId) this.setLineHint(lineId);

    const finishDist = finishDistanceFor(mode);
    if (Number.isFinite(finishDist)) {
      const rem = Math.max(0, Math.round(finishDist - snap.distanceTraveled));
      const pct = Math.min(100, (snap.distanceTraveled / finishDist) * 100);
      this.progressFillEl.style.width = `${pct.toFixed(1)}%`;
      this.distanceEl.textContent = t('hud.distanceLeft', { distance: formatNumber(rem) });
    } else {
      const cyclePct = ((snap.distanceTraveled % 500) / 500) * 100;
      this.progressFillEl.style.width = `${cyclePct.toFixed(1)}%`;
      this.distanceEl.textContent = `${formatNumber(snap.distanceTraveled)}m`;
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
          ? t('hud.comboZero')
          : combo.status === 'stomp'
            ? `+${t('hud.banked', { points: formatNumber(combo.totalPreview) })}`
            : `${formatNumber(combo.pendingPoints)} × ${combo.multiplier} = ${formatNumber(combo.totalPreview)}`;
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
      const progress = p.age / p.life;
      const yPct = p.startY - progress * 14;
      const scale = 0.88 + Math.sin(Math.min(1, progress * 3) * Math.PI * 0.5) * 0.2;
      const alpha = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3;
      p.el.style.top = `${yPct.toFixed(1)}%`;
      p.el.style.transform = `translate(calc(-50% + ${(p.driftX * progress).toFixed(1)}px), -50%) scale(${scale.toFixed(2)})`;
      p.el.style.opacity = alpha.toFixed(2);
    }
  }
}
