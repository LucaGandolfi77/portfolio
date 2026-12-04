export type HapticStyle = 'light' | 'medium' | 'heavy' | 'success' | 'warning';

export interface OrientationTilt {
  pitch: number; // -1..1
  roll: number; // -1..1
}

export interface PlatformBridge {
  readonly isNativeApp: boolean;
  hapticImpact(style: HapticStyle): void;
  requestGyroPermission(): Promise<boolean>;
  onOrientation(cb: (tilt: OrientationTilt) => void): () => void;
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

interface DeviceOrientationEventWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

class WebCapacitorBridge implements PlatformBridge {
  private readonly memoryFallback = new Map<string, string>();
  private wakeLock: WakeLockSentinel | null = null;

  get isNativeApp(): boolean {
    const cap = (window as unknown as { Capacitor?: CapacitorLike }).Capacitor;
    return Boolean(cap?.isNativePlatform?.());
  }

  hapticImpact(style: HapticStyle): void {
    const cap = (window as unknown as { Capacitor?: CapacitorLike }).Capacitor;
    const haptics = cap?.Plugins?.Haptics;
    if (this.isNativeApp && haptics) {
      if (style === 'success' || style === 'warning') {
        void haptics.notification?.({ type: style.toUpperCase() });
      } else {
        void haptics.impact?.({ style: style.toUpperCase() });
      }
      return;
    }

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      const ms =
        style === 'light' ? 10 : style === 'medium' ? 20 : style === 'heavy' ? 35 : style === 'success' ? 24 : 40;
      try {
        navigator.vibrate(ms);
      } catch {
        // Ignore on unsupported browsers
      }
    }
  }

  async requestGyroPermission(): Promise<boolean> {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      return false;
    }
    const devOrient = window.DeviceOrientationEvent as unknown as DeviceOrientationEventWithPermission;
    if (typeof devOrient.requestPermission === 'function') {
      try {
        const res = await devOrient.requestPermission();
        return res === 'granted';
      } catch {
        return false;
      }
    }
    return true;
  }

  onOrientation(cb: (tilt: OrientationTilt) => void): () => void {
    if (typeof window === 'undefined') return () => {};
    const handler = (ev: DeviceOrientationEvent) => {
      const beta = ev.beta ?? 0; // -180..180
      const gamma = ev.gamma ?? 0; // -90..90
      cb({
        pitch: clamp(beta / 45, -1, 1),
        roll: clamp(gamma / 45, -1, 1),
      });
    };
    window.addEventListener('deviceorientation', handler, { passive: true });
    return () => window.removeEventListener('deviceorientation', handler);
  }

  async saveJson<T>(key: string, data: T): Promise<void> {
    const raw = JSON.stringify(data);
    this.memoryFallback.set(key, raw);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, raw);
      }
    } catch {
      // Storage quota or private mode; memoryFallback preserves session state
    }
  }

  async loadJson<T>(key: string, fallback: T): Promise<T> {
    try {
      const raw =
        typeof localStorage !== 'undefined' ? localStorage.getItem(key) : this.memoryFallback.get(key) ?? null;
      if (!raw) return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  async sharePng(blob: Blob, filename: string, title: string, text: string): Promise<void> {
    const file = new File([blob], filename, { type: 'image/png' });
    const nav = typeof navigator !== 'undefined' ? navigator : undefined;

    if (nav && typeof nav.share === 'function' && typeof nav.canShare === 'function') {
      try {
        if (nav.canShare({ files: [file] })) {
          await nav.share({ title, text, files: [file] });
          return;
        }
      } catch {
        // Fallback to download
      }
    }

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
    const cap = (window as unknown as { Capacitor?: CapacitorLike }).Capacitor;
    if (this.isNativeApp && cap?.Plugins?.KeepAwake) {
      if (enabled) {
        await cap.Plugins.KeepAwake.keepAwake?.();
      } else {
        await cap.Plugins.KeepAwake.allowSleep?.();
      }
      return;
    }

    if (typeof navigator !== 'undefined' && 'wakeLock' in navigator) {
      try {
        if (enabled && !this.wakeLock) {
          this.wakeLock = await navigator.wakeLock.request('screen');
        } else if (!enabled && this.wakeLock) {
          await this.wakeLock.release();
          this.wakeLock = null;
        }
      } catch {
        // Ignore wakeLock denial
      }
    }
  }

  hasEntitlement(_sku: string): boolean {
    // Web Portfolio unlocks all experiences ethically; native StoreKit2/Play Billing hooks here.
    return true;
  }
}

export const nativeBridge: PlatformBridge = new WebCapacitorBridge();
