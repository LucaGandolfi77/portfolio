export interface TiltReading {
  pitch: number;
  roll: number;
}

export type HapticStyle = 'light' | 'medium' | 'heavy' | 'success' | 'warning';

export interface PlatformBridge {
  readonly isNativeApp: boolean;
  hapticImpact(style: HapticStyle): void;
  requestGyroPermission(): Promise<boolean>;
  onOrientation(cb: (tilt: TiltReading) => void): () => void;
  saveJson<T>(key: string, data: T): Promise<void>;
  loadJson<T>(key: string, fallback: T): Promise<T>;
  sharePng(blob: Blob, filename: string, title: string, text: string): Promise<void>;
  setKeepAwake(enabled: boolean): Promise<void>;
  hasEntitlement(sku: string): boolean;
}

interface CapacitorLike {
  isNativePlatform?: () => boolean;
  Plugins?: {
    Haptics?: {
      impact?: (opts: { style: string }) => Promise<void>;
      notification?: (opts: { type: string }) => Promise<void>;
    };
    KeepAwake?: {
      keepAwake?: () => Promise<void>;
      allowSleep?: () => Promise<void>;
    };
  };
}

function getCapacitor(): CapacitorLike | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { Capacitor?: CapacitorLike }).Capacitor;
}

class WebCapacitorBridge implements PlatformBridge {
  get isNativeApp(): boolean {
    return Boolean(getCapacitor()?.isNativePlatform?.());
  }

  hapticImpact(style: HapticStyle): void {
    const cap = getCapacitor();
    const haptics = cap?.Plugins?.Haptics;
    if (this.isNativeApp && haptics) {
      if (style === 'success' || style === 'warning') {
        haptics.notification?.({ type: style.toUpperCase() }).catch(() => {});
      } else {
        haptics.impact?.({ style: style.toUpperCase() }).catch(() => {});
      }
      return;
    }

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      const durations: Record<HapticStyle, number | number[]> = {
        light: 10,
        medium: 22,
        heavy: 40,
        success: [14, 30, 22],
        warning: [28, 24, 28],
      };
      try {
        navigator.vibrate(durations[style]);
      } catch {
        // Ignore browser vibration restrictions
      }
    }
  }

  async requestGyroPermission(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    const DOE = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (DOE && typeof DOE.requestPermission === 'function') {
      try {
        const res = await DOE.requestPermission();
        return res === 'granted';
      } catch {
        return false;
      }
    }
    return 'DeviceOrientationEvent' in window;
  }

  onOrientation(cb: (tilt: TiltReading) => void): () => void {
    if (typeof window === 'undefined') return () => {};
    let baseBeta: number | null = null;
    let baseGamma: number | null = null;

    const handler = (ev: DeviceOrientationEvent) => {
      if (ev.beta === null || ev.gamma === null) return;
      if (baseBeta === null) baseBeta = ev.beta;
      if (baseGamma === null) baseGamma = ev.gamma;
      const pitch = Math.max(-22, Math.min(22, ev.beta - baseBeta));
      const roll = Math.max(-22, Math.min(22, ev.gamma - baseGamma));
      cb({ pitch, roll });
    };

    window.addEventListener('deviceorientation', handler, { passive: true });
    return () => window.removeEventListener('deviceorientation', handler);
  }

  async saveJson<T>(key: string, data: T): Promise<void> {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(`mythos_pocket_${key}`, JSON.stringify(data));
    } catch {
      // Ignore quota errors
    }
  }

  async loadJson<T>(key: string, fallback: T): Promise<T> {
    if (typeof localStorage === 'undefined') return fallback;
    try {
      const raw = localStorage.getItem(`mythos_pocket_${key}`);
      if (!raw) return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  async sharePng(blob: Blob, filename: string, title: string, text: string): Promise<void> {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        const file = new File([blob], filename, { type: 'image/png' });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({ title, text, files: [file] });
          return;
        }
      } catch {
        // Fallback to download
      }
    }

    if (typeof document === 'undefined') return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async setKeepAwake(enabled: boolean): Promise<void> {
    const cap = getCapacitor();
    if (this.isNativeApp && cap?.Plugins?.KeepAwake) {
      if (enabled) await cap.Plugins.KeepAwake.keepAwake?.().catch(() => {});
      else await cap.Plugins.KeepAwake.allowSleep?.().catch(() => {});
    }
  }

  hasEntitlement(_sku: string): boolean {
    // Web portfolio edition unlocks all 4 Pantheons & cosmetics out of the box
    if (!this.isNativeApp) return true;
    return true;
  }
}

export const nativeBridge: PlatformBridge = new WebCapacitorBridge();
