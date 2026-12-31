export type HapticStyle = 'light' | 'medium' | 'heavy' | 'success' | 'warning';

export interface PlatformBridge {
  readonly isNativeApp: boolean;
  hapticImpact(style: HapticStyle): void;
  /** Touch device that can be asked for motion access. Chrome has the same API but often sends data without asking. */
  readonly canAskForGyro: boolean;
  /** Must be called directly from a tap */
  requestGyroPermission(): Promise<boolean>;
  onOrientation(cb: (tilt: { pitch: number; roll: number }) => void): () => void;
  saveJson<T>(key: string, data: T): Promise<void>;
  loadJson<T>(key: string, fallback: T): Promise<T>;
  sharePng(blob: Blob, filename: string, title: string, text: string): Promise<void>;
  setKeepAwake(enabled: boolean): Promise<void>;
  hasEntitlement(sku: string): boolean;
}

interface CapacitorGlobal {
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
    Share?: {
      share?: (opts: { title?: string; text?: string; url?: string }) => Promise<void>;
    };
  };
}

function getCapacitor(): CapacitorGlobal | undefined {
  return (globalThis as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
}

const STORAGE_PREFIX = 'tripod1899:';

class WebNativeBridge implements PlatformBridge {
  get isNativeApp(): boolean {
    return Boolean(getCapacitor()?.isNativePlatform?.());
  }

  hapticImpact(style: HapticStyle): void {
    const cap = getCapacitor();
    if (this.isNativeApp && cap?.Plugins?.Haptics) {
      if (style === 'success' || style === 'warning') {
        void cap.Plugins.Haptics.notification?.({ type: style.toUpperCase() });
      } else {
        void cap.Plugins.Haptics.impact?.({ style: style.toUpperCase() });
      }
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      const ms =
        style === 'light' ? 10 : style === 'medium' ? 20 : style === 'heavy' ? 35 : style === 'success' ? 25 : 40;
      navigator.vibrate(ms);
    }
  }

  get canAskForGyro(): boolean {
    return (
      typeof DeviceOrientationEvent !== 'undefined' &&
      'requestPermission' in DeviceOrientationEvent &&
      navigator.maxTouchPoints > 0
    );
  }

  async requestGyroPermission(): Promise<boolean> {
    if (typeof DeviceOrientationEvent === 'undefined') return false;
    const DOE = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<'granted' | 'denied'> };
    if (typeof DOE.requestPermission === 'function') {
      try {
        const res = await DOE.requestPermission();
        return res === 'granted';
      } catch {
        return false;
      }
    }
    return true;
  }

  onOrientation(cb: (tilt: { pitch: number; roll: number }) => void): () => void {
    if (typeof window === 'undefined') return () => {};
    const handler = (ev: DeviceOrientationEvent) => {
      // Devices without the sensor send one event with empty values
      if (ev.beta === null || ev.gamma === null) return;
      const pitch = Math.max(-1, Math.min(1, (ev.beta - 45) / 45));
      const roll = Math.max(-1, Math.min(1, ev.gamma / 45));
      cb({ pitch, roll });
    };
    window.addEventListener('deviceorientation', handler, { passive: true });
    return () => window.removeEventListener('deviceorientation', handler);
  }

  async saveJson<T>(key: string, data: T): Promise<void> {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(data));
      }
    } catch {
      // Ignore quota / private mode errors
    }
  }

  async loadJson<T>(key: string, fallback: T): Promise<T> {
    try {
      if (typeof localStorage === 'undefined') return fallback;
      const raw = localStorage.getItem(`${STORAGE_PREFIX}${key}`);
      if (!raw) return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  async sharePng(blob: Blob, filename: string, title: string, text: string): Promise<void> {
    const file = new File([blob], filename, { type: 'image/png' });
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      const shareData: ShareData = { title, text, files: [file] };
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        try {
          await navigator.share(shareData);
          return;
        } catch {
          // Fall through to download
        }
      }
    }
    if (typeof document !== 'undefined') {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }
  }

  async setKeepAwake(enabled: boolean): Promise<void> {
    const cap = getCapacitor();
    if (this.isNativeApp && cap?.Plugins?.KeepAwake) {
      if (enabled) {
        await cap.Plugins.KeepAwake.keepAwake?.();
      } else {
        await cap.Plugins.KeepAwake.allowSleep?.();
      }
    }
  }

  hasEntitlement(_sku: string): boolean {
    // Portfolio Web edition unlocks all content ethically; native store hooks bind here.
    return true;
  }
}

export const nativeBridge: PlatformBridge = new WebNativeBridge();
