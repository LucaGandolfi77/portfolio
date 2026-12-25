import { formatNumber, t } from '../i18n';
import { GrabType, TrickPopupEvent } from '../types';

const GRAB_NAMES: Record<Exclude<GrabType, 'none'>, string> = {
  indy: 'INDY GRAB',
  method: 'METHOD AIR',
  tail: 'TAIL GRAB',
  mute: 'MUTE GRAB',
  japan: 'JAPAN AIR'
};

export interface ComboReadout {
  active: boolean;
  label: string;
  multiplier: number;
  pendingPoints: number;
  totalPreview: number;
  status: 'active' | 'stomp' | 'wipeout' | 'idle';
}

export class TrickEngine {
  public bankedScore = 0;
  public bestCombo = 0;
  public topSpeedKmh = 0;

  private pendingPoints = 0;
  private multiplier = 1;
  private trickLabels: string[] = [];

  // Per-airborne / per-segment accumulators
  private segSpinDeg = 0;
  private segFlipDeg = 0;
  private awardedSpins = 0; // in 180-deg steps
  private awardedFlips = 0; // in 360-deg steps
  private corkAwarded = false;
  private currentGrab: GrabType = 'none';
  private grabHoldTime = 0;
  private grabAwarded = false;
  private railGrindTime = 0;
  private railAwarded = false;
  private peakAirHeight = 0;
  private bigAirAwarded = false;

  // Banner flash state after stomp/wipeout
  private bannerState: 'idle' | 'active' | 'stomp' | 'wipeout' = 'idle';
  private bannerFlashTimer = 0;
  private lastBannerLabel = '';
  private lastBannerMult = 1;
  private lastBannerTotal = 0;

  public onPopup?: (event: TrickPopupEvent) => void;
  public onComboChime?: (multiplier: number) => void;

  public resetRun(): void {
    this.bankedScore = 0;
    this.bestCombo = 0;
    this.topSpeedKmh = 0;
    this.clearActiveCombo();
    this.bannerState = 'idle';
    this.bannerFlashTimer = 0;
  }

  private clearActiveCombo(): void {
    this.pendingPoints = 0;
    this.multiplier = 1;
    this.trickLabels = [];
    this.resetSegmentCounters();
  }

  private resetSegmentCounters(): void {
    this.segSpinDeg = 0;
    this.segFlipDeg = 0;
    this.awardedSpins = 0;
    this.awardedFlips = 0;
    this.corkAwarded = false;
    this.currentGrab = 'none';
    this.grabHoldTime = 0;
    this.grabAwarded = false;
    this.railGrindTime = 0;
    this.railAwarded = false;
    this.peakAirHeight = 0;
    this.bigAirAwarded = false;
  }

  public tick(dt: number, speedKmh: number): void {
    if (speedKmh > this.topSpeedKmh) this.topSpeedKmh = speedKmh;
    if (this.bannerFlashTimer > 0) {
      this.bannerFlashTimer -= dt;
      if (this.bannerFlashTimer <= 0 && this.pendingPoints === 0) {
        this.bannerState = 'idle';
      }
    }
  }

  public onEnterAir(): void {
    this.resetSegmentCounters();
    if (this.pendingPoints > 0) {
      this.bannerState = 'active';
    }
  }

  public onAirUpdate(dt: number, deltaYawRad: number, deltaPitchRad: number, grab: GrabType, heightAboveSnow: number): void {
    const dSpin = Math.abs((deltaYawRad * 180) / Math.PI);
    const dFlip = (deltaPitchRad * 180) / Math.PI;
    this.segSpinDeg += dSpin;
    this.segFlipDeg += dFlip;

    if (heightAboveSnow > this.peakAirHeight) {
      this.peakAirHeight = heightAboveSnow;
      if (!this.bigAirAwarded && this.peakAirHeight >= 5.2) {
        this.bigAirAwarded = true;
        this.addTrick('BIG AIR', 350, false);
      }
    }

    // Detect off-axis Cork / Rodeo when combining spin + flip
    const absFlip = Math.abs(this.segFlipDeg);
    if (!this.corkAwarded && this.segSpinDeg >= 290 && absFlip >= 270) {
      this.corkAwarded = true;
      const name = this.segFlipDeg < 0 ? 'RODEO 540' : 'CORK 540';
      this.addTrick(name, 950, true);
      this.awardedSpins = Math.max(this.awardedSpins, 2);
      this.awardedFlips = Math.max(this.awardedFlips, 1);
    }

    // Detect clean Spins (180, 360, 540, 720, 900, 1080+)
    const spinSteps = Math.floor((this.segSpinDeg + 35) / 180);
    if (spinSteps > this.awardedSpins) {
      const deg = spinSteps * 180;
      const pts = spinSteps === 1 ? 220 : 350 + (spinSteps - 1) * 260;
      const label = `${deg} SPIN`;
      // Replace prior spin label in this same jump so banner stays clean
      if (this.awardedSpins > 0 && this.trickLabels.length > 0) {
        const lastIdx = this.findLastLabelIndex((t) => t.endsWith('SPIN'));
        if (lastIdx >= 0) this.trickLabels[lastIdx] = label;
        else this.trickLabels.push(label);
        this.pendingPoints += 260;
        this.multiplier = Math.min(12, this.multiplier + 1);
        this.bannerState = 'active';
        this.onComboChime?.(this.multiplier);
        this.onPopup?.({ text: `${deg}!`, tone: 'trick' });
      } else {
        this.addTrick(label, pts, true);
      }
      this.awardedSpins = spinSteps;
    }

    // Detect Flips (Frontflip / Backflip / Double Backflip...)
    const flipSteps = Math.floor((absFlip + 50) / 360);
    if (flipSteps > this.awardedFlips) {
      const isBack = this.segFlipDeg < 0;
      const prefix = flipSteps === 1 ? '' : flipSteps === 2 ? 'DOUBLE ' : `${flipSteps}X `;
      const label = `${prefix}${isBack ? 'BACKFLIP' : 'FRONTFLIP'}`;
      if (this.awardedFlips > 0) {
        const lastIdx = this.findLastLabelIndex((t) => t.includes('FLIP'));
        if (lastIdx >= 0) this.trickLabels[lastIdx] = label;
        else this.trickLabels.push(label);
        this.pendingPoints += 650;
        this.multiplier = Math.min(12, this.multiplier + 1);
        this.bannerState = 'active';
        this.onComboChime?.(this.multiplier);
        this.onPopup?.({ text: `${label}!`, tone: 'trick' });
      } else {
        this.addTrick(label, 600, true);
      }
      this.awardedFlips = flipSteps;
    }

    // Grab handling — continuously accumulates points while held!
    if (grab !== 'none') {
      if (grab !== this.currentGrab) {
        this.currentGrab = grab;
        this.grabHoldTime = 0;
        this.grabAwarded = false;
      }
      this.grabHoldTime += dt;
      if (this.grabHoldTime >= 0.14) {
        if (!this.grabAwarded) {
          this.grabAwarded = true;
          this.addTrick(GRAB_NAMES[grab], 300, true);
        }
        // Continuous hold score
        this.pendingPoints += Math.round(dt * 420);
        this.bannerState = 'active';
      }
    } else {
      this.currentGrab = 'none';
      this.grabHoldTime = 0;
      this.grabAwarded = false;
    }
  }

