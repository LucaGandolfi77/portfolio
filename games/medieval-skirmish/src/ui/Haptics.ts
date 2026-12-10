type VibrationPattern = number | number[];

/** Thin, guarded wrapper around the Vibration API. */
export class Haptics {
  private isEnabled = true;

  setEnabled(v: boolean): void {
    this.isEnabled = !!v;
    if (!this.isEnabled) this.cancel();
  }

  get enabled(): boolean {
    return this.isEnabled;
  }

  vibrate(pattern: 'tap' | 'build' | 'alert' | 'ageUp'): void {
    if (!this.isEnabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
      return;
    }
    // Chrome logs an error when vibrate() runs before any real user gesture.
    const activation = (navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } })
      .userActivation;
    if (activation && activation.hasBeenActive === false) return;
    const mapped: VibrationPattern = {
      tap: 12,
      build: [22, 28, 22],
      alert: [70, 45, 70],
      ageUp: [35, 45, 35, 45, 90],
    }[pattern];
    try {
      navigator.vibrate(mapped);
    } catch {
      // Some browsers throw when the page is not visible - ignore.
    }
  }

  private cancel(): void {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(0);
      } catch {
        // ignore
      }
    }
  }
}
