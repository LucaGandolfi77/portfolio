import { afterEach, describe, expect, it, vi } from 'vitest';
import { nativeBridge } from '../src/platform/native-bridge.ts';

afterEach(() => vi.unstubAllGlobals());

describe('Motion access', () => {
  it('can ask only on touch devices that support it, and reports the answer', async () => {
    vi.stubGlobal('navigator', { maxTouchPoints: 5 });
    vi.stubGlobal('DeviceOrientationEvent', class {});
    expect(nativeBridge.canAskForGyro).toBe(false);

    for (const answer of ['granted', 'denied']) {
      vi.stubGlobal('DeviceOrientationEvent', class { static requestPermission = async () => answer; });
      expect(nativeBridge.canAskForGyro).toBe(true);
      expect(await nativeBridge.requestGyroPermission()).toBe(answer === 'granted');
    }

    vi.stubGlobal('navigator', { maxTouchPoints: 0 });
    expect(nativeBridge.canAskForGyro).toBe(false);
  });

  it('ignores empty readings from devices without a sensor', () => {
    const target = new EventTarget();
    vi.stubGlobal('window', target);
    const tilts: unknown[] = [];
    nativeBridge.onOrientation((tilt) => tilts.push(tilt));
    target.dispatchEvent(Object.assign(new Event('deviceorientation'), { beta: null, gamma: null }));
    expect(tilts).toEqual([]);
    target.dispatchEvent(Object.assign(new Event('deviceorientation'), { beta: 90, gamma: 0 }));
    expect(tilts).toEqual([{ pitch: 1, roll: 0 }]);
  });
});