  public onRailEnter(isFunbox: boolean): void {
    this.resetSegmentCounters();
    const label = isFunbox ? 'FUNBOX SLIDE' : '50-50 GRIND';
    this.railAwarded = true;
    this.addTrick(label, 400, true);
  }

  public onRailUpdate(dt: number, speed: number): void {
    this.railGrindTime += dt;
    this.pendingPoints += Math.round(dt * (220 + speed * 8));
    if (!this.railAwarded && this.railGrindTime > 0.15) {
      this.railAwarded = true;
      this.addTrick('RAIL GRIND', 350, true);
    }
    this.bannerState = 'active';
  }

  public onSlalomGate(): void {
    const bonus = 300;
    this.bankedScore += bonus;
    this.onPopup?.({ text: t('trick.gate'), tone: 'bonus' });
    this.onComboChime?.(2);
  }

  private findLastLabelIndex(pred: (label: string) => boolean): number {
    for (let i = this.trickLabels.length - 1; i >= 0; i--) {
      if (pred(this.trickLabels[i]!)) return i;
    }
    return -1;
  }

  private addTrick(label: string, points: number, bumpMultiplier: boolean): void {
    this.trickLabels.push(label);
    if (this.trickLabels.length > 5) {
      this.trickLabels.shift();
    }
    this.pendingPoints += points;
    if (bumpMultiplier && this.trickLabels.length > 1) {
      this.multiplier = Math.min(12, this.multiplier + 1);
    }
    this.bannerState = 'active';
    this.onComboChime?.(this.multiplier);
    this.onPopup?.({ text: `${label}`, tone: 'trick' });
  }

  /** Called on clean landing — banks Base Score * Multiplier and returns banked points */
  public stompLanding(): number {
    if (this.pendingPoints <= 0) {
      this.resetSegmentCounters();
      return 0;
    }
    const banked = Math.round(this.pendingPoints * this.multiplier);
    this.bankedScore += banked;
    if (banked > this.bestCombo) this.bestCombo = banked;

    this.lastBannerLabel = this.trickLabels.join(' + ');
    this.lastBannerMult = this.multiplier;
    this.lastBannerTotal = banked;
    this.bannerState = 'stomp';
    this.bannerFlashTimer = 1.45;

    this.onPopup?.({ text: t('trick.stomped', { points: formatNumber(banked) }), tone: 'stomp' });
    this.clearActiveCombo();
    return banked;
  }

  /** Called on wipeout or rail bail — shatters unbanked combo */
  public breakCombo(): void {
    if (this.pendingPoints > 0) {
      this.lastBannerLabel = t('combo.broken');
      this.lastBannerMult = this.multiplier;
      this.lastBannerTotal = 0;
      this.bannerState = 'wipeout';
      this.bannerFlashTimer = 1.3;
    }
    this.onPopup?.({ text: t('trick.wipeout'), tone: 'wipeout' });
    this.clearActiveCombo();
  }

  public getComboReadout(): ComboReadout {
    if (this.pendingPoints > 0) {
      return {
        active: true,
        label: this.trickLabels.join(' + '),
        multiplier: this.multiplier,
        pendingPoints: this.pendingPoints,
        totalPreview: Math.round(this.pendingPoints * this.multiplier),
        status: 'active'
      };
    }
    if (this.bannerFlashTimer > 0 && (this.bannerState === 'stomp' || this.bannerState === 'wipeout')) {
      return {
        active: true,
        label: this.lastBannerLabel,
        multiplier: this.lastBannerMult,
        pendingPoints: this.lastBannerTotal,
        totalPreview: this.lastBannerTotal,
        status: this.bannerState
      };
    }
    return {
      active: false,
      label: '',
      multiplier: 1,
      pendingPoints: 0,
      totalPreview: 0,
      status: 'idle'
    };
  }
}
